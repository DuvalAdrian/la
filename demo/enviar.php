<?php
// enviar.php · Recibe la consulta y el alta en el boletín de laeqasociados.com (hosting Apache con PHP 7.4 o superior).
// ESTADO: SIN PROBAR en un servidor real (en este PC no hay PHP). En la demo local lo sustituye servidor_local.py,
// que aplica las mismas reglas. Antes de publicar:
//   1. Poner el correo de LAEQ en DESTINO y un buzón del propio dominio en REMITENTE (con SPF/DKIM del dominio).
//   2. Comprobar que CARPETA_DATOS queda FUERA de public_html y que PHP puede escribir en ella.
//   3. Enviar una consulta de prueba y revisar el correo, el CSV y la página de gracias.
declare(strict_types=1);

const DESTINO = '';                                  // pendiente: correo de LAEQ que recibe las consultas
const REMITENTE = 'web@laeqasociados.com';           // pendiente: confirmar que el buzón existe
const CARPETA_DATOS = __DIR__ . '/../laeq_datos';    // fuera de la carpeta pública
const LIMITE_POR_HORA = 5;
const MINIMO_MS = 3000;                              // un envío en menos de 3 s es de un robot

header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');

$quiereJson = strpos($_SERVER['HTTP_ACCEPT'] ?? '', 'application/json') !== false;

function responder(int $codigo, array $datos, bool $json, string $idioma, ?string $redirigir = null): void
{
    if (!$json && $redirigir !== null) {
        header('Location: ' . $redirigir, true, 303);
        exit;
    }
    http_response_code($codigo);
    if ($json) {
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode($datos, JSON_UNESCAPED_UNICODE);
        exit;
    }
    // Sin JavaScript: el texto depende del resultado (bien, límite de envíos, fallo al guardar o datos que faltan)
    $es = $idioma === 'es';
    $error = $datos['error'] ?? '';
    if ($datos['ok']) {
        $texto = $es ? 'Suscripción registrada. Gracias.' : 'Subscription saved. Thank you.';
    } elseif ($error === 'limite') {
        $texto = $es ? 'Demasiados envíos. Pruebe dentro de una hora.' : 'Too many submissions. Please try again in an hour.';
    } elseif ($error === 'servidor') {
        $texto = $es ? 'No pudimos guardar su mensaje. Inténtelo más tarde.' : 'We could not save your message. Please try again later.';
    } else {
        $texto = $es ? 'Faltan datos o el correo no es válido. Vuelva atrás y revise el formulario.'
                     : 'Some details are missing or the email is not valid. Go back and check the form.';
    }
    header('Content-Type: text/html; charset=utf-8');
    echo '<!doctype html><html lang="' . $idioma . '"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
        . '<title>LAEQ &amp; Asociados</title><p>' . htmlspecialchars($texto, ENT_QUOTES, 'UTF-8') . '</p><p><a href="'
        . ($es ? '/' : '/en/') . '">' . ($es ? 'Volver al sitio' : 'Back to the site') . '</a></p></html>';
    exit;
}

function campo(string $clave, int $largo): string
{
    $v = $_POST[$clave] ?? '';
    if (!is_string($v)) {
        return '';
    }
    $v = str_replace(["\r\n", "\r"], "\n", $v);
    $v = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', $v) ?? '';
    // Quita los espacios de los extremos también si son Unicode (espacio duro, fino, BOM…), igual que trim() en la página
    $esp = '[\s\x{00A0}\x{1680}\x{2000}-\x{200A}\x{2028}\x{2029}\x{202F}\x{205F}\x{3000}\x{FEFF}]';
    $v = preg_replace('/^' . $esp . '+|' . $esp . '+$/u', '', $v) ?? '';
    return mb_substr($v, 0, $largo, 'UTF-8');
}

function contraFormulas(string $v): string
{
    // Excel ejecutaría como fórmula un valor que empiece por = + - @
    return ($v !== '' && strpos("=+-@\t", $v[0]) !== false) ? "'" . $v : $v;
}

function sinSaltos(string $v): string
{
    return trim(preg_replace('/[\r\n]+/', ' ', $v) ?? '');
}

function correoValido(string $v): bool
{
    // La misma regla que app.js y servidor_local.py: 254 caracteres como mucho; sin espacios, comillas, barras,
    // <>(),;:[] ni caracteres de control; hasta 64 antes de la @ y un dominio con punto que acaba en 2 o más
    // caracteres. Admite tildes y eñes (/u). \z y no $, porque $ también acepta un salto de línea al final.
    return mb_strlen($v, 'UTF-8') <= 254
        && preg_match('/^[^\s@"\\\\<>(),;:\[\]\x00-\x1f\x7f]{1,64}@(?:[^\s@"\\\\<>(),;:\[\]\x00-\x1f\x7f.]+\.)+[^\s@"\\\\<>(),;:\[\]\x00-\x1f\x7f.]{2,}\z/u', $v) === 1;
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    header('Allow: POST');
    responder(405, ['ok' => false, 'error' => 'metodo'], true, 'es');
}

$idioma = campo('idioma', 2) === 'en' ? 'en' : 'es';
$formulario = campo('formulario', 20) === 'boletin' ? 'boletin' : 'consulta';
$gracias = ($idioma === 'en' ? '/en/thank-you/' : '/gracias/');
$ref = 'LAEQ-' . gmdate('ymd') . '-' . strtoupper(bin2hex(random_bytes(2)));
$destinoOk = $formulario === 'consulta' ? $gracias . '?ref=' . rawurlencode($ref) : null;

// 1. Robots: casilla trampa rellena o envío demasiado rápido → se responde como si fuera bien y no se guarda
$t0 = campo('t0', 12);
if (campo('web', 200) !== '' || (ctype_digit($t0) && (int)$t0 < MINIMO_MS)) {
    responder(200, ['ok' => true, 'ref' => $ref], $quiereJson, $idioma, $destinoOk);
}

// 2. Límite de envíos por IP (la IP se guarda cifrada con hash, nunca en claro)
if (!is_dir(CARPETA_DATOS) && !mkdir(CARPETA_DATOS, 0750, true) && !is_dir(CARPETA_DATOS)) {
    responder(500, ['ok' => false, 'error' => 'servidor'], $quiereJson, $idioma);
}
$huella = hash('sha256', ($_SERVER['REMOTE_ADDR'] ?? '') . '|' . __FILE__);
$archivoLimite = CARPETA_DATOS . '/limite.json';
$fl = fopen($archivoLimite, 'c+');
if ($fl !== false && flock($fl, LOCK_EX)) {
    $todo = json_decode((string)stream_get_contents($fl), true);
    $todo = is_array($todo) ? $todo : [];
    $ahora = time();
    foreach ($todo as $k => $lista) {
        $todo[$k] = array_values(array_filter((array)$lista, function ($t) use ($ahora) { return $ahora - (int)$t < 3600; }));
        if (!$todo[$k]) {
            unset($todo[$k]);
        }
    }
    $todo[$huella][] = $ahora;
    $excedido = count($todo[$huella]) > LIMITE_POR_HORA;
    ftruncate($fl, 0);
    rewind($fl);
    fwrite($fl, (string)json_encode($todo));
    flock($fl, LOCK_UN);
    fclose($fl);
    if ($excedido) {
        responder(429, ['ok' => false, 'error' => 'limite'], $quiereJson, $idioma);
    }
}

// 3. Validación (la misma que hace la página). El correo admite 255 caracteres: así uno de más de 254
//    no se recorta hasta parecer válido (correoValido pide 254 como mucho)
$largos = $formulario === 'consulta'
    ? ['nombre' => 120, 'correo' => 255, 'empresa' => 160, 'cargo' => 120, 'pais' => 80, 'telefono' => 40, 'tipo' => 10, 'horario' => 40, 'mensaje' => 4000]
    : ['correo' => 255];
$datos = [];
foreach ($largos as $clave => $largo) {
    $datos[$clave] = campo($clave, $largo);
}
$malos = [];  // en el orden de la página: app.js lleva el foco al primero
if ($formulario === 'consulta' && mb_strlen($datos['nombre'], 'UTF-8') < 2) {
    $malos[] = 'nombre';
}
if (!correoValido($datos['correo'])) {
    $malos[] = 'correo';
}
if ($formulario === 'consulta') {
    if ($datos['tipo'] === '') {
        $malos[] = 'tipo';
    }
    if (mb_strlen($datos['mensaje'], 'UTF-8') < 20) {
        $malos[] = 'mensaje';
    }
}
if (campo('privacidad', 5) !== 'si') {
    $malos[] = 'privacidad';
}
if ($malos) {
    responder(422, ['ok' => false, 'error' => 'validacion', 'campos' => $malos], $quiereJson, $idioma);
}

// 4. Guardar en CSV (punto y coma + BOM para Excel en español)
//    Escape '' (PHP 7.4+): las comillas siempre se duplican, como espera Excel. Con la barra invertida de PHP,
//    «\"» cerraría la celda en Excel y dejaría pasar fórmulas o filas falsas.
$archivo = CARPETA_DATOS . '/' . ($formulario === 'consulta' ? 'consultas.csv' : 'boletin.csv');
$fc = fopen($archivo, 'a');
if ($fc === false || !flock($fc, LOCK_EX)) {
    responder(500, ['ok' => false, 'error' => 'servidor'], $quiereJson, $idioma);
}
$nuevo = fstat($fc)['size'] === 0;  // ya con el cerrojo: dos envíos a la vez no escriben dos veces la cabecera
if ($nuevo) {
    fwrite($fc, "\xEF\xBB\xBF");
    fputcsv($fc, array_merge(['fecha_utc', 'referencia', 'idioma'], array_keys($datos)), ';', '"', '');
}
fputcsv($fc, array_merge([gmdate('Y-m-d H:i:s'), $ref, $idioma], array_map('contraFormulas', array_values($datos))), ';', '"', '');
flock($fc, LOCK_UN);
fclose($fc);

// 5. Aviso por correo a LAEQ (solo la consulta; sin datos del visitante en las cabeceras salvo un Reply-To validado)
if ($formulario === 'consulta' && DESTINO !== '') {
    $asunto = '=?UTF-8?B?' . base64_encode('Consulta web ' . $ref . ' · ' . sinSaltos($datos['tipo'])) . '?=';
    $cuerpo = "Referencia: $ref\nIdioma: $idioma\n";
    foreach ($datos as $clave => $valor) {
        $cuerpo .= ucfirst($clave) . ': ' . ($clave === 'mensaje' ? "\n" . $valor : sinSaltos($valor)) . "\n";
    }
    $cabeceras = "From: LAEQ web <" . REMITENTE . ">\r\n";
    // Reply-To solo si el correo es ASCII y cumple correoValido() (sin espacios, comillas, barras ni saltos de línea).
    // sinSaltos() es una segunda barrera contra cabeceras inyectadas. Si no, el correo solo va en el cuerpo.
    if (correoValido($datos['correo']) && preg_match('/[^\x21-\x7E]/', $datos['correo']) === 0) {
        $cabeceras .= 'Reply-To: ' . sinSaltos($datos['correo']) . "\r\n";
    }
    $cabeceras .= "MIME-Version: 1.0\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: 8bit";
    @mail(DESTINO, $asunto, $cuerpo, $cabeceras, '-f' . REMITENTE);
}

responder(200, ['ok' => true, 'ref' => $ref], $quiereJson, $idioma, $destinoOk);
