// piezas/laboratorio.js · DUEÑO: rama s4. Laboratorio Newton-Raphson en vivo (brief A11) de /laboratorio/ y /en/lab/.
// El HTML (paginas/laboratorio.py) ya trae el caso de referencia resuelto; esta pieza solo hace que el formulario
// calcule: valida (texto de error en cada campo, nunca solo color), resuelve con laboratorio-nr.js, actualiza el
// diagrama (clase de tensión + texto), redibuja el gráfico de convergencia (el mismo dibujo que _s4_comun.py), rellena
// las tablas y escribe el resumen en la región aria-live. Con «reducir movimiento» el gráfico aparece sin animación.
import { newtonRaphson, branchFlows } from './laboratorio-nr.js';

export function iniciar(el, herramientas = {}) {
  const T = JSON.parse(el.dataset.lab || '{}');
  const form = el.querySelector('#lab-form');
  if (!form || !T.fig) return;
  const F = T.fig, ES = T.lang === 'es';
  const resumen = el.querySelector('#lab-resumen');
  const escs = [...el.querySelectorAll('.lab-esc')];
  const entradas = [...form.querySelectorAll('input')];
  const reducido = herramientas.reducido || matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Números como en Python (_s4_comun.num / cient): coma decimal en español y signo menos tipográfico
  const num = (x, dec) => {
    let s = (Math.abs(x) < 0.5 * 10 ** -dec ? 0 : x).toFixed(dec);
    s = s.replace('-', '−');
    return ES ? s.replace('.', ',') : s;
  };
  const cient = (x) => {
    if (!Number.isFinite(x)) return '∞';
    if (!(x > 0)) return '< 1e−16';
    let [m, e] = x.toExponential(1).split('e');
    if (ES) m = m.replace('.', ',');
    return `${m}e${parseInt(e, 10)}`.replace('-', '−');
  };
  const rellenar = (plantilla, datos) => plantilla.replace(/\{(\w+)\}/g, (_, k) => datos[k]);

  // Errores por campo (mismo patrón que los formularios de la demo: aria-invalid + texto con «!»)
  const marcar = (c, ok) => {
    c.setAttribute('aria-invalid', String(!ok));
    const caja = document.getElementById(c.id + '-error');
    if (caja) caja.textContent = ok ? '' : c.dataset.error;
  };
  const nombreCampo = (c) => {
    const grupo = c.closest('fieldset')?.querySelector('legend')?.textContent || '';
    return `${grupo}: ${c.labels?.[0]?.textContent.trim() || c.name}`;
  };

  // Gráfico de convergencia (port de svg_convergencia en paginas/_s4_comun.py)
  const grafico = (hist) => {
    const x0 = 58, x1 = 408, y0 = 34, y1 = 250, smin = -16;
    const fin = hist.filter((e) => Number.isFinite(e) && e > 0);
    const smax = fin.length ? Math.min(6, Math.max(1, Math.ceil(Math.log10(Math.max(...fin))))) : 1;
    const h = hist.filter(Number.isFinite);
    const n = Math.max(4, h.length - 1);
    const X = (i) => x0 + ((x1 - x0) * i) / n;
    const Y = (e) => y0 + ((y1 - y0) * (smax - Math.min(smax, Math.max(smin, e > 0 ? Math.log10(e) : smin)))) / (smax - smin);
    const exp = (d) => `10<tspan dy="-6" class="lab-exp">${String(d).replace('-', '−')}</tspan>`;
    let s = '';
    for (let d = smax; d >= smin; d--) if (d % 2 === 0) s += `<path class="lab-rejilla" d="M${x0} ${Y(10 ** d).toFixed(1)}H${x1}"/>`;
    s += `<path class="lab-eje-linea" d="M${x0} ${y0}V${y1}H${x1}"/>`;
    for (let d = smax; d >= smin; d--) if (d % 4 === 0) s += `<text class="lab-eje" x="${x0 - 8}" y="${(Y(10 ** d) + 4).toFixed(1)}" text-anchor="end">${exp(d)}</text>`;
    const paso = n <= 10 ? 1 : 5;
    for (let i = 0; i <= n; i += paso) s += `<text class="lab-eje" x="${X(i).toFixed(1)}" y="${y1 + 20}" text-anchor="middle">${i}</text>`;
    s += `<text class="lab-eje lab-eje-tit" x="${x0 - 8}" y="14">${F.err}</text>`;
    s += `<text class="lab-eje lab-eje-tit" x="${((x0 + x1) / 2).toFixed(0)}" y="${y1 + 38}" text-anchor="middle">${F.it}</text>`;
    const ty = Y(T.tol);
    let serie = `<path class="lab-tol" d="M${x0} ${ty.toFixed(1)}H${x1}"/><text class="lab-eje lab-tol-txt" x="${x0 + 8}" y="${(ty + 16).toFixed(1)}">${F.tol} ${exp(Math.round(Math.log10(T.tol)))}</text>`;
    const pts = h.map((e, i) => [X(i), Y(e)]);
    if (pts.length) serie += `<path class="lab-curva trazo" d="M${pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}"/>`;
    serie += pts.map(([x, y]) => `<circle class="lab-punto" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4.5"/>`).join('');
    serie += pts.map(([x, y], i) => (pts.length <= 8 || i < 5 || i === pts.length - 1)
      ? (x > x1 - 70 ? `<text class="lab-valor" x="${(x - 10).toFixed(1)}" y="${(y + 4).toFixed(1)}" text-anchor="end">${cient(h[i])}</text>`
        : `<text class="lab-valor" x="${(x + 8).toFixed(1)}" y="${Math.max(y0 + 10, y - 8).toFixed(1)}">${cient(h[i])}</text>`) : '').join('');
    const titulo = (ES ? 'Convergencia del desajuste por iteración: ' : 'Mismatch convergence per iteration: ') + h.map(cient).join(' → ') + ' p.u.';
    return `<svg class="lab-grafico" viewBox="0 0 420 300" role="img" aria-labelledby="lab-conv-t" focusable="false"><title id="lab-conv-t">${titulo}</title>${s}<g class="lab-serie">${serie}</g></svg>`;
  };

  const animar = (svg) => {
    if (reducido || !svg.animate) return;
    const curva = svg.querySelector('.lab-curva');
    if (curva) {
      const largo = curva.getTotalLength();
      curva.animate([{ strokeDasharray: largo, strokeDashoffset: largo }, { strokeDasharray: largo, strokeDashoffset: 0 }],
        { duration: 900, easing: 'cubic-bezier(.16,1,.3,1)' });
    }
    // Los puntos y sus valores aparecen uno tras otro (una vez, sin parpadeo: solo opacidad de 0 a 1)
    svg.querySelectorAll('.lab-punto, .lab-valor').forEach((p) => {
      const i = [...p.parentNode.children].filter((c) => c.tagName === p.tagName).indexOf(p);
      p.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, delay: 120 + i * 160, fill: 'backwards' });
    });
  };

  const fila = (celdas) => `<tr>${celdas.map((c, j) => (j ? `<td class="num">${c}</td>` : `<th scope="row">${c}</th>`)).join('')}</tr>`;
  const cuerpo = (id, html) => { const tb = el.querySelector(`[data-cuerpo="${id}"]`); if (tb) tb.innerHTML = html; };

  const pintar = (res, ramas) => {
    const ok = res.converged;
    const deg = (r) => (r * 180) / Math.PI;
    const flujos = ok ? branchFlows(res.V, res.th, ramas) : [];
    // Diagrama: clase y texto de cada barra; flujo de cada línea con su sentido
    el.querySelectorAll('.lab-barra').forEach((g) => {
      const n = +g.dataset.barra, v = res.V[n];
      g.classList.remove('v-baja', 'v-banda', 'v-alta', 'v-nada');
      const cls = !ok ? 'v-nada' : v < T.banda[0] ? 'v-baja' : v > T.banda[1] ? 'v-alta' : 'v-banda';
      g.classList.add(cls);
      g.querySelector('.lab-v').textContent = ok ? `${num(v, 3)} ∠ ${num(deg(res.th[n]), 2)}°` : '—';
      g.querySelector('.lab-estado').textContent = ok ? F[{ 'v-baja': 'baja', 'v-banda': 'banda', 'v-alta': 'alta' }[cls]] : '';
    });
    el.querySelectorAll('.lab-flujo').forEach((t, j) => {
      const f = flujos[j], r = ramas[j];
      if (!f) { t.textContent = `${r.from + 1}–${r.to + 1} —`; return; }
      const p = f.Pik * T.base;
      t.textContent = `${p >= 0 ? `${r.from + 1}→${r.to + 1}` : `${r.to + 1}→${r.from + 1}`} ${num(Math.abs(p), 1)} MW`;
    });
    const titulo = el.querySelector('.lab-diagrama title');
    if (titulo) {
      titulo.textContent = (ES ? 'Diagrama unifilar de la red de tres barras, coloreado por tensión. ' : 'Single-line diagram of the three-bus network, coloured by voltage. ')
        + (ok ? res.V.map((v, n) => `${F.barra} ${n + 1}: ${num(v, 3)} p.u.`).join('; ') + '.' : (ES ? 'Sin solución.' : 'No solution.'));
    }
    // Gráfico
    const fig = el.querySelector('[data-grafico]');
    if (fig) {
      fig.querySelector('svg')?.remove();
      fig.insertAdjacentHTML('afterbegin', grafico(res.history));
      animar(fig.querySelector('svg'));
    }
    // Tablas
    const raya = '—';
    cuerpo('lab-c-barras', [0, 1, 2].map((i) => `<tr><th scope="row">${F.barra} ${i + 1}</th><td>${T.tipos[['slack', 'pv', 'pq'][i]]}</td>`
      + [ok ? num(res.V[i], 4) : raya, ok ? num(deg(res.th[i]), 4) : raya, ok ? num(res.P[i] * T.base, 2) : raya, ok ? num(res.Q[i] * T.base, 2) : raya]
        .map((c) => `<td class="num">${c}</td>`).join('') + '</tr>').join(''));
    cuerpo('lab-c-lineas', ramas.map((r, j) => fila([`${r.from + 1}–${r.to + 1}`, ok ? num(flujos[j].Pik * T.base, 2) : raya,
      ok ? num(flujos[j].Qik * T.base, 2) : raya, ok ? num(flujos[j].loss * T.base, 3) : raya])).join(''));
    cuerpo('lab-c-it', res.history.map((e, i) => `<tr><th scope="row" class="num">${i}</th><td class="num">${cient(e)}</td></tr>`).join(''));
    // Resumen (aria-live)
    if (ok) {
      const nmin = [0, 1, 2].reduce((a, b) => (res.V[b] < res.V[a] ? b : a), 0);
      const perd = flujos.reduce((s, f) => s + f.loss, 0);
      resumen.textContent = rellenar(T.ok, { it: res.iterations, err: cient(res.history.at(-1)), vmin: num(res.V[nmin], 3), bmin: nmin + 1,
        perd: num(perd * T.base, 2), p1: num(res.P[0] * T.base, 2), q1: num(res.Q[0] * T.base, 2) });
    } else {
      resumen.textContent = rellenar(T.no, { it: res.history.length - 1, err: cient(res.history.at(-1)) });
    }
    el.dataset.estado = ok ? 'ok' : 'no';
  };

  const resolver = () => {
    const v = {}, malos = [];
    for (const c of entradas) {
      const x = c.valueAsNumber;
      const ok = Number.isFinite(x) && x >= +c.min && x <= +c.max;
      marcar(c, ok);
      if (ok) v[c.name] = x; else malos.push(c);
    }
    if (malos.length) {
      resumen.textContent = rellenar(T.invalido, { n: malos.length, campos: malos.map(nombreCampo).join('; ') });
      el.dataset.estado = 'error';
      malos[0].focus();
      return;
    }
    const barras = [
      { type: 'slack', V: v.v1, th: 0, P: 0, Q: 0 },
      { type: 'pv', V: v.v2, th: 0, P: v.p2 / T.base, Q: 0 },
      { type: 'pq', V: 1, th: 0, P: -v.p3 / T.base, Q: -v.q3 / T.base },
    ];
    const ramas = [[0, 1, 1], [0, 2, 2], [1, 2, 3]].map(([from, to, n]) => ({ from, to, r: v[`r${n}`], x: v[`x${n}`], b: v[`bsh${n}`] }));
    let res;
    try { res = newtonRaphson(barras, ramas, { tol: T.tol, maxIt: T.maxIt }); } catch (e) {
      resumen.textContent = T.sing;
      el.dataset.estado = 'error';
      return;
    }
    pintar(res, ramas);
  };

  const pulsar = (b) => escs.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  form.addEventListener('submit', (e) => { e.preventDefault(); resolver(); });
  form.addEventListener('reset', () => setTimeout(() => { pulsar(escs[0]); resolver(); }, 0));
  form.addEventListener('input', () => pulsar(null));
  escs.forEach((b) => b.addEventListener('click', () => {
    const datos = JSON.parse(b.dataset.escenario || '{}');
    for (const c of entradas) c.value = c.name in datos ? String(datos[c.name]) : c.defaultValue;
    pulsar(b);
    resolver();
  }));
}
