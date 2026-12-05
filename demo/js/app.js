// app.js · Comportamiento de la demo de LAEQ (módulo diferido, sin librerías ni terceros).
// Todo lo que hace aquí es una mejora: sin JavaScript la página se lee entera y los formularios se envían igual.
const d = document, html = d.documentElement;
const ES = html.lang.startsWith('es');
const LOC = ES ? 'es-PE' : 'en-US';
const pocoMovimiento = matchMedia('(prefers-reduced-motion: reduce)').matches;
const guardar = (k, v) => { try { localStorage.setItem(k, v); } catch (_) {} };
const leer = k => { try { return localStorage.getItem(k); } catch (_) { return null; } };

// Registro de eventos de captación (sin cookies ni terceros). La herramienta de medición está pendiente de LAEQ.
const evento = (id, extra = {}) => (window.laeqEventos = window.laeqEventos || []).push({ ev: id, t: Date.now(), pagina: location.pathname, ...extra });
d.addEventListener('click', e => { const a = e.target.closest('[data-ev]'); if (a) evento(a.dataset.ev); });

// Arranque por partes: cada bloque pesado corre en su propia tarea corta, así el móvil nunca se queda bloqueado
const cola = [];
const luego = fn => cola.push(fn);

// 1. Marcas de la versión de práctica (datos por confirmar)
const btnMarcas = d.querySelector('[data-marcas]');
if (btnMarcas) {
  // Sin aria-pressed: el texto del botón ya dice lo que hará («Ocultar» o «Mostrar» marcas)
  btnMarcas.removeAttribute('aria-pressed');
  const aplicar = sin => {
    html.classList.toggle('sin-marcas', sin);
    btnMarcas.textContent = sin ? btnMarcas.dataset.con : btnMarcas.dataset.sin;
  };
  let sin = leer('laeq-sin-marcas') === '1';
  aplicar(sin);
  btnMarcas.addEventListener('click', () => { sin = !sin; guardar('laeq-sin-marcas', sin ? '1' : '0'); aplicar(sin); });
}

// 2. Cabecera: línea inferior al bajar y menú del móvil
const cab = d.querySelector('.cabecera'), centinela = d.querySelector('[data-centinela]');
if (cab && centinela) new IntersectionObserver(([e]) => cab.classList.toggle('con-borde', !e.isIntersecting)).observe(centinela);
const btnMenu = d.querySelector('.btn-menu'), nav = d.getElementById('nav');
if (btnMenu && nav) {
  const alternar = abrir => {
    nav.classList.toggle('abierta', abrir);
    btnMenu.setAttribute('aria-expanded', String(abrir));
    btnMenu.textContent = abrir ? btnMenu.dataset.cerrar : btnMenu.dataset.abrir;
    // Al abrir, el foco entra en el menú (en el HTML los enlaces van antes que el botón)
    if (abrir) { const a = nav.querySelector('a'); if (a) a.focus({ preventScroll: true }); }
  };
  btnMenu.addEventListener('click', () => alternar(!nav.classList.contains('abierta')));
  nav.addEventListener('click', e => { if (e.target.closest('a')) alternar(false); });
  d.addEventListener('keydown', e => { if (e.key === 'Escape' && nav.classList.contains('abierta')) { alternar(false); btnMenu.focus(); } });
  // Si el foco sale del menú y de su botón (Tab, Mayús+Tab), se cierra. Sin destino (clic en una zona vacía) no se cierra.
  const salir = e => {
    const a = e.relatedTarget;
    if (a && nav.classList.contains('abierta') && !nav.contains(a) && !btnMenu.contains(a)) alternar(false);
  };
  nav.addEventListener('focusout', salir);
  btnMenu.addEventListener('focusout', salir);
}

// 3. Hora de Lima (y la del visitante, para quien escribe desde fuera del Perú)
const formatos = {};
const hora = tz => formatos[tz] || (formatos[tz] = new Intl.DateTimeFormat(LOC, { hour: '2-digit', minute: '2-digit', timeZone: tz }));
let zona = null; // zona horaria del visitante (se calcula una sola vez, en su propia tarea)
function relojes() {
  const ahora = new Date();
  d.querySelectorAll('[data-hora-lima]').forEach(el => { el.textContent = hora('America/Lima').format(ahora); });
  // La línea ya ocupa su sitio desde el principio (con «00:00» invisible): mostrarla no mueve nada
  d.querySelectorAll('[data-lugar-hora]').forEach(el => { el.classList.remove('hora-espera'); });
  const nota = d.querySelector('[data-hora-local]');
  if (nota && zona && hora(zona).format(ahora) !== hora('America/Lima').format(ahora)) { // solo si su hora es distinta
    nota.textContent = (ES ? 'En su zona horaria (' : 'Your time zone (') + zona.replace(/_/g, ' ') + '): ' + hora(zona).format(ahora);
  }
}
// Se actualiza justo al cambiar el minuto (no cada 30 s), así nunca enseña el minuto anterior
const tic = () => { relojes(); setTimeout(tic, 60000 - Date.now() % 60000); };
// El primer formato de fecha (Intl) es lo más caro del arranque: ~40 ms en un móvil lento, la primera vez que se pide.
// Va solo en su tarea; después, la hora de Lima y la del visitante (cada una en la suya) ya cuestan muy poco.
luego(() => hora('America/Lima').format(0));
luego(tic);
if (d.querySelector('[data-hora-local]')) luego(() => { zona = Intl.DateTimeFormat().resolvedOptions().timeZone || null; relojes(); });

// 4. Portada: el sol se abre al bajar. Donde el CSS ya liga la animación al scroll no hace falta nada; si el navegador
//    no sabe hacerlo, aquí se calcula el avance --p (0 en reposo, 1 abierto). El vídeo (portada.js) llega después de
//    todo, en un momento libre, y nunca si se pidió menos movimiento o ahorro de datos.
const portada = d.querySelector('[data-portada]');
if (portada && !pocoMovimiento) {
  if (!(window.CSS && CSS.supports('animation-timeline: view()'))) {
    let pend = 0;
    const avance = () => {
      pend = 0;
      const r = portada.getBoundingClientRect(), recorrido = r.height - innerHeight;
      const p = recorrido > 8 ? Math.min(1, Math.max(0, -r.top / recorrido)) : 0;
      portada.style.setProperty('--p', p.toFixed(4));
      portada.classList.toggle('abierta', p > .38);
    };
    addEventListener('scroll', () => { if (!pend) pend = requestAnimationFrame(avance); }, { passive: true });
    luego(avance);
  }
  if (!(navigator.connection && navigator.connection.saveData)) {
    const cargar = () => import('./portada.js?v=db1467d663').then(m => m.iniciar(portada)).catch(() => {});
    const despues = () => ('requestIdleCallback' in window ? requestIdleCallback(cargar, { timeout: 2500 }) : setTimeout(cargar, 800));
    if (d.readyState === 'complete') despues(); else addEventListener('load', despues, { once: true });
  }
}

// 5. Mercado: el scroll mueve la cámara del diagrama y dibuja las líneas
const escena = d.querySelector('.escena');
if (escena) luego(() => {
  const pasos = [...escena.querySelectorAll('.paso')];
  const movil = matchMedia('(max-width: 900px)');
  // El primer estado se pone sin transiciones: al cargar no se anima nada (cada fotograma del diagrama cuesta maquetación)
  escena.classList.add('quieta', 'viva');
  if (!escena.dataset.activo && pasos[0]) { escena.dataset.activo = pasos[0].dataset.paso; pasos[0].classList.add('activo'); }
  requestAnimationFrame(() => requestAnimationFrame(() => escena.classList.remove('quieta')));
  let io;
  const observar = () => {
    if (io) io.disconnect();
    io = new IntersectionObserver(entradas => {
      for (const en of entradas) {
        if (!en.isIntersecting) continue;
        escena.dataset.activo = en.target.dataset.paso;
        pasos.forEach(p => p.classList.toggle('activo', p === en.target));
      }
    }, { rootMargin: movil.matches ? '-60% 0px -20% 0px' : '-45% 0px -45% 0px' });
    pasos.forEach(p => io.observe(p));
  };
  observar();
  movil.addEventListener('change', observar);
  let visible = false, pendiente = false;
  const avanzar = () => {
    if (pendiente) return;
    pendiente = true;
    requestAnimationFrame(() => {
      pendiente = false;
      const r = escena.getBoundingClientRect();
      const av = Math.min(1, Math.max(0, (innerHeight * 0.5 - r.top) / Math.max(1, r.height - innerHeight * 0.5)));
      escena.style.setProperty('--avance', av.toFixed(3));
    });
  };
  // «en-vista» enciende el flujo animado de las líneas solo mientras el diagrama se ve
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; escena.classList.toggle('en-vista', visible); if (visible) avanzar(); }).observe(escena);
  addEventListener('scroll', () => { if (visible) avanzar(); }, { passive: true });
  avanzar();
});

// 6. Rellenar el formulario desde un servicio o desde la calculadora
function prellenar(servicio, mensaje) {
  const f = d.getElementById('consulta');
  if (!f) { location.href = ES ? '/#contacto' : '/en/#contacto'; return; }
  if (servicio && f.tipo) f.tipo.value = servicio;
  // El mensaje solo se escribe si está vacío o si aún tiene, sin tocar, el texto que se puso aquí la última vez:
  // así se actualiza al volver a usar la calculadora, pero nunca se borra lo que escribió el visitante
  const m = f.mensaje;
  if (mensaje && m && (!m.value || m.value === m.dataset.auto)) { m.value = mensaje; m.dataset.auto = mensaje; }
  // Salto directo (no suave): con las secciones diferidas, un scroll suave calcula mal el destino
  f.scrollIntoView({ block: 'start' });
  if (f.nombre) f.nombre.focus({ preventScroll: true });
}
d.addEventListener('click', e => {
  const b = e.target.closest('[data-prellenar]');
  if (!b) return;
  e.preventDefault();
  prellenar(b.dataset.prellenar, b.dataset.mensaje);
  evento('prellenar', { servicio: b.dataset.prellenar });
});

// 7. Calculadora: ¿puede su empresa ser cliente libre? (umbrales del DS 022-2009-EM)
const calc = d.querySelector('[data-calc]');
if (calc) luego(() => {
  const T = JSON.parse(calc.dataset.textos);
  const rango = calc.querySelector('#calc-rango'), num = calc.querySelector('#calc-kw');
  const res = calc.querySelector('[data-resultado]'), marc = calc.querySelector('.marcador'), cta = calc.querySelector('[data-calc-cta]');
  const titulo = res.querySelector('b'), texto = res.querySelector('p');
  // Español: 2500 y 33 377 (espacio fino desde cinco cifras, como en el resto del sitio); inglés: 2,500
  const n = { format: v => (ES ? (String(v).length > 4 ? String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') : String(v)) : v.toLocaleString('en-US')) };
  // La barra tiene tres tramos (20 % · 46 % · 34 %): la posición del deslizador (0-1000) se traduce a kW por tramos.
  const aKw = v => (v <= 200 ? v : v <= 660 ? 200 + (v - 200) / 460 * 2300 : 2500 + (v - 660) / 340 * 7500);
  const aPos = kw => (kw <= 200 ? kw : kw <= 2500 ? 200 + (kw - 200) / 2300 * 460 : 660 + Math.min(1, (kw - 2500) / 7500) * 340);
  // Lee lo escrito, sin espacios (\s incluye el espacio duro y el fino). «1,500» o «1.500» (grupos de 3 cifras) son miles;
  // si no, vale una coma o un punto decimal. Vacío, negativo o con letras: null.
  const leerKw = v => {
    v = v.replace(/\s/g, '');
    if (/^\d{1,3}([.,]\d{3})+$/.test(v)) return +v.replace(/[.,]/g, '');
    return /^(\d+([.,]\d*)?|[.,]\d+)$/.test(v) ? +v.replace(',', '.') : null;
  };
  let ultimoKw = 0; // el último valor válido: es el que usa el botón «Consultar mi caso»
  const pintar = (kw, origen) => {
    kw = Math.max(0, Math.round(kw)); // sin tope: el deslizador se queda en su máximo, pero el texto dice la cifra escrita
    ultimoKw = kw;
    num.removeAttribute('aria-invalid');
    if (origen !== num) num.value = kw;
    if (origen !== rango) rango.value = Math.round(aPos(kw));
    rango.setAttribute('aria-valuetext', n.format(kw) + ' kW'); // el lector anuncia los kW, no la posición 0-1000
    const zona = kw <= 200 ? 'reg' : kw <= 2500 ? 'opc' : 'lib';
    titulo.hidden = false;
    titulo.textContent = T[zona].t;
    texto.textContent = T[zona].p.replace('{kw}', n.format(kw));
    marc.style.left = aPos(kw) / 10 + '%';
    calc.dataset.zona = zona;
  };
  // Valor no válido: una ayuda en lugar del resultado; el deslizador y el último kW válido no cambian
  const ayudar = () => {
    num.setAttribute('aria-invalid', 'true');
    titulo.hidden = true;
    if (texto.textContent !== T.ayuda) texto.textContent = T.ayuda; // sin repetir el aviso en cada tecla
  };
  rango.addEventListener('input', () => pintar(Math.round(aKw(+rango.value) / 10) * 10, rango));
  num.addEventListener('input', () => { const kw = leerKw(num.value); if (kw === null) ayudar(); else pintar(kw, num); });
  const inicial = leerKw(num.value);
  pintar(inicial === null ? aKw(+rango.value) : inicial);
  if (cta) cta.addEventListener('click', e => {
    e.preventDefault();
    // El mensaje lleva los kW y el resultado (p. ej. «Resultado de la calculadora: puede elegir ser cliente libre.»)
    const zona = calc.dataset.zona, r = T[zona].t;
    prellenar('c4', T.mensaje.replace('{kw}', n.format(ultimoKw)) + (ES ? ' Resultado de la calculadora: ' : ' Calculator result: ')
      + r.charAt(0).toLowerCase() + r.slice(1) + '.');
    evento('calculadora_cta', { zona });
  });
});

// 8. Gráficos: línea con cruz y valor al pasar (o tocar); barras con su valor
luego(() => d.querySelectorAll('.graf[data-puntos]').forEach(g => {
  const svg = g.querySelector('svg'), tip = g.querySelector('.tip'), cruz = g.querySelector('.cruz'), foco = g.querySelector('.foco');
  const pts = JSON.parse(g.dataset.puntos), vb = svg.viewBox.baseVal;
  const mostrar = (x, y, titulo, valor) => {
    const rs = svg.getBoundingClientRect(), rg = g.getBoundingClientRect();
    tip.replaceChildren(d.createTextNode(titulo), Object.assign(d.createElement('b'), { textContent: valor }));
    const px = rs.left - rg.left + (x / vb.width) * rs.width, py = rs.top - rg.top + (y / vb.height) * rs.height;
    const ancho = tip.offsetWidth;
    tip.style.left = Math.min(rg.width - ancho, Math.max(0, px - ancho / 2)) + 'px';
    tip.style.top = Math.max(0, py - tip.offsetHeight - 14) + 'px';
    tip.style.opacity = 1;
  };
  const mover = e => {
    const rs = svg.getBoundingClientRect();
    const x = ((e.clientX - rs.left) / rs.width) * vb.width;
    let p = pts[0];
    for (const q of pts) if (Math.abs(q[0] - x) < Math.abs(p[0] - x)) p = q;
    if (cruz) { cruz.setAttribute('x1', p[0]); cruz.setAttribute('x2', p[0]); cruz.style.opacity = 1; }
    if (foco) { foco.setAttribute('cx', p[0]); foco.setAttribute('cy', p[1]); foco.style.opacity = 1; }
    mostrar(p[0], p[1], p[2], p[3]);
  };
  const ocultar = () => { tip.style.opacity = 0; if (cruz) cruz.style.opacity = 0; if (foco) foco.style.opacity = 0; };
  if (g.dataset.tipo === 'barras') {
    svg.querySelectorAll('[data-i]').forEach(r => {
      const p = pts[+r.dataset.i];
      r.addEventListener('pointerenter', () => mostrar(p[0], p[1], p[2], p[3]));
      r.addEventListener('pointerleave', ocultar);
    });
  } else {
    svg.addEventListener('pointermove', mover);
    svg.addEventListener('pointerdown', mover);
    svg.addEventListener('pointerleave', ocultar);
  }
}));

// 9. Horarios propuestos para una llamada (hora de Lima, con la hora del visitante al lado)
// Feriados nacionales del Perú con fecha fija (mes-día), según el Decreto Legislativo 713 y sus cambios
// (calendario 2026 de gob.pe y El Peruano). Revisar cada año: el Congreso puede añadir o mover feriados.
// No se cuentan los «días no laborables» (son solo del sector público) ni los feriados de una sola región.
const FERIADOS = ['01-01', '05-01', '06-07', '06-29', '07-23', '07-28', '07-29', '08-06', '08-30', '10-08', '11-01', '12-08', '12-09', '12-25'];
// Domingo de Pascua de un año (cómputo gregoriano de Meeus/Jones/Butcher), en milisegundos UTC
function pascua(a) {
  const x = a % 19, s = Math.floor(a / 100), r = a % 100;
  const h = (19 * x + s - Math.floor(s / 4) - Math.floor((s - Math.floor((s + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (s % 4) + 2 * Math.floor(r / 4) - h - (r % 4)) % 7;
  const m = Math.floor((x + 11 * h + 22 * l) / 451), k = h + l - 7 * m + 114;
  return Date.UTC(a, Math.floor(k / 31) - 1, (k % 31) + 1);
}
// ¿Es feriado nacional? ymd = 'AAAA-MM-DD'. Jueves y Viernes Santo: 3 y 2 días antes de la Pascua.
const feriado = ymd => {
  const md = ymd.slice(5), p = pascua(+ymd.slice(0, 4));
  return FERIADOS.includes(md) || [3, 2].some(k => new Date(p - k * 864e5).toISOString().slice(5, 10) === md);
};
// Ofrece 3 días laborables desde mañana (sin fines de semana ni feriados). Si el día de Lima no cambió desde la
// última vez, no hace nada; si se rehace, conserva la franja elegida si se sigue ofreciendo.
function horarios(cont) {
  const lima = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Lima', weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit' });
  const enLima = t => { // fecha y día de la semana en Lima (por partes: no depende del formato de cada idioma)
    const p = {};
    lima.formatToParts(new Date(t)).forEach(x => { p[x.type] = x.value; });
    return { ymd: `${p.year}-${p.month}-${p.day}`, finde: /Sat|Sun/.test(p.weekday) };
  };
  const ahora = Date.now(), hoy = enLima(ahora).ymd;
  if (cont.dataset.dia === hoy) return;
  const etqLima = new Intl.DateTimeFormat(LOC, { timeZone: 'America/Lima', weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const etqLocal = new Intl.DateTimeFormat(LOC, { weekday: 'short', hour: '2-digit', minute: '2-digit' });
  const etqLimaCorta = new Intl.DateTimeFormat(LOC, { timeZone: 'America/Lima', weekday: 'short', hour: '2-digit', minute: '2-digit' });
  const dias = [];
  for (let t = ahora; dias.length < 3;) {
    t += 864e5; // Lima no cambia de hora: sumar 24 h siempre lleva al día siguiente
    const x = enLima(t);
    if (!x.finde && !feriado(x.ymd)) dias.push(x.ymd);
  }
  const marcado = cont.querySelector('input:checked'), elegido = marcado ? marcado.value : '';
  const frag = d.createDocumentFragment();
  for (const ymd of dias) for (const h of [10, 12, 16]) {
    // Se envía la hora de Lima con su desfase (Lima = UTC−5 todo el año), p. ej. 2026-12-07T10:00-05:00
    const valor = `${ymd}T${String(h).padStart(2, '0')}:00-05:00`;
    const fecha = new Date(Date.UTC(+ymd.slice(0, 4), +ymd.slice(5, 7) - 1, +ymd.slice(8), h + 5));
    const lab = d.createElement('label');
    const radio = Object.assign(d.createElement('input'), { type: 'radio', name: 'horario', value: valor, checked: valor === elegido });
    lab.append(radio, `${etqLima.format(fecha)} (Lima)`);
    const suya = etqLocal.format(fecha); // solo se muestra si su hora no coincide con la de Lima
    if (suya !== etqLimaCorta.format(fecha)) lab.append(Object.assign(d.createElement('small'), { textContent: (ES ? 'Su hora: ' : 'Your time: ') + suya }));
    frag.append(lab);
  }
  cont.replaceChildren(frag);
  cont.dataset.dia = hoy;
}

// 10. Formularios: validación accesible y envío sin recargar (con respaldo de envío normal)
// Correo: la misma regla que servidor_local.py y enviar.php (hasta 254 caracteres; admite tildes y eñes;
// sin espacios, comillas, barras, saltos de línea ni puntos al final o seguidos en el dominio)
const CORREO = /^[^\s@"\\<>(),;:\[\]\x00-\x1f\x7f]{1,64}@(?:[^\s@"\\<>(),;:\[\]\x00-\x1f\x7f.]+\.)+[^\s@"\\<>(),;:\[\]\x00-\x1f\x7f.]{2,}$/u;
// Marca un campo como válido o no, con su texto de error (para validar() y para la respuesta 422 del servidor)
function marcar(c, ok) {
  const caja = d.getElementById(c.id + '-error');
  c.setAttribute('aria-invalid', String(!ok));
  if (caja) caja.textContent = ok ? '' : c.dataset.error;
}
function validar(f) {
  const malos = [];
  f.querySelectorAll('[data-error]').forEach(c => {
    let ok = true;
    const v = c.value.trim();
    if (c.type === 'checkbox') ok = c.checked;
    else if (c.type === 'email') ok = [...v].length <= 254 && CORREO.test(v);
    else if (c.dataset.min) ok = [...v].length >= +c.dataset.min; // en caracteres reales: un emoji cuenta 1, como en el servidor
    else ok = v !== '';
    marcar(c, ok);
    if (!ok) malos.push(c);
  });
  return malos;
}
luego(() => d.querySelectorAll('form[data-envio]').forEach(f => {
  const estado = f.querySelector('.estado');
  // t0 = milisegundos entre la carga y el envío (un robot tarda menos de 3 s); sin JavaScript queda vacío
  const marca = f.querySelector('[name=t0]'), inicio = Date.now();
  const cont = f.querySelector('[data-horarios]');
  if (cont) {
    // Si falla, queda el texto de ayuda que se ve sin JavaScript y el formulario sigue validándose
    const ponerHorarios = () => { try { horarios(cont); } catch (_) {} };
    ponerHorarios();
    // Al volver con «Atrás» o a una pestaña abierta desde otro día (horarios() no rehace nada si el día de Lima es el mismo)
    addEventListener('pageshow', e => { if (e.persisted) ponerHorarios(); });
    d.addEventListener('visibilitychange', () => { if (!d.hidden) ponerHorarios(); });
  }
  const btn = f.querySelector('[type=submit]'), texto = btn.textContent;
  let intentado = false, saliendo = false;
  const avisar = malos => { estado.className = 'estado mal'; estado.textContent = f.dataset.resumen; malos[0].focus(); };
  f.addEventListener('input', () => { if (intentado) validar(f); });
  f.addEventListener('submit', async e => {
    e.preventDefault();
    intentado = true;
    const malos = validar(f);
    if (malos.length) {
      avisar(malos);
      evento('formulario_error', { formulario: f.id, campos: malos.length });
      return;
    }
    if (marca) marca.value = String(Date.now() - inicio);
    btn.disabled = true; btn.textContent = btn.dataset.enviando;
    try {
      const r = await fetch(f.action, { method: 'POST', body: new URLSearchParams(new FormData(f)), headers: { Accept: 'application/json' } });
      const j = await r.json().catch(() => ({}));
      // 422: el servidor rechaza algunos campos. Se marcan igual que en validar() y el foco va al primero.
      if (r.status === 422 && Array.isArray(j.campos)) {
        const rechazados = [...f.querySelectorAll('[data-error]')].filter(c => j.campos.includes(c.name));
        if (rechazados.length) {
          rechazados.forEach(c => marcar(c, false));
          avisar(rechazados);
          evento('formulario_error', { formulario: f.id, campos: rechazados.length, servidor: true });
          return;
        }
      }
      if (!r.ok || !j.ok) throw new Error(j.error || String(r.status)); // red, 429 o 500: mensaje de fallo
      evento(f.id === 'consulta' ? 'consulta_enviada' : 'boletin_alta', { tipo: f.tipo ? f.tipo.value : '' });
      if (f.dataset.gracias) {
        saliendo = true; // el botón sigue desactivado mientras carga la página de gracias: sin envíos dobles
        location.href = f.dataset.gracias + '?ref=' + encodeURIComponent(j.ref || '');
        return;
      }
      estado.className = 'estado'; estado.textContent = f.dataset.ok;
      f.reset(); intentado = false;
    } catch (_) {
      estado.className = 'estado mal'; estado.textContent = f.dataset.fallo;
    } finally {
      if (!saliendo) { btn.disabled = false; btn.textContent = texto; }
    }
  });
  // Solo ahora, con el envío ya atendido aquí: la validación accesible de arriba sustituye a la del navegador
  f.noValidate = true;
  // Si se vuelve con «Atrás» desde la página de gracias, el botón vuelve a estar activo
  addEventListener('pageshow', e => { if (e.persisted && saliendo) { saliendo = false; btn.disabled = false; btn.textContent = texto; } });
}));
// Página de gracias: la referencia solo se muestra si tiene el formato del servidor (LAEQ-AAMMDD-XXXX)
const ref = new URLSearchParams(location.search).get('ref');
const cajaRef = d.querySelector('[data-ref]');
if (cajaRef) {
  const valida = !!ref && /^LAEQ-\d{6}-[0-9A-F]{4}$/.test(ref);
  if (valida) cajaRef.textContent = ref;
  cajaRef.parentElement.hidden = !valida;
}

// 11. Barra de contacto del móvil: aparece después de la portada y se esconde en el formulario
// Escondida (fuera de la pantalla) es inerte: ni el teclado ni el lector de pantalla llegan a su enlace
const barra = d.querySelector('.barra-movil');
if (barra) {
  barra.inert = true; // empieza escondida
  luego(() => {
    const vistos = new Map();
    const io = new IntersectionObserver(es => {
      es.forEach(x => vistos.set(x.target, x.isIntersecting));
      const visible = ![...vistos.values()].some(Boolean);
      barra.classList.toggle('visible', visible);
      barra.inert = !visible;
    });
    d.querySelectorAll('.portada, .cab-pagina, #contacto').forEach(x => io.observe(x));
  });
}

// 12. Capítulo azul marino (los casos): cuando la sección llena casi toda la pantalla, html[data-capitulo] hace que el
//     velo (main::before) oscurezca en .9 s lo poco que queda de las secciones vecinas (como mucho un 15 % de la
//     pantalla) y que la cabecera pase a su versión clara. Al salir, el papel vuelve en .2 s y sin esperas, para no tapar
//     el destino de un salto. Sin JavaScript o con menos movimiento no hay velo: la sección ya es azul marino.
const capitulo = d.getElementById('casos');
if (capitulo && !pocoMovimiento) luego(() => {
  let lleno = false, foco = true, teclado = false, ultimo = -1e4, espera = 0;
  const aplicar = () => {
    clearTimeout(espera);
    const activo = lleno && foco;
    if (activo === (html.dataset.capitulo === 'casos')) return;
    // Salir, siempre al momento. Entrar, como mucho una vez cada 400 ms aunque se suba y baje deprisa: así nunca hay más
    // de 2,5 idas y vueltas por segundo (por debajo de 3 destellos por segundo).
    if (!activo) { delete html.dataset.capitulo; return; }
    const falta = 400 - (performance.now() - ultimo);
    if (falta > 0) { espera = setTimeout(aplicar, falta); return; }
    ultimo = performance.now();
    html.dataset.capitulo = 'casos';
  };
  // ¿Llena la sección casi toda la pantalla? Sí, si ocupa el 85 % de su alto (o el 90 % de la sección, en pantallas más
  // altas que ella). Umbrales cada 2 %: en el móvil la sección es más alta que la pantalla y la parte visible nunca llega
  // al 50 % de la sección, así que unos pocos umbrales no bastarían.
  new IntersectionObserver(([e]) => {
    const alto = e.rootBounds ? e.rootBounds.height : innerHeight;
    lleno = e.isIntersecting && e.intersectionRect.height >= Math.min(alto * 0.85, e.boundingClientRect.height * 0.9);
    // Un foco del teclado que ya no se ve (se bajó con la rueda, la barra espaciadora o las flechas) deja de contar
    if (!foco) {
      const a = d.activeElement, r = a && a !== d.body ? a.getBoundingClientRect() : null;
      if (!r || r.bottom <= 0 || r.top >= innerHeight) foco = true;
    }
    aplicar();
  }, { threshold: Array.from({ length: 51 }, (_, i) => i / 50) }).observe(capitulo);
  // El velo nunca tapa el foco del teclado. Tab pasa al «modo teclado» y cualquier clic o toque lo quita: en modo
  // teclado, un foco fuera de los casos apaga el capítulo. Con el ratón o el dedo no cuenta (en Chrome, un campo de
  // texto pulsado con el ratón también cumple :focus-visible, por eso no se usa).
  d.addEventListener('keydown', e => { if (e.key === 'Tab') teclado = true; });
  d.addEventListener('pointerdown', () => { teclado = false; foco = true; aplicar(); });
  d.addEventListener('focusin', e => { foco = !teclado || capitulo.contains(e.target); aplicar(); });
  // Salto con ancla fuera de los casos (menú, «Agendar llamada»): el papel vuelve sin esperar al observador
  addEventListener('hashchange', () => { if (!capitulo.contains(d.querySelector(':target'))) { lleno = false; aplicar(); } });
});

// 13. Pie: el sol sale por el horizonte del plano. Solo se arma si el dibujo aún no se ve (si ya se ve al cargar, el sol
//     se queda quieto en su sitio). Sube cuando el dibujo entero (con el horizonte) está en pantalla, por encima de la
//     barra del móvil (los 64 px de abajo no cuentan). En una pantalla más baja que el dibujo, sube cuando se ve casi
//     todo lo que cabe. Sin JavaScript o con menos movimiento, el sol ya está arriba.
const solPie = d.querySelector('.pie-sol');
if (solPie && !pocoMovimiento) luego(() => {
  let primera = true;
  const io = new IntersectionObserver(([e]) => {
    if (primera) {
      primera = false;
      if (e.isIntersecting) { io.disconnect(); return; }
      solPie.classList.add('en-espera');
    }
    // Lo más que se puede ver es el dibujo entero o, en una pantalla más baja, el alto de la pantalla. Se pide un umbral
    // menos (5 %): el observador solo avisa al cruzar un umbral y puede no cruzar el último.
    const alto = e.rootBounds ? e.rootBounds.height : innerHeight - 64;
    const meta = Math.min(0.95, alto / e.boundingClientRect.height - 0.05);
    if (e.isIntersecting && e.intersectionRatio >= meta) { solPie.classList.replace('en-espera', 'amanece'); io.disconnect(); }
  }, { rootMargin: '0px 0px -64px 0px', threshold: Array.from({ length: 21 }, (_, i) => i / 20) });
  io.observe(solPie);
});

// Ejecuta la cola: un bloque por tarea, también el primero, para que cargar el módulo sea una tarea corta
function siguiente() {
  const fn = cola.shift();
  if (!fn) return;
  try { fn(); } finally { if (cola.length) setTimeout(siguiente, 0); }
}
setTimeout(siguiente, 0);
