// motor.js · Motor de movimiento compartido de la demo de LAEQ (brief «Alta Tensión», receta R1, fase F1).
// Carga GSAP 3.15 + ScrollTrigger + SplitText + DrawSVGPlugin (y Lenis solo con puntero fino, sin «reducir movimiento»
// y sin «ahorro de datos») UNA sola vez, desde demo/js/vendor/ (copias locales, sin CDN). Lo arranca app.js (bloque 15)
// después de la carga de la página y en un momento libre; las piezas lo piden con el segundo argumento de iniciar()
// (`herramientas.motor()`) o con `window.laeqMotor()`. Las dos devuelven la misma promesa:
//   const { gsap, ScrollTrigger, SplitText, DrawSVGPlugin, lenis, reducido } = await herramientas.motor();
// Reglas:
//  - Sin JavaScript todo se lee: el motor solo anima lo que YA está visible en el HTML (estados finales en el CSS).
//  - Con «reducir movimiento» (reducido = true): sin Lenis, sin scrub y sin entradas; las piezas dejan el estado final.
//  - Lo que ya se ve al arrancar no se anima (no hay parpadeo de contenido que desaparece y vuelve).
// Los scripts UMD se añaden con async=false: se descargan a la vez y se ejecutan en orden, cada uno en su propia tarea.
const VENDOR = {"gsap": "/js/vendor/gsap/gsap.min.js?v=3d1bea374a", "ScrollTrigger": "/js/vendor/gsap/ScrollTrigger.min.js?v=b5bb360661", "SplitText": "/js/vendor/gsap/SplitText.min.js?v=7b299a6b26", "DrawSVGPlugin": "/js/vendor/gsap/DrawSVGPlugin.min.js?v=e950c5fb54", "lenis": "/js/vendor/lenis/lenis.min.js?v=757d080648"};
const d = document, html = d.documentElement;
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const fino = matchMedia('(hover: hover) and (pointer: fine)');
const ahorro = !!(navigator.connection && navigator.connection.saveData);
let promesa = null, arrancado = false;
// [F4] rend H04: ceder el hilo entre los pasos del arranque (registrar cada plugin, crear Lenis, partir cada titular),
// para que ninguno se junte con otro en una tarea larga (> 50 ms) que bloquee un toque o una tecla
const ceder = () => (globalThis.scheduler && scheduler.yield ? scheduler.yield() : new Promise(r => setTimeout(r, 0)));

const script = src => new Promise((ok, mal) => {
  const s = d.createElement('script');
  s.src = src; s.async = false;
  s.onload = ok; s.onerror = () => mal(new Error('motor: no se pudo cargar ' + src));
  d.head.append(s);
});

// Lenis sí o no (lo decide el visitante: puntero fino, movimiento normal y sin ahorro de datos)
export const conLenis = () => !reduce.matches && fino.matches && !ahorro;

export function cargar() {
  if (promesa) return promesa;
  promesa = (async () => {
    const lista = ['gsap', 'ScrollTrigger', 'SplitText', 'DrawSVGPlugin'];
    const lenisSi = conLenis();
    if (lenisSi) lista.push('lenis');
    await Promise.all(lista.map(n => script(VENDOR[n])));
    const { gsap, ScrollTrigger, SplitText, DrawSVGPlugin } = window;
    for (const plugin of [ScrollTrigger, SplitText, DrawSVGPlugin]) { await ceder(); gsap.registerPlugin(plugin); }
    let lenis = null;
    if (lenisSi && window.Lenis) {
      await ceder();
      // anchors:false: los saltos a anclas siguen siendo nativos (directos), como pide content-visibility (ver LEEME_DEMO)
      lenis = new window.Lenis({ lerp: 0.1, smoothWheel: true, anchors: false, autoRaf: false });
      lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add(t => lenis.raf(t * 1000));
      gsap.ticker.lagSmoothing(0);
      // Un formulario o un panel que se desplaza por dentro no debe arrastrar la página
      d.querySelectorAll('textarea, select, .tabla-envoltura, .nav').forEach(el => el.setAttribute('data-lenis-prevent', ''));
    }
    // Si el visitante pide «reducir movimiento» con la página abierta, se recarga para quedar en estados finales (R1)
    reduce.addEventListener('change', () => { if (reduce.matches) location.reload(); }, { once: true });
    html.classList.add('motor-listo');
    return { gsap, ScrollTrigger, SplitText, DrawSVGPlugin, lenis, reducido: reduce.matches };
  })();
  return promesa;
}

// ¿Se ve ya el elemento? (lo visible al arrancar no se anima)
const visible = el => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; };

// Comportamientos comunes por atributo (las piezas pueden usarlos en su HTML sin escribir JS):
//   data-split       titular que entra por líneas con máscara al llegar (una vez)
//   data-energize    párrafo cuyas palabras pasan de --fg-3 a --fg al ritmo del scroll (A5). Legible en todo momento
//   data-dibujar     <svg> cuyos trazos .trazo se dibujan al llegar (DrawSVG, una vez)
export async function iniciar() {
  if (arrancado) return cargar();
  arrancado = true;
  const m = await cargar();
  if (m.reducido) return m;
  await ceder();
  const { gsap, ScrollTrigger, SplitText } = m;
  // aria: SplitText pone aria-label en el elemento partido, y eso solo vale en encabezados (en un <p> está prohibido).
  // Fuera de un encabezado se usa aria:'none': el texto sigue en el DOM, en orden, y se lee igual.
  const aria = el => (el.matches('h1,h2,h3,h4,h5,h6') ? 'auto' : 'none');
  for (const el of d.querySelectorAll('[data-split]')) {
    if (visible(el)) continue;
    await ceder();
    SplitText.create(el, {
      type: 'lines,words', mask: 'lines', linesClass: 'split-linea', autoSplit: true, aria: aria(el),
      onSplit: self => gsap.from(self.lines, {
        yPercent: 110, duration: 0.9, ease: 'power3.out', stagger: 0.08,
        scrollTrigger: { trigger: el, start: 'top 85%', once: true },
      }),
    });
  }
  await ceder();
  d.querySelectorAll('[data-energize]').forEach(el => {
    SplitText.create(el, {
      type: 'words', tag: 'span', wordsClass: 'split-palabra', autoSplit: true, aria: aria(el),
      onSplit: self => {
        const cs = getComputedStyle(el);  // GSAP interpola colores resueltos, no var()
        const desde = cs.getPropertyValue('--fg-3').trim(), hasta = cs.getPropertyValue('--fg').trim();
        return gsap.fromTo(self.words, { color: desde }, {
          color: hasta, stagger: 0.1, ease: 'none',
          scrollTrigger: { trigger: el, start: 'top 75%', end: 'bottom 45%', scrub: true },
        });
      },
    });
  });
  d.querySelectorAll('svg[data-dibujar]').forEach(svg => {
    if (visible(svg)) return;
    gsap.from(svg.querySelectorAll('.trazo'), {
      drawSVG: 0, duration: 1.2, ease: 'power2.inOut', stagger: 0.12,
      scrollTrigger: { trigger: svg, start: 'top 80%', once: true },
    });
  });
  // [F4] rend H16: las alturas cambian cuando content-visibility pinta una sección (.cv) con un alto distinto de su
  // reserva. Antes se esperaba al «load», que ya había pasado (el motor arranca después): ahora se recalculan las
  // posiciones de ScrollTrigger 200 ms después del último cambio de una .cv, y solo si cambió el alto de la página.
  let alto = d.documentElement.scrollHeight, espera = 0;
  const recalcular = () => {
    clearTimeout(espera);
    espera = setTimeout(() => { const a = d.documentElement.scrollHeight; if (a !== alto) { alto = a; ScrollTrigger.refresh(); } }, 200);
  };
  d.querySelectorAll('.cv').forEach(el => el.addEventListener('contentvisibilityautostatechange', e => { if (!e.skipped) recalcular(); }));
  recalcular();
  return m;
}
