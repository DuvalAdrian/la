// piezas/laboratorio-nr.js · DUEÑO: rama s4. Flujo de carga Newton-Raphson (brief A11, receta R10, ya probada).
// Forma polar, jacobiano analítico, unidades p.u. No es una pieza (no exporta iniciar): lo importa piezas/laboratorio.js.
// El mismo algoritmo está en Python en paginas/_s4_comun.py (caso de referencia pintado en el HTML). Prueba de los dos:
// node demo_fuente/pruebas/s4_nr.mjs (compara con la tabla del brief y con Python).
// Barras: { type: 'slack'|'pv'|'pq', V, th, P, Q }  (P, Q = inyección neta = generación − carga)
// Ramas: { from, to, r, x, b }  (b = susceptancia shunt total de la línea)
export function buildYbus(n, branches) {
  const G = Array.from({ length: n }, () => new Float64Array(n));
  const B = Array.from({ length: n }, () => new Float64Array(n));
  for (const { from: i, to: k, r, x, b = 0 } of branches) {
    const d = r * r + x * x, g = r / d, bs = -x / d;
    G[i][i] += g; G[k][k] += g; G[i][k] -= g; G[k][i] -= g;
    B[i][i] += bs + b / 2; B[k][k] += bs + b / 2; B[i][k] -= bs; B[k][i] -= bs;
  }
  return { G, B };
}

export function injections(V, th, G, B) {
  const n = V.length, P = new Float64Array(n), Q = new Float64Array(n);
  for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) {
    const a = th[i] - th[k], c = Math.cos(a), s = Math.sin(a);
    P[i] += V[i] * V[k] * (G[i][k] * c + B[i][k] * s);
    Q[i] += V[i] * V[k] * (G[i][k] * s - B[i][k] * c);
  }
  return { P, Q };
}

function solve(A, b) { // eliminación de Gauss con pivoteo parcial
  const n = b.length, M = A.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    if (!(Math.abs(M[p][c]) >= 1e-14)) throw new Error('Jacobiano singular');
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = c + 1; r < n; r++) {
      const f = M[r][c] / M[c][c];
      for (let j = c; j <= n; j++) M[r][j] -= f * M[c][j];
    }
  }
  const x = new Array(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    let s = M[r][n];
    for (let j = r + 1; j < n; j++) s -= M[r][j] * x[j];
    x[r] = s / M[r][r];
  }
  return x;
}

export function newtonRaphson(buses, branches, { tol = 1e-8, maxIt = 30, onIter } = {}) {
  const n = buses.length, { G, B } = buildYbus(n, branches);
  const V = Float64Array.from(buses, (b) => b.V ?? 1), th = Float64Array.from(buses, (b) => b.th ?? 0);
  const pv = buses.map((b, i) => (b.type !== 'slack' ? i : -1)).filter((i) => i >= 0); // incógnitas θ
  const pq = buses.map((b, i) => (b.type === 'pq' ? i : -1)).filter((i) => i >= 0);    // incógnitas |V|
  const history = [];
  for (let it = 0; it <= maxIt; it++) {
    const { P, Q } = injections(V, th, G, B);
    const mis = [...pv.map((i) => buses[i].P - P[i]), ...pq.map((i) => buses[i].Q - Q[i])];
    const err = Math.max(...mis.map(Math.abs));
    history.push(err);
    onIter?.({ it, err, V: [...V], th: [...th] });
    if (!Number.isFinite(err)) break;   // [s4] se fue a infinito: no converge
    if (err < tol) return { converged: true, iterations: it, V: [...V], th: [...th], P: [...P], Q: [...Q], history };
    const J = [];
    for (const i of pv) { // filas ΔP
      const row = [];
      for (const k of pv) {
        if (i === k) row.push(-Q[i] - B[i][i] * V[i] ** 2);
        else { const a = th[i] - th[k]; row.push(V[i] * V[k] * (G[i][k] * Math.sin(a) - B[i][k] * Math.cos(a))); }
      }
      for (const k of pq) {
        if (i === k) row.push(P[i] / V[i] + G[i][i] * V[i]);
        else { const a = th[i] - th[k]; row.push(V[i] * (G[i][k] * Math.cos(a) + B[i][k] * Math.sin(a))); }
      }
      J.push(row);
    }
    for (const i of pq) { // filas ΔQ
      const row = [];
      for (const k of pv) {
        if (i === k) row.push(P[i] - G[i][i] * V[i] ** 2);
        else { const a = th[i] - th[k]; row.push(-V[i] * V[k] * (G[i][k] * Math.cos(a) + B[i][k] * Math.sin(a))); }
      }
      for (const k of pq) {
        if (i === k) row.push(Q[i] / V[i] - B[i][i] * V[i]);
        else { const a = th[i] - th[k]; row.push(V[i] * (G[i][k] * Math.sin(a) - B[i][k] * Math.cos(a))); }
      }
      J.push(row);
    }
    const dx = solve(J, mis);
    pv.forEach((i, j) => (th[i] += dx[j]));
    pq.forEach((i, j) => (V[i] += dx[pv.length + j]));
  }
  return { converged: false, iterations: history.length - 1, V: [...V], th: [...th], history };
}

// [s4] Potencia que sale de cada extremo de cada rama (p.u.) y pérdidas. Modelo π: serie r + jx, b/2 en cada extremo.
export function branchFlows(V, th, branches) {
  return branches.map(({ from: i, to: k, r, x, b = 0 }) => {
    const d = r * r + x * x, g = r / d, bs = -x / d;           // y = g + j·bs
    const vi = [V[i] * Math.cos(th[i]), V[i] * Math.sin(th[i])], vk = [V[k] * Math.cos(th[k]), V[k] * Math.sin(th[k])];
    const flujo = (a, c) => {                                   // S = Va · conj((Va − Vc)·y + Va·j·b/2)
      const dr = a[0] - c[0], di = a[1] - c[1];
      const ir = dr * g - di * bs - a[1] * b / 2, ii = dr * bs + di * g + a[0] * b / 2;
      return [a[0] * ir + a[1] * ii, a[1] * ir - a[0] * ii];
    };
    const [Pik, Qik] = flujo(vi, vk), [Pki, Qki] = flujo(vk, vi);
    return { from: i, to: k, Pik, Qik, Pki, Qki, loss: Pik + Pki };
  });
}
