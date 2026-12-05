// piezas/manifiesto.js · DUEÑO s2. Manifiesto que se energiza (brief A5, receta R1).
// Las palabras pasan de --fg-3 (legible en todo momento) a --fg, y las de <strong class="carga"> a --accent (ámbar
// en el tema hv), al ritmo del scroll (scrub). El conductor de la izquierda se carga a la vez. Con «reducir
// movimiento» no se hace nada: el CSS ya trae el estado final. SplitText va con tag 'span' y aria 'none' (es un <p>).
export async function iniciar(el, herramientas) {
  if (herramientas.reducido) return;
  // [f2] Plan de rendimiento, paso 3 (H04): el motor (GSAP) ya no se pide nada más cargar la página (app.js inicia esta
  // pieza a una pantalla de distancia), sino cuando el manifiesto está a un 25 % de pantalla; y se cede el hilo antes de
  // partir el texto. Mientras tanto, el CSS ya muestra el estado final.
  await new Promise((listo) => {
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); listo(); } }, { rootMargin: '25% 0px' });
    io.observe(el);
  });
  const { gsap, SplitText } = await herramientas.motor();
  const p = el.querySelector('.manifiesto-texto');
  const carga = el.querySelector('.conductor-carga');
  if (!p) return;
  const cs = getComputedStyle(p);   // GSAP interpola colores resueltos, no var()
  const c3 = cs.getPropertyValue('--fg-3').trim();
  const cf = cs.getPropertyValue('--fg').trim();
  const ca = cs.getPropertyValue('--accent').trim();
  await new Promise((r) => setTimeout(r));   // ceder el hilo: partir el texto va en otra tarea
  SplitText.create(p, {
    type: 'words', tag: 'span', wordsClass: 'split-palabra', autoSplit: true, aria: 'none',
    onSplit: (self) => {
      const tl = gsap.timeline({ scrollTrigger: { trigger: p, start: 'top 78%', end: 'bottom 48%', scrub: 0.6 } });
      tl.fromTo(self.words, { color: c3 }, {
        color: (i, w) => (w.closest('.carga') ? ca : cf), stagger: 0.1, ease: 'none',
      }, 0);
      if (carga) tl.fromTo(carga, { scaleY: 0 }, { scaleY: 1, ease: 'none', duration: tl.duration() }, 0);
      return tl;
    },
  });
}
