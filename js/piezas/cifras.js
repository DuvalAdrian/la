// piezas/cifras.js · DUEÑO s2. Odómetro de cifras (brief A7, receta R7).
// El valor final ya está en el HTML (.odo). Aquí se guarda ese texto para los lectores de pantalla (.sr) y se monta
// encima una capa aria-hidden de rodillos (un rodillo por dígito; separadores fijos), con la misma caja que el número.
// Al entrar en pantalla, cada rodillo gira hasta su dígito (los de la derecha dan una vuelta más). Sin destellos.
// Con «reducir movimiento» no se toca nada: el número queda quieto, como sin JS.
export function iniciar(el, herramientas = {}) {
  if (herramientas.reducido) return;
  const odos = [...el.querySelectorAll('.odo')];
  const d = document;
  const montar = (o) => {
    const final = o.textContent;
    const sr = d.createElement('span');
    sr.className = 'sr';
    sr.textContent = final;
    const capa = d.createElement('span');
    capa.className = 'odo-capa';
    capa.setAttribute('aria-hidden', 'true');
    const tiras = [];
    const digitos = [...final].filter((c) => /\d/.test(c)).length;
    let k = 0;
    for (const c of final) {
      if (/\d/.test(c)) {
        const col = d.createElement('span');
        col.className = 'odo-col';
        const tira = d.createElement('span');
        tira.className = 'odo-tira';
        for (let v = 0; v < 30; v++) {
          const s = d.createElement('span');
          s.textContent = v % 10;
          tira.append(s);
        }
        col.append(tira);
        capa.append(col);
        const vueltas = k >= digitos - 2 ? 2 : 1;   // las dos últimas cifras giran más
        tiras.push([tira, +c + 10 * vueltas, k]);
        k++;
      } else {
        const s = d.createElement('span');
        s.className = /\s/.test(c) ? 'odo-sep odo-mil' : 'odo-sep';
        s.textContent = c;
        capa.append(s);
      }
    }
    o.replaceChildren(sr, capa);
    return tiras;
  };
  // Los rodillos se montan justo antes de que la cifra entre en pantalla (poco trabajo al cargar la pieza)
  const grupos = new Map();
  const girar = (o) => {
    for (const [tira, destino, k] of grupos.get(o) || []) {
      tira.style.transition = `transform ${1100 + k * 160}ms cubic-bezier(.16,1,.3,1)`;
      tira.style.transform = `translateY(-${(destino * 1.2).toFixed(1)}em)`;
    }
  };
  const io = new IntersectionObserver((entradas) => {
    for (const en of entradas) {
      if (!en.isIntersecting) continue;
      io.unobserve(en.target);
      requestAnimationFrame(() => requestAnimationFrame(() => girar(en.target)));
    }
  }, { threshold: 0.6 });
  const previo = new IntersectionObserver((entradas) => {
    for (const en of entradas) {
      if (!en.isIntersecting) continue;
      previo.unobserve(en.target);
      grupos.set(en.target, montar(en.target));
      io.observe(en.target);
    }
  }, { rootMargin: '0px 0px 25% 0px' });
  odos.forEach((o) => previo.observe(o));
}
