// piezas/matriz.js · DUEÑO: rama s4. Matriz normativa filtrable de /normativa/ (brief A10, receta R10b: búsqueda con
// facetas). La tabla ya está entera en el HTML; aquí solo se esconden filas (atributo hidden) según:
//   - «La cita» (servicios y estudios): una fila pasa si la cita CUALQUIERA de los marcados (O);
//   - «Área»: una fila pasa si es de CUALQUIERA de las áreas marcadas (O);
//   - el buscador: todas las palabras escritas (sin tildes ni mayúsculas) deben estar en la fila (Y).
// Entre grupos, Y. Los chips son <button aria-pressed data-alterna> (app.js bloque 16 cambia aria-pressed y lanza
// «alterna»). El contador (aria-live="polite") dice cuántas quedan; al escribir se anuncia tras una pausa corta.
// Los filtros viajan en la dirección (?ver=C1,estudio:cortocircuito&area=electricidad&q=…) para poder compartirla.
// [F3] H14: «Quitar filtros» enfoca el buscador ANTES de cambiar las filas; así el navegador no tiene que maquetar la
// tabla entera solo para mover el foco. H15 (buscador a 1350 px) se deja igual: ver ARREGLOS_F3.md.
export function iniciar(el) {
  const T = JSON.parse(el.dataset.textos || '{}');
  const total = +el.dataset.total;
  const filas = [...el.querySelectorAll('tbody tr')];
  const chips = [...el.querySelectorAll('[data-filtro]')];
  const q = el.querySelector('#mn-q');
  const contador = el.querySelector('#mn-contador');
  const vacio = el.querySelector('.mn-vacio');
  const limpiar = el.querySelector('[data-limpiar]');
  if (!filas.length || !q || !contador) return;
  const normal = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ');
  const indice = filas.map((tr) => ({ tr, texto: normal(tr.textContent), ver: tr.dataset.ver.split(' ').filter(Boolean), area: tr.dataset.area }));

  // Estado inicial desde la dirección (si viene de la portada: /normativa/?ver=C1)
  const url = new URL(location.href);
  const desdeUrl = { ver: (url.searchParams.get('ver') || '').split(',').filter(Boolean), area: (url.searchParams.get('area') || '').split(',').filter(Boolean) };
  for (const c of chips) if (desdeUrl[c.dataset.filtro]?.includes(c.dataset.valor)) c.setAttribute('aria-pressed', 'true');
  if (url.searchParams.get('q')) q.value = url.searchParams.get('q');

  let espera = 0, ultimo = contador.textContent;
  const decir = (texto, pronto) => {
    clearTimeout(espera);
    if (texto === ultimo) return;
    const poner = () => { contador.textContent = texto; ultimo = texto; };
    if (pronto) poner(); else espera = setTimeout(poner, 450);
  };

  const aplicar = (pronto = true) => {
    const marcados = (g) => chips.filter((c) => c.dataset.filtro === g && c.getAttribute('aria-pressed') === 'true').map((c) => c.dataset.valor);
    const ver = marcados('ver'), area = marcados('area');
    const palabras = normal(q.value.trim()).split(' ').filter(Boolean);
    let n = 0;
    for (const f of indice) {
      const pasa = (!ver.length || f.ver.some((v) => ver.includes(v))) && (!area.length || area.includes(f.area))
        && palabras.every((p) => f.texto.includes(p));
      f.tr.hidden = !pasa;
      if (pasa) n++;
    }
    const filtrado = ver.length || area.length || palabras.length;
    decir(!filtrado ? T.contador_todas.replace('{total}', total)
      : (n === 1 ? T.contador_1 : T.contador).replace('{n}', n).replace('{total}', total), pronto);
    if (vacio) {
      vacio.hidden = n > 0;
      vacio.textContent = ver.length === 1 && ver[0].endsWith('protecciones') ? vacio.dataset.prot : vacio.dataset.normal;
    }
    if (limpiar) limpiar.hidden = !filtrado;
    // La dirección refleja los filtros (sin crear entradas nuevas en el historial)
    const u = new URL(location.href);
    for (const [k, v] of [['ver', ver.join(',')], ['area', area.join(',')], ['q', q.value.trim()]]) v ? u.searchParams.set(k, v) : u.searchParams.delete(k);
    if (u.href !== location.href) history.replaceState(history.state, '', u);
  };

  el.addEventListener('alterna', (e) => { if (e.target.closest('[data-filtro]')) aplicar(true); });
  q.addEventListener('input', () => aplicar(false));
  q.addEventListener('search', () => aplicar(true));   // la «x» del campo de búsqueda
  limpiar?.addEventListener('click', () => {
    chips.forEach((c) => c.setAttribute('aria-pressed', 'false'));
    q.value = '';
    q.focus();   // el botón desaparece: el foco va al buscador (y se desplaza si hace falta), antes de cambiar las filas
    aplicar(true);
  });
  aplicar(true);
}
