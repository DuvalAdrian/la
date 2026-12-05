// portada.js · Portada de LAEQ: el Perú energético dentro del sol de la marca (WebGL2, sin librerías).
// Idea: «del plano a la energía real». El vídeo (alta tensión, presa, solar, eólica y Lima; solo Lima es de Perú) aparece primero como un plano
// técnico (líneas azul marino sobre papel con cuadrícula) que se dibuja solo; después el color nace desde el centro
// del sol con un frente dorado. Con el ratón, una lupa enseña lo contrario de lo que se ve (la estructura bajo la imagen).
// En el ordenador, al bajar, el sol crece hasta llenar la pantalla; a mitad de camino la imagen vuelve a ser plano y
// recupera el color. En el móvil el sol es un círculo quieto debajo de los botones (vídeo cuadrado, sin abrirse).
// Un botón pausa y reanuda el vídeo (WCAG 2.2.2).
// Solo se carga después de «load», en un momento libre (app.js), y nunca con «menos movimiento» ni «ahorro de datos».
// El lienzo no cuenta como LCP: el LCP sigue siendo el texto de la portada, pintado desde el primer momento.
// Si algo falla, la ventana dibujada con CSS (papel, cuadrícula y aro dorado) se queda tal cual.

const VERT = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;

const FRAG = `#version 300 es
precision highp float;
uniform sampler2D uVid;
uniform vec2 uRes;      // lienzo (px de dispositivo)
uniform vec2 uTexel;    // 1 / tamaño del vídeo
uniform vec4 uCaja;     // centro (px, y hacia arriba) y tamaño (px) del vídeo: cubre el sol en reposo y la pantalla abierto
uniform vec3 uMalla;    // origen (px) y paso (px) de la cuadrícula, alineada con la que dibuja el CSS en la ventana
uniform vec3 uSol;      // centro (px, y hacia arriba) y radio (px)
uniform vec4 uLupa;     // puntero (px), radio (px) y presencia 0..1
uniform float uTraza;   // 0..1 líneas del plano dibujadas
uniform float uColor;   // 0..1 avance del color desde el centro del sol
uniform float uPlano;   // 0..1 vuelta al plano al bajar
uniform float uListo;   // 0..1 el vídeo ya tiene imagen
uniform float uT;
out vec4 o;
const vec3 PAPEL = vec3(.988, .984, .973);
const vec3 CUADRO = vec3(.890, .933, .969);
const vec3 AZUL = vec3(.008, .216, .365);
const vec3 ORO = vec3(.996, .729, .157);
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float ruido(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float lum(vec2 uv){ return dot(texture(uVid, uv).rgb, vec3(.299, .587, .114)); }
float bordes(vec2 uv, float k){
  vec2 e = uTexel * k;
  float tl = lum(uv + e * vec2(-1, 1)), t = lum(uv + e * vec2(0, 1)), tr = lum(uv + e);
  float l = lum(uv - e * vec2(1, 0)), r = lum(uv + e * vec2(1, 0));
  float bl = lum(uv - e), b = lum(uv - e * vec2(0, 1)), br = lum(uv + e * vec2(1, -1));
  return length(vec2(tr + 2. * r + br - tl - 2. * l - bl, tl + 2. * t + tr - bl - 2. * b - br));
}
vec3 plano(vec2 uv, vec2 frag){
  vec2 g = abs(fract((frag - uMalla.xy) / uMalla.z + .5) - .5) * uMalla.z;
  vec3 c = mix(PAPEL, CUADRO, (1. - smoothstep(0., 1.3, min(g.x, g.y))) * .85);
  float e = bordes(uv, 1.8) * .55 + bordes(uv, 3.6) * .45;
  float linea = smoothstep(.2, .55, e) * uListo;
  float orden = ruido(frag / 110.) * .7 + ruido(frag / 27.) * .3;   // las líneas aparecen por zonas, como un dibujo
  linea *= smoothstep(orden - .05, orden + .05, uTraza * 1.12 - .06);
  return mix(c, AZUL, linea * .9);
}
void main(){
  vec2 frag = gl_FragCoord.xy;
  float d = length(frag - uSol.xy);
  vec2 dl = frag - uLupa.xy;
  float ll = length(dl);
  float aro = 1. - smoothstep(0., 1.8, abs(d - uSol.z));
  if (d > uSol.z + 3. && ll > uLupa.z + 3.) { o = vec4(0.); return; }
  float dentro = 1. - smoothstep(uSol.z - 1.5, uSol.z + .5, d);
  float enLupa = (1. - smoothstep(uLupa.z - 1.5, uLupa.z + .5, ll)) * uLupa.w * dentro;
  vec2 q = dl / max(uLupa.z, 1.);
  vec2 fr = frag - dl * max(0., 1. - dot(q, q)) * .3 * enLupa;            // refracción de la lupa
  vec2 uvv = .5 + (fr - uCaja.xy) / uCaja.zw;
  uvv.y = 1. - uvv.y;
  vec3 vid = texture(uVid, uvv).rgb;
  vid = (vid - .5) * 1.05 + .5;
  vid = mix(vid, vid * vec3(.95, .98, 1.03), .5);                            // sombras un poco azuladas
  float dn = d / max(uSol.z, 1.);
  float frente = uColor * 1.4;
  float b = dn + (ruido(frag / 70. + uT * .15) - .5) * .28;
  float col = (1. - smoothstep(frente - .2, frente, b)) * (1. - uPlano);
  float brillo = exp(-abs(b - frente) * 12.) * step(.001, uColor) * (1. - smoothstep(1.2, 1.4, frente)) * uListo;
  col = mix(col, 1. - col, enLupa) * uListo;
  vec3 c = col < .999 ? mix(plano(uvv, frag), vid, col) : vid;
  c = mix(c, ORO, brillo * .5);
  c *= 1. - smoothstep(.6, 1.05, dn) * .1 * col;                            // viñeta suave
  c += (h21(frag + fract(uT * 7.) * 91.) - .5) * .022;                       // grano
  float aroL = (1. - smoothstep(0., 1.5, abs(ll - uLupa.z))) * uLupa.w * dentro;
  c = mix(c, ORO, max(aro, aroL));
  float a = max(dentro, aro);
  o = vec4(c * a, a);
}`;

const fija = x => Math.min(1, Math.max(0, x));
const suave = x => (x = fija(x), x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

export function iniciar(portada) {
  const marco = portada.querySelector('.portada-fija');
  const ventana = portada.querySelector('.ventana');
  if (!marco || !ventana) return;
  const lienzo = document.createElement('canvas');
  lienzo.className = 'portada-lienzo';
  lienzo.setAttribute('aria-hidden', 'true');
  const gl = lienzo.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'high-performance' });
  if (!gl) return;

  // Programa
  const sombreador = (tipo, src) => { const s = gl.createShader(tipo); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, sombreador(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, sombreador(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  const paralelo = gl.getExtension('KHR_parallel_shader_compile');
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([252, 251, 248, 255]));
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);

  // Vídeo: 1280x720 donde el sol se abre a pantalla completa (mismo corte que el CSS), 640x640 en el móvil;
  // AV1 si el navegador lo decodifica, si no H.264
  const vid = document.createElement('video');
  vid.muted = true; vid.defaultMuted = true; vid.loop = true; vid.playsInline = true; vid.preload = 'auto';
  vid.setAttribute('muted', ''); vid.setAttribute('playsinline', '');
  const grande = matchMedia('(min-width: 901px)').matches;
  const base = portada.dataset[grande ? 'videoPc' : 'videoMovil'];
  if (!base) return;
  const av1 = vid.canPlayType(`video/mp4; codecs="${grande ? 'av01.0.05M.08' : 'av01.0.04M.08'}"`);
  vid.src = base + (av1 ? '.av1.mp4' : '.mp4');

  const rotulos = [...portada.querySelectorAll('.portada-planos li')];
  const pausa = portada.querySelector('.portada-pausa');
  let planoActual = -1, quieto = false, pegada = false;   // quieto: pausado por la persona; pegada: el marco es sticky (se abre)
  let U = {}, ancho = 0, alto = 0, dpr = 1, c0 = [0, 0], r0 = 0, listoEn = 0, nuevo = false, vw = 0, vh = 0;
  let lupa = [0, 0], lupaObjetivo = 0, lupaVal = 0, visible = true, pedido = 0, ultimo = 0, perdido = false, enMarcha = false;
  const movil = !matchMedia('(hover: hover) and (pointer: fine)').matches;

  const medir = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    ancho = marco.clientWidth; alto = marco.clientHeight;
    pegada = getComputedStyle(marco).position === 'sticky';
    lienzo.width = Math.round(ancho * dpr); lienzo.height = Math.round(alto * dpr);
    // offsetLeft/Top/Width no incluyen la escala que el CSS aplica con --p: es la ventana en reposo
    r0 = ventana.offsetWidth / 2;
    c0 = [ventana.offsetLeft + r0, ventana.offsetTop + ventana.offsetHeight / 2];
  };
  const progreso = () => {
    if (!pegada) return 0;
    const r = portada.getBoundingClientRect();
    const recorrido = r.height - innerHeight;
    return recorrido > 8 ? fija(-r.top / recorrido) : 0;
  };
  // Centro y radio del sol para un avance p (0 en reposo, abierto del todo a partir de 0,85)
  const sol = p => {
    const e = suave(p / .85);
    return [c0[0] + (ancho / 2 - c0[0]) * e, c0[1] + (alto / 2 - c0[1]) * e, r0 + (Math.hypot(ancho / 2, alto / 2) * 1.02 - r0) * e, e];
  };

  const dibujar = ahora => {
    if (perdido) return;
    if (nuevo && vid.readyState >= 2) {
      gl.bindTexture(gl.TEXTURE_2D, tex);
      if (vw !== vid.videoWidth) { vw = vid.videoWidth; vh = vid.videoHeight; gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, vid); }
      else gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, vid);
      nuevo = !('requestVideoFrameCallback' in vid);
      if (!listoEn) listoEn = ahora;
      // Rótulo del plano que se ve: cada plano dura 2,8 s más 0,8 de fundido (ver preparar_video.py)
      let k = Math.floor((vid.currentTime - .4) / 2.8);
      if (k < 0 || k >= rotulos.length) k = 0;
      if (k !== planoActual && rotulos.length) { rotulos.forEach((li, i) => li.classList.toggle('activo', i === k)); planoActual = k; }
    }
    const p = progreso(), [cx, cy, r, e] = sol(p);
    const t = listoEn ? (ahora - listoEn) / 1000 : 0;
    lupaVal += (lupaObjetivo - lupaVal) * .12;
    // Cubrir: en reposo el vídeo cubre la caja del sol; abierto, toda la pantalla (un leve acercamiento al abrirse)
    const bw = 2 * r0 + (ancho - 2 * r0) * e, bh = 2 * r0 + (alto - 2 * r0) * e;
    const k = vw && vh ? Math.max(bw / vw, bh / vh) : 1;
    gl.viewport(0, 0, lienzo.width, lienzo.height);
    gl.useProgram(prog);
    gl.uniform2f(U.uRes, lienzo.width, lienzo.height);
    gl.uniform2f(U.uTexel, 1 / (vw || 1), 1 / (vh || 1));
    gl.uniform4f(U.uCaja, cx * dpr, (alto - cy) * dpr, (vw ? vw * k : bw) * dpr, (vh ? vh * k : bh) * dpr);
    // Cuadrícula fija (la del sol en reposo): líneas a 27,5 px del borde izquierdo e inferior de la caja, cada 28 px
    gl.uniform3f(U.uMalla, (c0[0] - r0 + 27.5) * dpr, (alto - c0[1] - r0 + 27.5) * dpr, 28 * dpr);
    gl.uniform3f(U.uSol, cx * dpr, (alto - cy) * dpr, r * dpr);
    gl.uniform4f(U.uLupa, lupa[0] * dpr, (alto - lupa[1]) * dpr, (movil ? 0 : 92) * dpr, movil ? 0 : lupaVal);
    gl.uniform1f(U.uTraza, listoEn ? suave(t / 1.9) : 0);
    gl.uniform1f(U.uColor, listoEn ? suave((t - 1.7) / 1.7) : 0);
    gl.uniform1f(U.uPlano, Math.sin(Math.PI * fija((p - .06) / .5)) * .9);
    gl.uniform1f(U.uListo, listoEn ? fija(t / .4) : 0);
    gl.uniform1f(U.uT, ahora / 1000);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const cuadro = ahora => {
    pedido = 0;
    if (!visible || perdido || document.hidden) return;
    pedido = requestAnimationFrame(cuadro);
    if (movil && ahora - ultimo < 30) return;   // 30 fps en el móvil: menos batería
    ultimo = ahora;
    dibujar(ahora);
  };
  const seguir = () => { if (!pedido && visible && !document.hidden && !perdido) pedido = requestAnimationFrame(cuadro); };

  const arrancar = () => {
    if (enMarcha || perdido) return;
    enMarcha = true;
    U = Object.fromEntries(['uVid', 'uRes', 'uTexel', 'uCaja', 'uMalla', 'uSol', 'uLupa', 'uTraza', 'uColor', 'uPlano', 'uListo', 'uT'].map(n => [n, gl.getUniformLocation(prog, n)]));
    const loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    gl.useProgram(prog);
    gl.uniform1i(U.uVid, 0);
    marco.prepend(lienzo);
    medir();
    new ResizeObserver(() => { medir(); dibujar(performance.now()); }).observe(marco);
    new IntersectionObserver(([x]) => {
      visible = x.isIntersecting;
      if (visible) { if (!quieto) vid.play().catch(() => {}); seguir(); } else vid.pause();
    }).observe(portada);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) seguir(); });
    if ('requestVideoFrameCallback' in vid) {
      const marcar = () => { nuevo = true; vid.requestVideoFrameCallback(marcar); };
      vid.requestVideoFrameCallback(marcar);
    }
    if (!movil) {
      marco.addEventListener('pointermove', ev => {
        const r = marco.getBoundingClientRect();
        lupa = [ev.clientX - r.left, ev.clientY - r.top];
        const [cx, cy, rr] = sol(progreso());
        lupaObjetivo = Math.hypot(lupa[0] - cx, lupa[1] - cy) < rr - 20 ? 1 : 0;
      }, { passive: true });
      marco.addEventListener('pointerleave', () => { lupaObjetivo = 0; }, { passive: true });
    }
    // El vídeo entra con su primer fotograma; si el navegador no deja reproducir (ahorro de batería), queda el fotograma fijo
    const mostrar = () => { portada.classList.add('gl-listo'); nuevo = true; seguir(); };
    vid.addEventListener('playing', () => { portada.classList.add('en-vivo'); if (pausa) pausa.hidden = false; }, { once: true });
    if (pausa) pausa.addEventListener('click', () => {
      quieto = !quieto;
      if (quieto) vid.pause(); else vid.play().catch(() => {});
      pausa.classList.toggle('pausado', quieto);
      pausa.setAttribute('aria-label', quieto ? pausa.dataset.seguir : pausa.dataset.pausar);
    });
    if (vid.readyState >= 2) mostrar(); else vid.addEventListener('loadeddata', mostrar, { once: true });
    vid.play().catch(() => {});
    seguir();
  };

  const apagar = () => {
    perdido = true;
    if (pedido) cancelAnimationFrame(pedido);
    pedido = 0; vid.pause(); vid.removeAttribute('src'); vid.load();
    portada.classList.remove('gl-listo', 'en-vivo'); lienzo.remove();
    if (pausa) pausa.hidden = true;
  };
  lienzo.addEventListener('webglcontextlost', e => { e.preventDefault(); apagar(); });
  vid.addEventListener('error', apagar, { once: true });

  // Compilación en segundo plano cuando se puede (sin bloquear el hilo principal)
  const listo = () => { if (gl.getProgramParameter(prog, gl.LINK_STATUS)) arrancar(); };
  if (paralelo) {
    const esperar = () => (gl.getProgramParameter(prog, paralelo.COMPLETION_STATUS_KHR) ? listo() : setTimeout(esperar, 40));
    esperar();
  } else setTimeout(listo, 0);
}
