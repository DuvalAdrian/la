// sol.js · Portada animada de LAEQ (WebGL2 + campos de distancia con signo, SDF).
// La marca del logo (rejilla de paneles en «L» + sol) cobra vida:
// - el sol se coloca según la hora real de Lima (generativo: cambia con la hora del visitante);
// - cerca del puntero los paneles se ablandan y se funden entre sí (morfología SDF);
// - un brillo del sol cruza los paneles cada pocos segundos (máximo 1 destello cada 9,5 s).
// Solo se carga después de «load», en un momento libre, y si hay aceleración gráfica real.
// Si algo falla, el dibujo fijo (SVG) que ya está en la página se queda tal cual.

const VERT = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;

const FRAG = `#version 300 es
precision highp float;
uniform vec3 uMarca;    // origen de la marca (px del lienzo, y hacia arriba) y escala (px por unidad)
uniform float uT;
uniform vec3 uPtr;      // puntero (px) y presencia 0..1
uniform vec2 uSol;      // desplazamiento del sol según la hora de Lima
uniform float uDia;     // 0 noche · 1 mediodía
uniform float uBarrido; // posición del brillo que cruza los paneles
out vec4 o;
const float K = 0.29;   // inclinación de los paneles del logo
const vec3 AZUL = vec3(0.008,0.216,0.365);
const vec3 AZUL2 = vec3(0.047,0.318,0.522);
const vec3 ORO1 = vec3(1.0,0.827,0.302);
const vec3 ORO2 = vec3(0.961,0.651,0.137);
const vec3 LUZ = vec3(1.0,0.957,0.839);
const vec3 FANTASMA = vec3(0.80,0.86,0.92);
const vec3 SOMBRA = vec3(0.843,0.890,0.925);

float caja(vec2 q, vec2 b, float r){ vec2 d = abs(q) - b + r; return length(max(d, 0.)) + min(max(d.x, d.y), 0.) - r; }
float smin(float a, float b, float k){ float h = max(k - abs(a - b), 0.) / k; return min(a, b) - h * h * k * .25; }
vec2 recta(vec2 q){ return vec2(q.x - K * q.y, q.y); }
void sobre(inout vec4 acc, vec3 c, float a){ acc = vec4(c * a, a) + acc * (1. - a); }

void main(){
  float s = uMarca.z;
  vec2 q = (gl_FragCoord.xy - uMarca.xy) / s;
  vec2 p = (uPtr.xy - uMarca.xy) / s;
  float aa = 1.2 / s;
  vec2 u = recta(q);
  vec4 acc = vec4(0.);

  // 1. Halo cálido del sol (más intenso de día)
  vec2 cs = vec2(0.131, 0.197) + uSol;
  float r0 = length(q - cs);
  float halo = exp(-max(r0 - 0.30, 0.) * 3.2) * (0.18 + 0.30 * uDia) * (0.96 + 0.04 * sin(uT * 0.6));
  sobre(acc, mix(LUZ, ORO1, 0.35), clamp(halo, 0., 1.));

  // 2. Campo de paneles que sigue detrás de la marca y se apaga con la distancia
  vec2 id = vec2(floor((u.x + 0.333 + 0.0975) / 0.195), floor((u.y - 0.223 + 0.102) / 0.204));
  vec2 c0 = vec2(-0.333 + 0.195 * id.x, 0.223 + 0.204 * id.y);
  bool enMarca = id.x >= 0. && id.x <= 5. && id.y >= -3. && id.y <= 0.;
  if(!enMarca){
    float dg = caja(u - c0, vec2(0.075, 0.0785), 0.014);
    vec2 cw = vec2(c0.x + K * c0.y, c0.y);
    float lejos = length((cw - vec2(0., -0.05)) * vec2(1., 1.35));
    float cerca = uPtr.z * smoothstep(0.5, 0., length(cw - p));
    sobre(acc, FANTASMA, smoothstep(aa, -aa, dg) * smoothstep(1.85, 0.45, lejos) * (0.40 + 0.35 * cerca));
  }

  // 3. Sombra bajo la marca
  float de = length((q - vec2(0.08, -0.625)) / vec2(0.415, 0.04)) - 1.;
  sobre(acc, SOMBRA, smoothstep(0.5, -0.7, de) * 0.9);

  // 4. Sol
  float t = clamp(dot(q - cs, normalize(vec2(0.55, -0.83))) / 0.302 * 0.5 + 0.5, 0., 1.);
  vec3 csol = mix(ORO1, ORO2, smoothstep(0.15, 1.0, t));
  csol = mix(csol, vec3(0.99, 0.93, 0.80), 0.45 * (1. - uDia));
  sobre(acc, csol, smoothstep(aa, -aa, r0 - 0.302));

  // 5. Paneles y «L»: cerca del puntero se ablandan y se funden
  float d = 1e3; float blando = 0.;
  for(int i = 0; i < 6; i++){
    vec2 c = vec2(i % 2 == 0 ? -0.333 : -0.138, 0.223 - 0.204 * float(i / 2));
    vec2 cw = vec2(c.x + K * c.y, c.y);
    float m = uPtr.z * smoothstep(0.42, 0.0, length(cw - p));
    blando = max(blando, m);
    vec2 sube = (p - cw) * 0.06 * m;
    float di = caja(recta(q - sube) - c, vec2(0.075, 0.0785) * (1. - 0.06 * m), mix(0.010, 0.062, m));
    d = smin(d, di, 0.004 + 0.07 * m);
  }
  float dl = min(caja(u - vec2(0.0695, -0.0995), vec2(0.0835, 0.4005), 0.008),
                 caja(u - vec2(0.2885, -0.42), vec2(0.3025, 0.08), 0.008));
  d = smin(d, dl, 0.004 + 0.05 * blando);
  vec3 cp = mix(AZUL, AZUL2, smoothstep(-0.55, 0.4, q.y) * 0.55);
  cp = mix(cp, AZUL2 * 1.25, smoothstep(-0.016, -0.004, d) * 0.35);
  float b = q.x * 0.78 + q.y * 0.62;
  cp = mix(cp, ORO1, exp(-pow((b - uBarrido) * 5.5, 2.)) * 0.20);
  cp = mix(cp, vec3(0.62, 0.80, 0.95), uPtr.z * exp(-dot(q - p, q - p) * 26.) * 0.30);
  sobre(acc, cp, smoothstep(aa, -aa, d));

  float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
  acc.rgb += n * (1.5 / 255.) * acc.a;
  o = acc;
}`;

const suave = k => (k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);

// Hora de Lima (UTC−5, sin horario de verano) → posición y calidez del sol
function solDeLima(fecha = new Date()) {
  const partes = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Lima', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(fecha);
  const h = +partes.find(x => x.type === 'hour').value + +partes.find(x => x.type === 'minute').value / 60;
  const elev = Math.sin(Math.PI * (h - 6) / 12);
  return {
    dx: Math.max(-1, Math.min(1, (h - 12) / 6)) * 0.05,
    dy: (Math.max(-0.35, elev) - 0.7) * 0.12,
    dia: Math.max(0, Math.min(1, elev * 1.4 + 0.15)),
  };
}

export function iniciar(seccion) {
  const marca = seccion.querySelector('.portada-marca');
  if (!marca) return false;
  const forzar = new URLSearchParams(location.search).has('gl');
  const lienzo = document.createElement('canvas');
  lienzo.setAttribute('aria-hidden', 'true');
  const gl = lienzo.getContext('webgl2', {
    alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false,
    powerPreference: 'low-power', failIfMajorPerformanceCaveat: !forzar,
  });
  if (!gl) return false;
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const motor = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '');
  if (!forzar && /swiftshader|llvmpipe|software|basic render/i.test(motor)) return false;

  const prog = gl.createProgram();
  for (const [tipo, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
    const sh = gl.createShader(tipo); gl.shaderSource(sh, src); gl.compileShader(sh); gl.attachShader(prog, sh);
  }
  gl.linkProgram(prog);
  const paralelo = gl.getExtension('KHR_parallel_shader_compile');

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);

  const E = { calidad: innerWidth < 900 ? 0.75 : 1, dpr: 1, marca: [0, 0, 1], ptr: [0, 0], obj: [0, 0], pres: 0, ultimo: -1e9, t: 0, barrido: 2.2 };
  let U = null, activo = false, pedido = 0, t0 = 0, mostrado = false, listo = false, perdido = false;
  let sol = { dx: 0, dy: 0, dia: 1 }, meta = solDeLima();
  const tiempos = [];

  function medir() {
    const r = seccion.getBoundingClientRect(), m = marca.getBoundingClientRect();
    E.dpr = Math.min(devicePixelRatio || 1, 1.5) * E.calidad;
    const w = Math.max(1, Math.round(r.width * E.dpr)), h = Math.max(1, Math.round(r.height * E.dpr));
    const nuevo = lienzo.width !== w || lienzo.height !== h;
    if (nuevo) { lienzo.width = w; lienzo.height = h; }
    const s = (m.height * E.dpr) / 1.25;
    E.marca = [(m.left - r.left + m.width / 2) * E.dpr - 0.005 * s, h - (m.top - r.top + m.height / 2) * E.dpr + 0.083 * s, s];
    // Cambiar el tamaño borra el lienzo, y el ResizeObserver llega después del fotograma ya dibujado:
    // se dibuja otra vez en el acto (también en pausa, para no volver a un lienzo vacío) y el logo no parpadea
    if (nuevo && listo && !perdido) dibujar();
  }

  // Pinta el estado actual (lo calcula cuadro()); también la usa medir() tras cambiar el tamaño
  function dibujar() {
    gl.viewport(0, 0, lienzo.width, lienzo.height);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform3f(U.uMarca, ...E.marca);
    gl.uniform1f(U.uT, E.t);
    gl.uniform3f(U.uPtr, E.ptr[0], E.ptr[1], E.pres);
    gl.uniform2f(U.uSol, sol.dx, sol.dy);
    gl.uniform1f(U.uDia, sol.dia);
    gl.uniform1f(U.uBarrido, E.barrido);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (!mostrado) { mostrado = true; seccion.classList.add('gl-listo'); }
  }

  function cuadro(ahora) {
    if (!activo) { pedido = 0; return; }
    pedido = requestAnimationFrame(cuadro);
    if (!listo) {
      if (paralelo && !gl.getProgramParameter(prog, paralelo.COMPLETION_STATUS_KHR)) return;
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { parar(); return; }
      gl.useProgram(prog);
      const loc = gl.getAttribLocation(prog, 'p');
      gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      U = Object.fromEntries(['uMarca', 'uT', 'uPtr', 'uSol', 'uDia', 'uBarrido'].map(n => [n, gl.getUniformLocation(prog, n)]));
      listo = true; t0 = ahora;
    }
    const t = (ahora - t0) / 1000;
    if (tiempos.length < 60) tiempos.push(ahora);
    else if (tiempos.length === 60) {
      tiempos.push(0);
      const medio = (tiempos[59] - tiempos[0]) / 59;
      if (medio > 24 && E.calidad > 0.5) { E.calidad *= 0.75; medir(); }
    }
    const k = suave(Math.min(1, t / 2.6));
    sol = { dx: meta.dx * k, dy: meta.dy * k, dia: 1 + (meta.dia - 1) * k };
    E.pres += ((ahora - E.ultimo < 2500 ? 1 : 0) - E.pres) * 0.05;
    E.ptr[0] += (E.obj[0] - E.ptr[0]) * 0.12; E.ptr[1] += (E.obj[1] - E.ptr[1]) * 0.12;
    const ciclo = (t + 0.4) % 9.5;
    E.barrido = ciclo < 3.2 ? -1.3 + 2.6 * suave(ciclo / 3.2) : 2.2;
    E.t = t;
    dibujar();
  }

  // Con el contexto WebGL perdido no se vuelve a arrancar: se queda el dibujo fijo (SVG)
  function arrancar() { if (!activo && !perdido) { activo = true; pedido = requestAnimationFrame(cuadro); } }
  function parar() {
    activo = false; if (pedido) cancelAnimationFrame(pedido); pedido = 0;
    // Si se pausa antes de juntar los 60 fotogramas de la medición, se mide de nuevo al volver (la pausa no cuenta)
    if (tiempos.length < 60) tiempos.length = 0;
  }

  seccion.prepend(lienzo);
  medir();
  new ResizeObserver(medir).observe(seccion);
  let visible = false;
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    visible && !document.hidden ? arrancar() : parar();
  }).observe(seccion);
  document.addEventListener('visibilitychange', () => (document.hidden ? parar() : visible && arrancar()));
  seccion.addEventListener('pointermove', e => {
    const r = lienzo.getBoundingClientRect();
    E.obj = [(e.clientX - r.left) * E.dpr, (r.bottom - e.clientY) * E.dpr];
    if (E.pres < 0.02) E.ptr = [...E.obj];
    E.ultimo = performance.now();
  }, { passive: true });
  // Contexto perdido: se para el bucle para siempre y vuelve a verse el logo SVG (sin preventDefault, porque no se restaura)
  lienzo.addEventListener('webglcontextlost', () => { perdido = true; parar(); seccion.classList.remove('gl-listo'); });
  setInterval(() => { meta = solDeLima(); }, 60000);
  return true;
}
