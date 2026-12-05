// piezas/subestacion.js · DUEÑO s2. «Construye la subestación» (brief A6, receta R4) sin secuestrar el scroll.
// Observa qué paso (<li data-paso>) cruza el centro de la pantalla: ese paso lleva aria-current="step", su parte del
// unifilar se resalta y las partes de los pasos siguientes quedan «futuro» (sin dibujar). El dibujo es CSS
// (stroke-dashoffset con pathLength=1), así que no hace falta cargar GSAP.
// Con «reducir movimiento», el diagrama queda completo y solo cambia el resaltado. Sin JS, todo sale completo.
export function iniciar(el, herramientas = {}) {
  const svg = el.querySelector('.sub-diagrama .unifilar');
  if (!svg) return;
  const partes = [...svg.querySelectorAll('.parte')];
  const pasos = [...el.querySelectorAll('.sub-lista > [data-paso], .capa-mercado[data-paso]')];
  const reducido = !!herramientas.reducido;
  let actual = -1;

  // [f2] H13: grosores en px de pantalla, como el resto de unifilares del sitio. --px = unidades del viewBox por px
  // (la CSS multiplica cada grosor por él). Se recalcula si cambia el tamaño del diagrama (oculto en el móvil: no hace nada).
  const escala = () => { const m = svg.getScreenCTM(); if (m && m.a > 0) svg.style.setProperty('--px', (1 / m.a).toFixed(3)); };
  new ResizeObserver(escala).observe(svg);

  const pintar = (n) => {
    if (n === actual) return;
    actual = n;
    for (const g of partes) {
      const p = +g.dataset.parte;
      const futuro = !reducido && p > n;
      g.classList.toggle('futuro', futuro);
      g.classList.toggle('activo', p === n);
      g.classList.toggle('hecho', !futuro && p !== n);
    }
    for (const s of pasos) {
      if (+s.dataset.paso === n) s.setAttribute('aria-current', 'step');
      else s.removeAttribute('aria-current');
    }
  };

  // Estado inicial según dónde esté la página (p. ej. al volver atrás o al llegar con un ancla)
  const centro = innerHeight / 2;
  let inicial = 0;
  for (const s of pasos) if (s.getBoundingClientRect().top < centro) inicial = +s.dataset.paso;
  pintar(inicial);

  const io = new IntersectionObserver((entradas) => {
    for (const en of entradas) if (en.isIntersecting) pintar(+en.target.dataset.paso);
  }, { rootMargin: '-50% 0px -50% 0px' });
  pasos.forEach((s) => io.observe(s));

  // Por encima del primer paso, el diagrama vuelve a estar vacío (solo con movimiento: con «reducir», queda completo)
  const primero = pasos[0];
  const arriba = new IntersectionObserver(([en]) => {
    if (!en.isIntersecting && en.boundingClientRect.top > innerHeight / 2 && !reducido) pintar(0);
  }, { rootMargin: '-50% 0px -50% 0px' });
  if (primero) arriba.observe(primero);

  // Capa de mercado: al pasar el ratón o el foco por un actor, se resalta su etiqueta en el diagrama
  const tags = new Map([...svg.querySelectorAll('.tag')].map((t) => [t.dataset.actor, t]));
  el.querySelectorAll('.actor').forEach((a) => {
    const t = tags.get(a.dataset.actor);
    if (!t) return;
    const on = () => t.classList.add('foco');
    const off = () => t.classList.remove('foco');
    a.addEventListener('pointerenter', on);
    a.addEventListener('pointerleave', off);
    a.addEventListener('focusin', on);
    a.addEventListener('focusout', off);
  });
}
