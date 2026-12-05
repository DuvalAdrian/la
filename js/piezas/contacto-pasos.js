// piezas/contacto-pasos.js · Formulario de consulta por pasos (rama s5; brief A14, WCAG 3.3.7 y receta R13).
// El HTML (paginas/_formulario_pasos.py) es un único <form> con 4 bloques .paso que sin JavaScript se ven seguidos.
// Aquí: un paso cada vez, «Continuar» valida el paso antes de seguir, «Atrás» no borra nada y el paso 4 enseña un
// resumen de todo lo escrito con un botón «Editar» por paso (nada se pide dos veces). El envío, la validación final,
// el antispam (t0) y las franjas de llamada siguen en app.js (bloques 9 y 10): esta pieza no los toca.
// Foco: al cambiar de paso va al título del paso (tabindex=-1), que la cabecera fija nunca tapa (scroll-padding-top).
// UTM y dominio de origen: los guarda app.js (bloque 18 [s5]; era el 17 antes de la integración W3) en sessionStorage; aquí se copian a los campos ocultos.
// [F3] Un paso solo se marca «hecho» si sus campos obligatorios están bien (H2), con un texto oculto «(hecho)» para el
// lector de pantalla (H12). Al arrancar se abre el primer paso incompleto: «Solicitar Consulta» enfoca el nombre (paso 3)
// antes de que cargue esta pieza, y abrir ese paso dejaba el mensaje obligatorio vacío y los pasos 1 y 2 como hechos.

// Misma regla de correo que app.js, servidor_local.py y enviar.php
const CORREO = /^[^\s@"\\<>(),;:\[\]\x00-\x1f\x7f]{1,64}@(?:[^\s@"\\<>(),;:\[\]\x00-\x1f\x7f.]+\.)+[^\s@"\\<>(),;:\[\]\x00-\x1f\x7f.]{2,}$/u;

function origen(f) {
  let o = {};
  try { o = JSON.parse(sessionStorage.getItem('laeq:origen') || '{}'); } catch (_) {}
  const q = new URLSearchParams(location.search); // por si app.js aún no lo guardó
  for (const k of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content']) {
    const campo = f.querySelector(`input[type=hidden][name="${k}"]`);
    if (campo) campo.value = (q.get(k) || o[k] || '').slice(0, 120);
  }
  const ref = f.querySelector('input[type=hidden][name="referrer"]');
  if (ref) ref.value = o.referrer || '';
}

function valido(c, f) {
  const v = c.value.trim();
  if (c.type === 'checkbox') return c.checked;
  if (c.type === 'radio') return !!f.querySelector(`input[name="${c.name}"]:checked`);
  if (c.type === 'email') return [...v].length <= 254 && CORREO.test(v);
  if (c.dataset.min) return [...v].length >= +c.dataset.min;
  return v !== '';
}

function marcar(c, ok) {
  const caja = document.getElementById(c.id + '-error');
  c.setAttribute('aria-invalid', String(!ok));
  if (caja) caja.textContent = ok ? '' : c.dataset.error;
}

// Texto que se ve de una respuesta, para el resumen (siempre como texto, nunca como HTML)
const limpio = s => s.replace(/\s+/g, ' ').trim();
function respuesta(paso, vacio) {
  const filas = [];
  if (paso.querySelector('input[name=tipo]')) {
    const m = paso.querySelector('input[name=tipo]:checked');
    filas.push([paso.dataset.etq, m ? limpio(m.closest('label').textContent) : vacio, !m]);
  }
  paso.querySelectorAll('.campo').forEach(caja => {
    const etq = caja.querySelector(':scope > label, :scope > legend');
    if (!etq) return;
    const titulo = limpio(etq.textContent).replace(/\s*\*$/, '');
    const radio = caja.querySelector('input[type=radio]:checked'), sel = caja.querySelector('select');
    const texto = caja.querySelector('textarea, input:not([type=radio]):not([type=checkbox]):not([type=hidden])');
    let valor = '';
    if (caja.querySelector('input[type=radio]') || caja.querySelector('[data-horarios]')) valor = radio ? limpio(radio.closest('label').textContent) : '';
    else if (sel) valor = sel.value ? limpio(sel.selectedOptions[0].textContent) : '';
    else if (texto) valor = texto.value.trim();
    else return;
    filas.push([titulo, valor || vacio, !valor]);
  });
  return filas;
}

export function iniciar(f) {
  if (f.dataset.pasosListo) return;
  f.dataset.pasosListo = '1';
  origen(f);
  const pasos = [...f.querySelectorAll('.paso[data-paso]')];
  if (pasos.length !== 4) return;
  const indice = [...f.querySelectorAll('[data-a-paso]')];
  const txtHecho = (f.querySelector('.pasos-indice') || {}).dataset?.hecho || '';
  const marcas = indice.map(a => a.appendChild(Object.assign(document.createElement('span'), { className: 'sr' })));
  const resumen = f.querySelector('[data-resumen-pasos]');
  const estado = f.querySelector('.estado');
  let actual = 1, alcanzado = 1, alResumen = false;

  const pasoDe = el => +(el.closest('.paso[data-paso]') || pasos[0]).dataset.paso;
  const obligatorios = n => [...pasos[n - 1].querySelectorAll('[data-error]')];
  const completo = n => obligatorios(n).every(c => valido(c, f));

  function pintarResumen() {
    const frag = document.createDocumentFragment();
    const h = Object.assign(document.createElement('h5'), { className: 'resumen-titulo', textContent: resumen.dataset.titulo });
    frag.append(h);
    for (const paso of pasos.slice(0, 3)) {
      const n = +paso.dataset.paso;
      const bloque = Object.assign(document.createElement('section'), { className: 'resumen-paso' });
      const nombre = paso.querySelector('.paso-titulo').lastChild.textContent.trim();
      const tit = Object.assign(document.createElement('h6'), { id: `resumen-${n}`, textContent: `${n}. ${nombre}` });
      const dl = document.createElement('dl');
      for (const [dt, dd, sin] of respuesta(paso, resumen.dataset.vacio)) {
        const fila = document.createElement('div');
        const a = Object.assign(document.createElement('dt'), { textContent: dt });
        const b = Object.assign(document.createElement('dd'), { textContent: dd });
        if (sin) b.className = 'sin';
        fila.append(a, b);
        dl.append(fila);
      }
      const editar = Object.assign(document.createElement('button'), { type: 'button', className: 'btn compacto secundario', textContent: resumen.dataset.editar });
      editar.dataset.editar = String(n);
      editar.setAttribute('aria-describedby', tit.id); // «Editar» + «1. ¿Qué necesita?»
      bloque.append(tit, dl, editar);
      frag.append(bloque);
    }
    resumen.replaceChildren(frag);
  }

  function mostrar(n, enfocar = true) {
    actual = n;
    alcanzado = Math.max(alcanzado, n);
    pasos.forEach(p => { p.hidden = +p.dataset.paso !== n; });
    indice.forEach((a, i) => {
      const m = +a.dataset.aPaso;
      if (m === n) a.setAttribute('aria-current', 'step'); else a.removeAttribute('aria-current');
      const hecho = (m < alcanzado || m < n) && completo(m);
      a.classList.toggle('hecho', hecho);
      marcas[i].textContent = hecho && txtHecho ? ` ${txtHecho}` : '';
      if (m > alcanzado) a.setAttribute('aria-disabled', 'true'); else a.removeAttribute('aria-disabled');
    });
    f.style.setProperty('--avance', String((n - 1) / 3));
    // «Continuar» dice «Guardar y volver al resumen» si se llegó aquí desde «Editar»
    const seguir = pasos[n - 1].querySelector('[data-ir=seguir]');
    if (seguir) {
      seguir.dataset.textoNormal = seguir.dataset.textoNormal || seguir.textContent;
      seguir.textContent = alResumen ? seguir.dataset.textoResumen : seguir.dataset.textoNormal;
    }
    if (n === 4) pintarResumen();
    if (enfocar) pasos[n - 1].querySelector('.paso-titulo').focus();
  }

  function validarPaso(n) {
    const malos = [];
    pasos[n - 1].querySelectorAll('[data-error]').forEach(c => { const ok = valido(c, f); marcar(c, ok); if (!ok) malos.push(c); });
    if (malos.length) malos[0].focus();
    return !malos.length;
  }

  function seguir() {
    if (!validarPaso(actual)) return;
    if (estado && estado.classList.contains('mal')) { estado.textContent = ''; estado.className = 'estado'; }
    if (alResumen) { alResumen = false; return mostrar(4); }
    mostrar(Math.min(actual + 1, 4));
  }

  f.addEventListener('click', e => {
    const b = e.target.closest('button[data-ir], button[data-editar], a[data-a-paso]');
    if (!b) return;
    if (b.matches('a[data-a-paso]')) {
      e.preventDefault();
      const n = +b.dataset.aPaso;
      if (n === actual) return;
      if (n < actual || n <= alcanzado) { alResumen = false; mostrar(n); }
      return;
    }
    if (b.dataset.editar) { alResumen = true; return mostrar(+b.dataset.editar); }
    if (b.dataset.ir === 'seguir') return seguir();
    if (b.dataset.ir === 'atras') { alResumen = false; mostrar(Math.max(actual - 1, 1)); }
  });

  // Intro en un campo de los pasos 1 a 3 = «Continuar» (antes de que el envío llegue a app.js, que validaría todo)
  document.addEventListener('submit', e => {
    if (e.target !== f || actual === 4) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    seguir();
  }, true);
  // Después de la validación final de app.js: si el primer campo con error está en otro paso, se va allí
  const irAlError = () => {
    const malo = f.querySelector('.paso [aria-invalid="true"]');
    if (!malo) return;
    const n = pasoDe(malo);
    if (n !== actual) { mostrar(n, false); malo.focus(); }
  };
  document.addEventListener('submit', e => { if (e.target === f) irAlError(); });
  // Y si es el servidor quien rechaza campos (respuesta 422, asíncrona): app.js escribe el aviso en .estado
  if (estado) new MutationObserver(() => { if (estado.classList.contains('mal')) irAlError(); }).observe(estado, { attributes: true, childList: true });
  // Desde un servicio o la calculadora (data-prellenar, app.js bloque 6): el tipo ya está elegido, se sigue en el paso 2
  document.addEventListener('click', e => {
    if (!e.target.closest('[data-prellenar]') || !f.querySelector('input[name=tipo]:checked')) return;
    alcanzado = Math.max(alcanzado, 2);
    mostrar(2, false);
    const m = f.querySelector('#c-mensaje');
    if (m) m.focus({ preventScroll: true });
  });

  // Arranque: se abre el primer paso incompleto (H2). Si la persona ya está escribiendo dentro del formulario (un campo
  // de texto con algo escrito, o cualquier campo de un paso que no va después del primero incompleto), se queda en ese
  // paso. Si el foco estaba en un paso posterior (p. ej. el nombre, que enfoca «Solicitar Consulta» de app.js), pasa al
  // primer campo que falta del paso que se abre, sin mover la página.
  const incompleto = [1, 2, 3].find(n => !completo(n)) || 4;
  const enFoco = f.contains(document.activeElement) && document.activeElement.closest('.paso[data-paso]') ? document.activeElement : null;
  const escribiendo = !!enFoco && enFoco.matches('textarea, input:not([type=radio]):not([type=checkbox])') && enFoco.value.trim() !== '';
  const inicio = enFoco && (escribiendo || pasoDe(enFoco) <= incompleto) ? pasoDe(enFoco) : incompleto;
  f.querySelectorAll('.paso-nav').forEach(x => { x.hidden = false; });
  f.classList.add('por-pasos');
  mostrar(inicio, false);
  if (enFoco && pasoDe(enFoco) !== inicio) {
    const falta = obligatorios(inicio).find(c => !valido(c, f)) || pasos[inicio - 1].querySelector('.paso-titulo');
    falta.focus({ preventScroll: true });
  }
}
