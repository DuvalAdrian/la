// piezas/mapa-proyectos.js · DUEÑO: rama s3. /proyectos/ y /en/projects/: el mapa SEIN interactivo (brief A9, R5 sin
// MapLibre: SVG propio). Sin JS el mapa se ve entero con su leyenda; esta pieza añade:
//  - filtros por tensión y capas (botones aria-pressed con data-alterna: app.js cambia el estado y lanza «alterna»);
//  - zoom y desplazamiento con botones (WCAG 2.5.7), arrastre con ratón, doble clic y Ctrl + rueda (la rueda sola
//    sigue moviendo la página: gestos cooperativos); en táctil, la página se desplaza normal y se usan los botones;
//  - la lista de trabajos sincronizada con el mapa: elegir uno (tabla, panel o punto del mapa) lo centra, marca el
//    punto, rellena la ficha y lo anuncia en una región de estado. Con «reducir movimiento», saltos sin animación.
// Nada se dibuja en bucle: solo se pinta al cambiar la vista (requestAnimationFrame mientras dura una transición).
// [f2] C29: además, los filtros de la lista (tipo de trabajo y nivel del dato), que funcionan aunque falte el mapa.

// Filtros de la lista: O dentro de un grupo, Y entre grupos. Las filas que no pasan llevan hidden (también las
// tarjetas del móvil). El contador (aria-live="polite") dice cuántas quedan; «Quitar filtros» devuelve el foco al
// primer filtro, porque el botón desaparece. Los chips son <button aria-pressed data-alterna> (app.js bloque 16).
function filtrarLista() {
  const caja = document.querySelector('#lista .proy-filtros');
  const filas = [...document.querySelectorAll('#lista tr[data-fila]')];
  const contador = caja && caja.querySelector('.proy-contador');
  if (!caja || !filas.length || !contador) return;
  let T = {};
  try { T = JSON.parse(caja.dataset.textos || '{}'); } catch { return; }
  const chips = [...caja.querySelectorAll('[data-filtro]')];
  const limpiar = caja.querySelector('[data-limpiar]');
  const vacio = document.querySelector('#lista .proy-vacio');
  const aplicar = () => {
    const marcados = (g) => chips.filter((c) => c.dataset.filtro === g && c.getAttribute('aria-pressed') === 'true').map((c) => c.dataset.valor);
    const tipo = marcados('tipo'), nivel = marcados('nivel');
    let n = 0;
    for (const tr of filas) {
      const pasa = (!tipo.length || tipo.includes(tr.dataset.tipo)) && (!nivel.length || nivel.includes(tr.dataset.nivel));
      tr.hidden = !pasa;
      if (pasa) n++;
    }
    const filtrado = tipo.length + nivel.length > 0;
    const texto = !filtrado ? T.todos : n === 1 ? T.uno : String(T.varios || '').replace('{n}', n);
    if (texto && contador.textContent !== texto) contador.textContent = texto;
    if (vacio) vacio.hidden = n > 0;
    if (limpiar) limpiar.hidden = !filtrado;
  };
  caja.addEventListener('alterna', (e) => { if (e.target.closest('[data-filtro]')) aplicar(); });
  limpiar?.addEventListener('click', () => {
    chips.forEach((c) => c.setAttribute('aria-pressed', 'false'));
    aplicar();
    chips[0]?.focus();
  });
  caja.hidden = false;
}

export function iniciar(el, herramientas) {
  filtrarLista();
  const svg = el.querySelector('svg.sein-svg');
  const vista = el.querySelector('.mapa-vista');
  if (!svg || !vista) return;
  const ES = herramientas.idioma === 'es';
  const reducido = herramientas.reducido;
  const marcas = [...el.querySelectorAll('.mapa-marca')];
  const estado = el.querySelector('.mapa-estado');
  const ficha = el.querySelector('.mapa-ficha');
  const fichaCuerpo = ficha && ficha.querySelector('.mapa-ficha-cuerpo');
  const rotulo = svg.querySelector('.sein-ciudad text');
  const [, , W, H] = svg.getAttribute('viewBox').split(/\s+/).map(Number);
  const ZMAX = 16;

  // Mostrar los controles (sin JS no sirven y quedan ocultos) y cambiar la leyenda fija por los filtros
  for (const s of ['.mapa-filtros', '.mapa-herramientas', '.mapa-ir-lista', '.mapa-marcas']) {
    const n = el.querySelector(s);
    if (n) n.hidden = false;
  }
  const fija = el.querySelector('.mapa-leyenda-fija');
  if (fija) fija.hidden = true;
  document.querySelectorAll('.mapa-ir-fila').forEach(b => { b.hidden = false; });
  svg.classList.add('interactivo');

  let vw = vista.clientWidth || 1, vh = vista.clientHeight || 1;
  let cx = W / 2, cy = H / 2, z = 1, vb = null, anim = 0, activo = null;

  const base = () => { const a = vw / vh; return W / H > a ? [W, W / a] : [H * a, H]; };
  const caja = () => { const [bw, bh] = base(); const w = bw / z, h = bh / z; return [cx - w / 2, cy - h / 2, w, h]; };
  const limitar = () => {
    z = Math.min(ZMAX, Math.max(1, z));
    cx = Math.min(W, Math.max(0, cx));
    cy = Math.min(H, Math.max(0, cy));
  };

  function pintar(c) {
    vb = c;
    svg.setAttribute('viewBox', c.map(n => n.toFixed(1)).join(' '));
    const s = vw / c[2];                                    // px de pantalla por unidad del mapa
    for (const m of marcas) m.style.transform = `translate(${((m.dataset.x - c[0]) * s).toFixed(1)}px,${((m.dataset.y - c[1]) * s).toFixed(1)}px)`;
    if (rotulo) rotulo.style.fontSize = `${(13 / s).toFixed(1)}px`; // «Lima» siempre a 13 px
  }

  function ir(ncx, ncy, nz, animar = true) {
    cx = ncx; cy = ncy; z = nz;
    limitar();
    const destino = caja();
    cancelAnimationFrame(anim);
    if (reducido || !vb || !animar) { pintar(destino); return; }
    const desde = vb.slice(), t0 = performance.now(), dur = 420;
    const paso = t => {
      const k = Math.min(1, (t - t0) / dur), e = 1 - (1 - k) ** 3;
      pintar(desde.map((v, i) => v + (destino[i] - v) * e));
      if (k < 1) anim = requestAnimationFrame(paso);
    };
    anim = requestAnimationFrame(paso);
  }

  const nombres = () => [...el.querySelectorAll('.mapa-filtro[data-grupo][aria-pressed="true"] span:not(.mapa-filtro-km)')].map(s => s.textContent);
  function anunciar(txt) {
    if (!estado) return;
    const n = nombres();
    const zoom = (ES ? 'Zoom ×' : 'Zoom ×') + (Math.round(z * 10) / 10).toLocaleString(ES ? 'es' : 'en');
    const ven = n.length ? (ES ? `Se ven: ${n.join(', ')}.` : `Showing: ${n.join(', ')}.`) : (ES ? 'Ninguna tensión a la vista.' : 'No voltage shown.');
    estado.textContent = `${txt ? txt + ' ' : ''}${zoom}. ${ven}`;
  }

  // Tamaño del marco: se repinta sin animar (la vista conserva su centro y su zoom)
  new ResizeObserver(() => {
    const w = vista.clientWidth, h = vista.clientHeight;
    if (!w || !h || (w === vw && h === vh && vb)) return;
    vw = w; vh = h;
    ir(cx, cy, z, false);
  }).observe(vista);
  ir(cx, cy, z, false);

  // Botones de zoom y desplazamiento
  el.querySelector('.mapa-herramientas')?.addEventListener('click', e => {
    const b = e.target.closest('[data-accion]');
    if (!b) return;
    const [, , w, h] = caja();
    const acc = b.dataset.accion;
    if (acc === 'acercar') ir(cx, cy, z * 2);
    else if (acc === 'alejar') ir(cx, cy, z / 2);
    else if (acc === 'todo') ir(W / 2, H / 2, 1);
    else if (acc === 'izq') ir(cx - w * .3, cy, z);
    else if (acc === 'der') ir(cx + w * .3, cy, z);
    else if (acc === 'arriba') ir(cx, cy - h * .3, z);
    else if (acc === 'abajo') ir(cx, cy + h * .3, z);
    anunciar();
  });

  // Filtros por tensión y capas (app.js ya cambió aria-pressed)
  el.addEventListener('alterna', e => {
    const b = e.target;
    if (b.dataset.grupo) svg.querySelector(`.sein-lineas [data-grupo="${b.dataset.grupo}"]`)?.classList.toggle('apagado', !e.detail);
    else if (b.dataset.capa) svg.classList.toggle(`con-${b.dataset.capa}`, e.detail);
    else return;
    anunciar();
  });

  // Ratón: arrastrar para mover, doble clic y Ctrl + rueda para acercar (en táctil, la página se desplaza normal)
  const punto = (ev) => {
    const r = vista.getBoundingClientRect(), s = vw / vb[2];
    return [vb[0] + (ev.clientX - r.left) / s, vb[1] + (ev.clientY - r.top) / s, ev.clientX - r.left, ev.clientY - r.top];
  };
  let arrastre = null;
  svg.addEventListener('pointerdown', ev => {
    if (ev.pointerType === 'touch' || ev.button !== 0) return;
    cancelAnimationFrame(anim);
    arrastre = { x: ev.clientX, y: ev.clientY, cx, cy, movido: false };
    svg.setPointerCapture(ev.pointerId);
  });
  svg.addEventListener('pointermove', ev => {
    if (!arrastre) return;
    const s = vw / vb[2], dx = ev.clientX - arrastre.x, dy = ev.clientY - arrastre.y;
    if (!arrastre.movido && Math.hypot(dx, dy) < 3) return;
    arrastre.movido = true;
    svg.classList.add('arrastrando');
    cx = arrastre.cx - dx / s; cy = arrastre.cy - dy / s;
    limitar();
    pintar(caja());
  });
  const soltar = () => {
    if (!arrastre) return;
    if (arrastre.movido) anunciar();
    arrastre = null;
    svg.classList.remove('arrastrando');
  };
  svg.addEventListener('pointerup', soltar);
  svg.addEventListener('pointercancel', soltar);
  svg.addEventListener('dblclick', ev => {
    const [ux, uy] = punto(ev);
    ir(ux, uy, z * 2);
    anunciar();
  });
  vista.addEventListener('wheel', ev => {
    if (!ev.ctrlKey && !ev.metaKey) return;                // sin Ctrl, la rueda mueve la página
    ev.preventDefault();
    const [ux, uy, px, py] = punto(ev);
    const nz = Math.min(ZMAX, Math.max(1, z * (ev.deltaY < 0 ? 1.25 : 0.8)));
    const s2 = vw / (base()[0] / nz);
    ir(ux - (px - vw / 2) / s2, uy - (py - vh / 2) / s2, nz, false);
    clearTimeout(vista._t);
    vista._t = setTimeout(() => anunciar(), 400);
  }, { passive: false });

  // La envoltura de la tabla solo es una parada de Tab si de verdad se desplaza (en el móvil la tabla son tarjetas)
  const env = document.querySelector('#lista .tabla-envoltura');
  if (env) {
    const revisar = () => { if (env.scrollWidth > env.clientWidth + 1) env.setAttribute('tabindex', '0'); else env.removeAttribute('tabindex'); };
    new ResizeObserver(revisar).observe(env);
    revisar();
  }

  // Trabajos: tabla, panel y puntos del mapa, sincronizados
  const titulo = slug => document.querySelector(`tr[data-fila="${slug}"] th`)?.textContent.trim() || '';
  function seleccionar(slug, foco) {
    activo = slug;
    document.querySelectorAll('button[data-proyecto]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.proyecto === slug)));
    document.querySelectorAll('tr[data-fila]').forEach(tr => tr.classList.toggle('activa', tr.dataset.fila === slug));
    const m = marcas.find(x => x.dataset.proyecto === slug);
    if (!slug || !m) {
      if (ficha) { ficha.hidden = true; fichaCuerpo.replaceChildren(); }
      anunciar(ES ? 'Sin trabajo seleccionado.' : 'No work selected.');
      return;
    }
    const tpl = document.querySelector(`template[data-ficha="${slug}"]`);
    if (ficha && tpl) { fichaCuerpo.replaceChildren(tpl.content.cloneNode(true)); ficha.hidden = false; }
    ir(+m.dataset.x, +m.dataset.y, 6);
    const lugar = m.querySelector('.mapa-marca-txt')?.textContent.split('·').pop().trim() || '';
    anunciar(ES ? `Mapa centrado en ${lugar}: ${titulo(slug)}.` : `Map centred on ${lugar}: ${titulo(slug)}.`);
    if (foco) m.focus();
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('button[data-proyecto]');
    if (b) {
      const mismo = b.getAttribute('aria-pressed') === 'true';
      // Desde la tabla o el panel, el foco va al punto del mapa (que queda a la vista); desde el punto, se queda
      seleccionar(mismo ? null : b.dataset.proyecto, !mismo && !b.classList.contains('mapa-marca'));
      return;
    }
    if (e.target.closest('.mapa-quitar')) {
      const m = marcas.find(x => x.dataset.proyecto === activo);
      seleccionar(null);
      m?.focus();
    }
  });
}
