// piezas/portada.js · F1 · Portada «La red se enciende desde el sol de LAEQ» (HTML: secciones/portada.py; CSS: portada.css).
//  - A3 Osciloscopio trifásico en <canvas>: una franja a todo el ancho detrás de la barra de 220 kV (amplitud ≤ 18 px,
//    opacidad .35) y el divisor de la banda de paso al manifiesto. L1, L2 y L3 desfasadas 120°, con los colores de
//    fase del tema (en colores forzados, el del texto del sistema) y, además, con su patrón de trazo (continuo,
//    rayas, puntos). A oscuras casi planas; al energizar
//    crecen. DPR máx. 2. Se para fuera de pantalla, con la pestaña oculta y con la pausa. Con «reducir movimiento», un
//    fotograma quieto.
//  - A2 Corriente: cuando la entrada termina de trazarla (entrada.js quita data-pt-transicion), o si la portada ya
//    estaba energizada, pone .pt-vivo: el flujo lento del CSS. Fuera de la pantalla se para (.pt-fuera); la pausa lo
//    para por CSS (:has del botón), aunque esta pieza aún no se haya cargado.
//  - Niveles de tensión: al pasar el ratón por un chip se resalta su tramo del dibujo. En el móvil la fila se desplaza
//    dentro de su caja; si desborda, la caja es una región enfocable con nombre (teclado, WCAG 2.1.1).
//  - A13 Rótulo de cursor y botón magnético: solo con puntero fino y movimiento normal; el cursor nativo no se oculta.
//    El rótulo repite el nombre visible del símbolo, se coloca donde no tapa ningún texto (si no hay sitio, no sale) y
//    Escape lo cierra hasta salir del símbolo (WCAG 1.4.13).
const d = document;
const fino = matchMedia('(hover: hover) and (pointer: fine)');

export function iniciar(el, herramientas) {
  const reducido = herramientas.reducido;
  const osc = osciloscopio(el, reducido);
  el.querySelector('.pt-pausa')?.addEventListener('alterna', e => osc.pausar(e.detail));
  cajaChips(el);
  if (reducido) return;

  new IntersectionObserver(([e]) => el.classList.toggle('pt-fuera', !e.isIntersecting)).observe(el);
  const estado = () => {
    if (el.dataset.energia !== 'on') return;
    osc.energia();
    if (!el.hasAttribute('data-pt-transicion')) el.classList.add('pt-vivo');
  };
  estado();
  new MutationObserver(estado).observe(el, { attributes: true, attributeFilter: ['data-energia', 'data-pt-transicion'] });

  if (fino.matches) { resaltarTramos(el); rotuloCursor(el); magnetico(el); }
}

// A3: dos lienzos, un solo bucle. Tres senoides (fases 0, −120° y +120°) con los colores de fase del tema actual (se
// releen al energizar) y con su patrón (L2 a rayas, L3 a puntos), para no depender solo del color.
function osciloscopio(el, reducido) {
  const lienzos = [...el.querySelectorAll('canvas.pt-osc')].map(c => ({ c, ctx: c.getContext('2d'), w: 0, h: 0, fondo: c.classList.contains('pt-osc-fondo') }));
  const desfases = [0, -2 * Math.PI / 3, 2 * Math.PI / 3];
  const patrones = [[], [7, 5], [2, 4]];
  let colores = [], t = 0, raf = 0, visible = false, pausado = false, oculta = d.hidden;
  let amp = 0.06, ampObjetivo = 0.06;
  if (el.dataset.energia === 'on' || reducido) amp = ampObjetivo = 1;

  // En colores forzados las tres fases van en el color del texto del sistema (el patrón las sigue distinguiendo)
  const forzados = matchMedia('(forced-colors: active)');
  const leerColores = () => {
    const cs = getComputedStyle(el);
    colores = forzados.matches ? [cs.color, cs.color, cs.color]
      : ['--phase-1', '--phase-2', '--phase-3'].map(v => cs.getPropertyValue(v).trim() || 'currentColor');
  };
  forzados.addEventListener('change', () => { leerColores(); pintar(); });
  const medir = () => {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    for (const l of lienzos) {
      const r = l.c.getBoundingClientRect();
      l.w = r.width; l.h = r.height;
      if (!l.w || !l.h) continue;   // la franja de fondo no se ve en el móvil
      l.c.width = Math.round(r.width * dpr); l.c.height = Math.round(r.height * dpr);
      l.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    pintar();
  };
  const pintar = () => {
    for (const l of lienzos) {
      const { ctx, w, h } = l;
      if (!w || !h) continue;
      ctx.clearRect(0, 0, w, h);
      const ciclos = l.fondo ? Math.max(2, w / 340) : Math.max(2, w / 260);
      const a = (l.fondo ? Math.min(18, h / 2 - 3) : 0.38 * h) * amp;
      const medio = h / 2, paso = l.fondo ? 4 : 2;
      ctx.lineWidth = l.fondo ? 1.5 : 1.75;
      ctx.lineCap = 'round';
      desfases.forEach((ph, i) => {
        ctx.strokeStyle = colores[i];
        ctx.setLineDash(patrones[i]);
        ctx.beginPath();
        for (let x = 0; x <= w + paso; x += paso) {
          const y = medio - Math.sin((x / w) * ciclos * 2 * Math.PI - t + ph) * a;
          x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        }
        ctx.stroke();
      });
      ctx.setLineDash([]);
    }
  };
  // Lento (unas 0,2 vueltas por segundo, nada que destelle) y a ≈ 30 fotogramas por segundo: a ese ritmo no se nota
  // la diferencia con 60 y el hilo principal trabaja la mitad mientras la portada está a la vista
  let previo = 0;
  const bucle = ahora => {
    raf = requestAnimationFrame(bucle);
    if (previo && ahora - previo < 30) return;
    const k = previo ? Math.min(ahora - previo, 100) / 16.7 : 1;
    previo = ahora;
    t += 0.022 * k;
    amp += (ampObjetivo - amp) * Math.min(1, 0.06 * k);
    pintar();
  };
  const sincronizar = () => {
    cancelAnimationFrame(raf);
    raf = 0; previo = 0;
    if (visible && !pausado && !reducido && !oculta) raf = requestAnimationFrame(bucle);
  };

  leerColores();
  new ResizeObserver(medir).observe(el);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; sincronizar(); }).observe(el);
  d.addEventListener('visibilitychange', () => { oculta = d.hidden; sincronizar(); });

  return {
    // El tema cambia al energizar: colores nuevos (se leen tras pintar el estado nuevo) y las fases crecen
    energia() {
      if (ampObjetivo === 1 && colores.length && amp > 0.99) return;
      ampObjetivo = 1;
      requestAnimationFrame(() => { leerColores(); pintar(); });
      sincronizar();
    },
    pausar(si) { pausado = si; sincronizar(); },
  };
}

// Móvil: la fila de chips se desplaza en su caja; si desborda, la caja se puede enfocar y tiene nombre
function cajaChips(el) {
  const caja = el.querySelector('.pt-chips-caja');
  if (!caja) return;
  new ResizeObserver(() => {
    if (caja.scrollWidth > caja.clientWidth + 1) {
      caja.tabIndex = 0;
      caja.setAttribute('role', 'region');
      caja.setAttribute('aria-labelledby', 'pt-kv');
    } else {
      caja.removeAttribute('tabindex');
      caja.removeAttribute('role');
      caja.removeAttribute('aria-labelledby');
    }
  }).observe(caja);
}

// Al pasar por un chip, su tramo del dibujo se resalta (220, 60 y 22,9 kV; 500 y 138 kV no están en el dibujo)
function resaltarTramos(el) {
  el.querySelectorAll('.chip-tension').forEach(c => {
    c.addEventListener('pointerenter', () => { el.dataset.ptKv = c.dataset.kv; });
    c.addEventListener('pointerleave', () => { delete el.dataset.ptKv; });
  });
}

// A13: rótulo que acompaña al cursor sobre lo que lleva data-cursor. Prueba seis sitios alrededor del puntero y usa el
// primero que no pisa ninguna línea de texto ni ningún control de la portada ni se sale de la pantalla; si ninguno
// vale, no sale. Se miden las líneas de texto reales (no las cajas de bloque, que ocupan toda la columna), una vez por
// desplazamiento o cambio de tamaño.
function rotuloCursor(el) {
  const rotulo = d.createElement('div');
  rotulo.className = 'pt-cursor';
  rotulo.setAttribute('aria-hidden', 'true');
  d.body.append(rotulo);
  const zonas = [...el.querySelectorAll('.pt-etq,.pt-em,.pt-rotulo,.pt-titular,.pt-bajada,.pt-prueba,.pt-tensiones,.pt-fases,.entrada')];
  const controles = '.btn,.chip,.pausa,.entrada-boton,.entrada-saltar';
  let activo = null, descartado = null, x = 0, y = 0, raf = 0, ocupado = null;
  const medir = () => {
    const rects = [], rango = d.createRange();
    for (const z of zonas) {
      if (z.offsetParent === null) continue;   // oculto (rótulos del móvil, mando ya cerrado)
      const recorrido = d.createTreeWalker(z, NodeFilter.SHOW_TEXT);
      for (let n; (n = recorrido.nextNode());) {
        if (!n.data.trim()) continue;
        rango.selectNodeContents(n);
        for (const r of rango.getClientRects()) if (r.width) rects.push(r);
      }
    }
    el.querySelectorAll(controles).forEach(c => { if (c.offsetParent !== null) rects.push(c.getBoundingClientRect()); });
    return rects;
  };
  const ocultar = () => { rotulo.classList.remove('visible'); };
  const choca = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
  const colocar = () => {
    raf = 0;
    if (!activo || activo === descartado) { ocultar(); return; }
    const w = rotulo.offsetWidth, h = rotulo.offsetHeight;
    ocupado ||= medir();
    const sitios = [[16, 18], [-w - 12, 18], [16, -h - 12], [-w - 12, -h - 12], [-w - 16, -h / 2], [18, -h / 2]];
    for (const [dx, dy] of sitios) {
      const r = { left: x + dx - 4, top: y + dy - 4, right: x + dx + w + 4, bottom: y + dy + h + 4 };
      if (r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight) continue;
      if (ocupado.some(t => choca(r, t))) continue;
      rotulo.style.transform = `translate(${Math.round(x + dx)}px, ${Math.round(y + dy)}px)`;
      rotulo.classList.add('visible');
      return;
    }
    ocultar();
  };
  const salir = () => {
    activo?.classList.remove('pt-activo');
    activo = descartado = null;
    ocultar();
  };
  el.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    const objetivo = e.target.closest('[data-cursor]');
    if (objetivo !== activo) {
      activo?.classList.remove('pt-activo');
      // Lo cerrado con Escape sigue cerrado aunque el puntero cruce un hueco del dibujo; vuelve en otro símbolo
      if (descartado && objetivo && objetivo !== descartado) descartado = null;
      activo = objetivo;
      if (objetivo) { objetivo.classList.add('pt-activo'); rotulo.textContent = objetivo.dataset.cursor; }
    }
    x = e.clientX; y = e.clientY;
    if (!raf) raf = requestAnimationFrame(colocar);
  });
  el.addEventListener('pointerleave', salir);
  addEventListener('scroll', () => { ocupado = null; ocultar(); }, { passive: true });
  addEventListener('resize', () => { ocupado = null; });
  // Escape lo cierra sin mover el puntero (WCAG 1.4.13) y no vuelve sobre ese símbolo aunque antes no cupiera
  d.addEventListener('keydown', e => { if (e.key === 'Escape' && activo) { descartado = activo; ocultar(); } });
}

// A13: el botón principal se acerca un poco al cursor (6 px como mucho) y vuelve al salir. El foco no se mueve.
function magnetico(el) {
  el.querySelectorAll('[data-magnetico]').forEach(b => {
    b.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return;
      const r = b.getBoundingClientRect();
      const dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
      const dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
      b.style.transform = `translate(${(dx * 6).toFixed(1)}px, ${(dy * 4).toFixed(1)}px)`;
    });
    b.addEventListener('pointerleave', () => { b.style.transform = ''; });
  });
}
