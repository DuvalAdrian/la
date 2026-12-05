// piezas/entrada.js · F1 · Entrada a oscuras «Mantén para energizar» (brief A1, receta R2).
// La carga app.js (bloque [s1]) SOLO en la 1.ª visita de la sesión, sin «reducir movimiento» y en la portada. La portada
// ya está pintada a oscuras (el titular es el LCP); el mando es el seccionador del unifilar (en el móvil, bajo los
// botones). Al energizar: el seccionador se cierra y el sol se enciende (.16 s; .1 s en táctil); después la luz sale del
// centro del sol con una transición de vista (un círculo de .5 s; .4 s en táctil; la cabecera va dentro de la misma
// instantánea) y la corriente se traza una vez del sol a las cargas. El titular no se vuelve a animar: cada línea
// cambia de color cuando la alcanza el círculo.
// Tiempos contados desde el primer pintado (FCP): con ratón todo acaba en ≈ 1 s y en táctil en ≈ 1,3 s; el anillo se
// llena solo, mantener pulsado lo acelera y un clic, Enter o Espacio lo completan al momento. Escape y «Entrar sin
// animación» energizan sin efecto. Sin sonido. Nada parpadea: un único cambio de luz.
const d = document, html = d.documentElement;
const CLAVE = 'laeq:energia';
const CARGA = 1000;   // ms como mucho que tarda en llenarse solo el anillo
// Por tipo de puntero (ms): total = de FCP al final de la luz; minimo = anillo más corto; cierre = el seccionador se
// cierra y el sol se enciende antes de la luz; luz = círculo de luz; resto = lo que va del cierre al final de la luz
// (con ratón, lo visible de la luz: ≈ 400 ms por la curva; en táctil, además, ≈ 100 ms que tarda un móvil lento en
// preparar la transición). En el móvil lento esta pieza llega ≈ 0,6 s después del primer pintado: con estos tiempos
// el anillo baja a 150 ms y la luz acaba antes de FCP + 1,5 s (R2), también en las cargas más lentas.
const RATON = { total: 1000, minimo: 240, cierre: 160, luz: 500, resto: 400 };
const TACTIL = { total: 1300, minimo: 150, cierre: 100, luz: 400, resto: 480 };
const curva = 'cubic-bezier(.65,0,.35,1)';

export function iniciar(raiz) {
  const portada = d.getElementById('portada');
  const boton = raiz.querySelector('.entrada-boton');
  const saltar = raiz.querySelector('.entrada-saltar');
  const fcp = performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? performance.now();
  const t = matchMedia('(pointer: fine)').matches ? RATON : TACTIL;
  const carga = Math.max(t.minimo, Math.min(CARGA, t.total - t.cierre - t.resto - (performance.now() - fcp)));
  let p = 0, rafId = 0, ultimo = 0, manteniendo = false, hecho = false;

  const pintar = () => raiz.style.setProperty('--p', p.toFixed(3));
  const energizar = (conEfecto = true) => {
    if (hecho) return;
    hecho = true;
    cancelAnimationFrame(rafId);
    d.removeEventListener('keydown', teclas, true);
    try { sessionStorage.setItem(CLAVE, '1'); } catch (_) {}
    const enMando = raiz.contains(d.activeElement);
    p = 1;
    pintar();
    const final = () => {
      portada.dataset.energia = 'on';
      portada.removeAttribute('data-pt-mando');
      portada.removeAttribute('data-pt-cierra');
      raiz.hidden = true;
      // La cabecera vuelve a su tema (app.js la puso a oscuras; su bloque 2b la vuelve a oscurecer sobre otra sección hv)
      const cab = d.querySelector('.cabecera');
      if (cab) { cab.removeAttribute('data-pt-oscura'); if (scrollY < innerHeight) delete cab.dataset.theme; }
      // El foco no se pierde: si estaba en el mando, pasa al contenido (sin mover la página)
      if (enMando) d.getElementById('contenido')?.focus({ preventScroll: true });
      d.dispatchEvent(new CustomEvent('laeq:energia'));
    };
    if (!conEfecto) { final(); return; }
    portada.setAttribute('data-pt-transicion', '');
    portada.setAttribute('data-pt-cierra', '');
    setTimeout(() => luz(portada, final, t.luz), t.cierre);
  };

  const paso = ahora => {
    const dt = ultimo ? ahora - ultimo : 16;
    ultimo = ahora;
    p = Math.min(1, p + dt / (manteniendo ? carga * 0.6 : carga));   // mantener acelera; soltar no retrocede
    pintar();
    if (p >= 1) { energizar(true); return; }
    rafId = requestAnimationFrame(paso);
  };
  const teclas = e => {
    if (e.key === 'Escape') { energizar(false); return; }
    // Enter energiza si el foco no está en otro control (un enlace del menú sigue funcionando como siempre)
    if (e.key === 'Enter' && (d.activeElement === d.body || d.activeElement === boton || d.activeElement?.id === 'contenido')) {
      e.preventDefault();
      energizar(true);
    }
  };

  boton.addEventListener('pointerdown', () => { manteniendo = true; });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(t => boton.addEventListener(t, () => { manteniendo = false; }));
  boton.addEventListener('contextmenu', e => e.preventDefault());   // mantener pulsado en el móvil no abre el menú
  boton.addEventListener('click', () => energizar(true));            // clic corto, Enter y Espacio sobre el botón
  saltar.addEventListener('click', e => { e.preventDefault(); energizar(false); });
  d.addEventListener('keydown', teclas, true);

  portada.setAttribute('data-pt-mando', '');
  raiz.hidden = false;
  pintar();
  requestAnimationFrame(() => raiz.classList.add('visible'));
  rafId = requestAnimationFrame(paso);
}

// La luz: un círculo que crece desde el centro del sol (el del dibujo que se ve: vertical en el ordenador, horizontal en
// el móvil). Se anima con WAAPI sobre el pseudoelemento, no con propiedades en <html> (recalcularían toda la página).
function luz(portada, final, duracion) {
  const r = [...portada.querySelectorAll('.pt-sol')].map(s => s.getBoundingClientRect()).find(b => b.width > 0);
  const x = r ? r.left + r.width / 2 : innerWidth / 2, y = r ? r.top + r.height / 2 : innerHeight / 3;
  // [w4] Si la portada ya no se ve (la persona bajó por la página antes de que se llenara el anillo), la luz no se vería:
  // se enciende como en los navegadores sin transiciones de vista, sin capa encima de la página (ver «pulsar», abajo)
  const caja = portada.getBoundingClientRect();
  if (!d.startViewTransition || caja.bottom <= 0 || caja.top >= innerHeight) { final(); trazar(portada, x); return; }
  const radio = Math.hypot(Math.max(Math.abs(x), Math.abs(innerWidth - x)), Math.max(Math.abs(y), Math.abs(innerHeight - y)));
  // Con tipos de transición (Chrome 125+) no hace falta tocar <html>: un atributo en la raíz recalcularía toda la página
  const conTipos = window.ViewTransition && 'types' in ViewTransition.prototype;
  if (!conTipos) html.dataset.ptInunda = '';
  const despertar = dormir();
  let vt;
  try {
    vt = conTipos ? d.startViewTransition({ update: final, types: ['inunda'] }) : d.startViewTransition(final);
  } catch (_) {
    despertar(); if (!conTipos) delete html.dataset.ptInunda;
    final(); trazar(portada, x);
    return;
  }
  // [w4] Mientras dura la luz (≈ 0,5 s), Chrome manda todos los clics y toques a <html>: ::view-transition{pointer-events:
  // none} no lo cambia (probado en Chrome 158). Si la persona pulsa en ese momento, la luz se salta (debajo la página ya
  // está clara: un único cambio de luz) y el clic se entrega al elemento que había en ese punto. Así no se pierde.
  // Una tecla también salta la luz: con la transición activa, Enter sobre «Agendar una llamada» cambiaba el #ancla
  // pero la página no bajaba (probado en Chrome 158).
  let activa = true, saltada = false;
  const pulsar = () => { if (activa && !saltada) { saltada = true; vt.skipTransition(); } };
  const entregar = e => {
    // Un clic sin puntero (lector de pantalla, Enter que no pasó por keydown, un programa) llega directo al elemento
    if (!saltada && e.target !== html) { pulsar(); return; }
    if (!saltada || e.target !== html) return;
    const destino = d.elementFromPoint(e.clientX, e.clientY);
    if (!destino || destino === html || destino === d.body) return;
    e.stopImmediatePropagation();
    e.preventDefault();
    const campo = destino.closest('textarea,select,input:not([type=checkbox],[type=radio],[type=button],[type=submit],[type=reset],[type=image])');
    if (campo) campo.focus(); else destino.click();
  };
  addEventListener('pointerdown', pulsar, true);
  addEventListener('keydown', pulsar, true);
  addEventListener('click', entregar, true);
  vt.ready.then(() => {
    html.animate({ clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${radio}px at ${x}px ${y}px)`] },
      { duration: duracion, easing: curva, pseudoElement: '::view-transition-new(root)' });
  }).catch(() => {}).finally(() => trazar(portada, x));
  vt.finished.finally(() => {
    activa = false;
    despertar(); if (!conTipos) delete html.dataset.ptInunda;
    removeEventListener('pointerdown', pulsar, true);
    removeEventListener('keydown', pulsar, true);
    setTimeout(() => removeEventListener('click', entregar, true), 1500);   // el clic llega al soltar, ya sin la luz
  });
}

// Mientras dura la luz, lo que queda entero por debajo de la pantalla no se recalcula ni se captura
// (content-visibility: hidden con su alto medido, así nada se mueve): la transición pasa de recalcular ≈ 1200
// elementos a ≈ 150 y desaparecen sus tareas largas (medido en el móvil con la CPU ×4).
function dormir() {
  const lista = [...d.querySelectorAll('main > .acto:not([data-acto="0"]):not([data-acto="1"]), body > footer')]
    .map(e => [e, e.getBoundingClientRect()]).filter(([, b]) => b.top >= innerHeight && b.height > 0);
  lista.forEach(([e, b]) => { e.style.containIntrinsicBlockSize = `${Math.ceil(b.height)}px`; e.style.contentVisibility = 'hidden'; });
  return () => lista.forEach(([e]) => { e.style.contentVisibility = ''; e.style.containIntrinsicBlockSize = ''; });
}

// La corriente se traza una vez del sol a las cargas con barridos de clip-path (sin DrawSVG: la portada no pide GSAP);
// los chips se rellenan por orden de tensión (60 ms de escalón) y la barra de sol se dibuja bajo la última palabra. Al
// terminar se quita data-pt-transicion y portada.js pone a circular la corriente (.pt-vivo).
function trazar(portada, solX) {
  const ani = [];
  const anima = (el, k, op) => { if (el) ani.push(el.animate(k, { easing: 'cubic-bezier(.45,0,.2,1)', fill: 'backwards', ...op })); };
  const fin = 'inset(-20px -20px -20px -20px)';
  const desdeArriba = 'inset(-20px -20px calc(100% + 20px) -20px)';
  if (matchMedia('(min-width: 48rem)').matches) {
    portada.querySelectorAll('.pt-unifilar :is(.pt-tension,.pt-brillo)').forEach(g => anima(g, { clipPath: [desdeArriba, fin] }, { duration: 450 }));
    const barra = portada.querySelector('.pt-barra-luz');
    if (barra) {
      const b = barra.getBoundingClientRect(), jx = Math.min(b.width, Math.max(0, solX - b.left));
      anima(barra, { clipPath: [`inset(-16px ${b.width - jx}px -16px ${jx}px)`, 'inset(-16px 0px -16px 0px)'] }, { duration: 450, delay: 300 });
    }
    portada.querySelectorAll('.pt-salidas-svg :is(.pt-tension,.pt-brillo)').forEach(g => anima(g, { clipPath: [desdeArriba, fin] }, { duration: 320, delay: 600 }));
    anima(portada.querySelector('.pt-alimentador'), { clipPath: ['inset(0 0 100% 0)', 'inset(0 0 0 0)'] }, { duration: 450, delay: 550 });
  } else {
    portada.querySelectorAll('.pt-unifilar-m :is(.pt-tension,.pt-brillo)').forEach(g =>
      anima(g, { clipPath: ['inset(-20px calc(100% + 20px) -20px -20px)', fin] }, { duration: 700 }));
  }
  portada.querySelectorAll('.chip-tension').forEach((c, i) =>
    anima(c, { transform: ['scaleX(0)', 'none'] }, { duration: 260, delay: 350 + i * 60, pseudoElement: '::before' }));
  anima(portada.querySelector('.pt-acento'), { transform: ['scaleX(0)', 'none'] }, { duration: 420, delay: 300, pseudoElement: '::after' });
  const listo = () => portada.removeAttribute('data-pt-transicion');
  Promise.all(ani.map(a => a.finished)).then(listo, listo);
  setTimeout(listo, 2500);   // por si alguna animación no llega a terminar (pestaña oculta)
}
