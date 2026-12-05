// piezas/transformador.js · DUEÑO: rama s3. Portada, acto 4: transformador 3D explosionado (brief A8, receta R8).
// Empieza SIEMPRE en «modo póster»: el deslizador cambia entre los pósteres montado y explosionado y los puntos
// numerados se colocan sobre la imagen. Si se puede (sin «reducir movimiento», sin Save-Data y con WebGL), carga
// three.js al acercarse (rootMargin 200 px), monta la escena y la cambia por el póster con un fundido cuando ya ha
// pintado. Render bajo demanda (solo al mover el deslizador, girar o redimensionar), nada fuera de pantalla y
// pixelRatio ≤ 1,5. Colores: solo semánticos de tokens.css leídos con getComputedStyle.
const VENDOR = '/js/vendor/three/';

export function iniciar(el, herramientas) {
  const seccion = el.closest('section') || el;
  const escena = el.querySelector('.trafo-escena');
  const mandos = el.querySelector('.trafo-mandos');
  const caja = el.querySelector('.trafo-puntos');
  const puntos = [...el.querySelectorAll('.trafo-punto')];
  const rango = el.querySelector('input[type="range"]');
  const ficha = el.querySelector('.trafo-ficha');
  const giro = el.querySelector('.trafo-giro');
  const carga = el.querySelector('.trafo-carga');
  const posterX = el.querySelector('.trafo-poster-explosionado');
  const posterM = el.querySelector('.trafo-poster-montado');
  if (!escena || !rango || !ficha) return;
  const textos = JSON.parse(el.dataset.textos || '{}');
  const vacia = [...ficha.childNodes].map(n => n.cloneNode(true));
  const ahorro = navigator.connection && navigator.connection.saveData === true;
  const sin3d = herramientas.reducido || ahorro;

  let k = rango.value / 100;
  let modo3d = null;            // { pedir, marcar, girar, inicio } cuando el 3D está listo
  mandos.hidden = false;
  caja.hidden = false;
  giro.hidden = true;           // girar solo tiene sentido con el 3D

  const valorTexto = () => {
    const n = Math.round(k * 100);
    rango.setAttribute('aria-valuetext', n === 0 ? textos.montado : n === 100 ? textos.explosionado : (textos.abierto || '').replace('{n}', n));
  };
  // Coloca un punto dentro de la escena (con 18 px de margen: nunca queda cortado por el borde)
  const poner = (p, x, y, w, h) => {
    p.style.transform = `translate(${Math.min(w - 18, Math.max(18, x)).toFixed(1)}px,${Math.min(h - 18, Math.max(18, y)).toFixed(1)}px)`;
  };
  // Póster 16:10 con object-fit:cover (en el móvil la escena es cuadrada y se recorta a los lados, como la cámara 3D)
  function colocarPoster() {
    const w = escena.clientWidth, h = escena.clientHeight, clave = k >= .5 ? 'x' : 'm';
    const iw = Math.max(w, h * 1.6), ih = Math.max(h, w / 1.6), ox = (w - iw) / 2, oy = (h - ih) / 2;
    for (const p of puntos) {
      const [x, y] = p.dataset[clave].split(',').map(Number);
      poner(p, ox + x / 100 * iw, oy + y / 100 * ih, w, h);
    }
  }
  function posterSegunK() {
    posterX.hidden = k < .5;
    posterM.hidden = k >= .5;
    colocarPoster();
  }
  rango.addEventListener('input', () => {
    k = rango.value / 100;
    valorTexto();
    if (modo3d) modo3d.pedir(); else posterSegunK();
  });
  new ResizeObserver(() => { if (!modo3d) colocarPoster(); }).observe(escena);
  valorTexto();
  posterSegunK();
  caja.classList.add('colocados');   // [f2] H1: hasta aquí los puntos iban en fila (ver transformador.css)

  // Puntos: un botón por pieza; la ficha (aria-live) y la lista se sincronizan
  function seleccionar(grupo) {
    for (const p of puntos) p.setAttribute('aria-pressed', String(p.dataset.grupo === grupo));
    seccion.querySelectorAll('.trafo-item').forEach(li => li.classList.toggle('activa', li.dataset.grupo === grupo));
    // La ficha se copia de la lista de piezas (el texto solo está una vez en el HTML)
    const li = grupo && seccion.querySelector(`.trafo-item[data-grupo="${grupo}"]`);
    if (li) {
      const t = document.createElement('p'), d = document.createElement('p'), a = document.createElement('a'), pa = document.createElement('p');
      t.className = 'trafo-ficha-t';
      t.append(li.querySelector('.trafo-item-n').cloneNode(true), li.querySelector('.trafo-item-t').textContent);
      d.className = 'trafo-ficha-p';
      d.textContent = li.querySelector('p').textContent;
      a.className = 'trafo-ficha-a';
      a.href = '#' + li.id;
      a.textContent = textos.lista || '';
      pa.append(a);
      ficha.replaceChildren(t, d, pa);
    } else ficha.replaceChildren(...vacia.map(n => n.cloneNode(true)));
    if (modo3d) modo3d.marcar(grupo);
  }
  caja.addEventListener('click', e => {
    const b = e.target.closest('.trafo-punto');
    if (b) seleccionar(b.getAttribute('aria-pressed') === 'true' ? null : b.dataset.grupo);
  });
  giro.addEventListener('click', e => {
    const b = e.target.closest('[data-giro]');
    if (!b || !modo3d) return;
    const g = Number(b.dataset.giro);
    if (g === 0) modo3d.inicio(); else modo3d.girar(g * Math.PI / 6);
  });

  if (sin3d) return;
  const io = new IntersectionObserver(es => {
    if (!es.some(e => e.isIntersecting)) return;
    io.disconnect();
    montar().catch(err => { console.warn('transformador 3D', err); if (carga) carga.hidden = true; });
  }, { rootMargin: '200px' });
  io.observe(escena);

  async function montar() {
    const prueba = document.createElement('canvas');
    if (!(prueba.getContext('webgl2') || prueba.getContext('webgl'))) return;   // sin WebGL: se queda el póster
    if (carga) carga.hidden = false;
    const [THREE, { GLTFLoader }] = await Promise.all([import(VENDOR + 'three.module.min.js'), import(VENDOR + 'GLTFLoader.js')]);
    const gltf = await new GLTFLoader().loadAsync(el.dataset.glb);
    const css = getComputedStyle(el);
    const color = v => new THREE.Color(css.getPropertyValue(v).trim());
    const lin = new THREE.LineBasicMaterial({ color: color('--title') });
    const linSel = new THREE.LineBasicMaterial({ color: color('--link') });
    const tonos = { Papel: color('--surface'), Marino: color('--title'), Ambar: color('--sun') };
    const mats = {};
    const material = n => mats[n] || (mats[n] = new THREE.MeshLambertMaterial({
      color: tonos[n] || tonos.Papel, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }));

    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(color('--surface'), color('--sunken'), 2.1));
    const sol = new THREE.DirectionalLight(color('--surface'), 1.1);
    sol.position.set(-6, 12, 9);
    scene.add(sol);
    scene.add(gltf.scene);
    const partes = [];
    for (const o of gltf.scene.children) {
      if (!Array.isArray(o.userData.explosion)) continue;
      partes.push({ o, base: o.position.clone(), ex: new THREE.Vector3(...o.userData.explosion), grupo: o.userData.grupo, lineas: [] });
    }
    gltf.scene.traverse(m => {
      if (!m.isMesh) return;
      m.material = material(m.material && m.material.name);
      m.add(new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, 30), lin));
    });
    for (const p of partes) p.o.traverse(x => { if (x.isLineSegments) p.lineas.push(x); });
    const hs = {};
    for (const p of puntos) {
      const o = gltf.scene.getObjectByName(p.dataset.hs);
      hs[p.dataset.hs] = o;
      // Anclaje corregido (posición montada): el HS_ es hijo de su pieza, que solo lleva traslación
      if (o && o.parent && p.dataset.ancla) o.position.fromArray(p.dataset.ancla.split(',').map(Number)).sub(o.parent.position);
    }

    const cams = JSON.parse(el.dataset.camaras);
    const V = a => new THREE.Vector3(...a);
    const P0 = V(cams.montado.p), O0 = V(cams.montado.o), P1 = V(cams.explosionado.p), O1 = V(cams.explosionado.o);
    const camara = new THREE.PerspectiveCamera(cams.explosionado.f || 30, 1.6, 0.1, 200);
    const EJE = new THREE.Vector3(0, 1, 0);
    let yaw = 0;
    const obj = new THREE.Vector3(), rel = new THREE.Vector3(), v = new THREE.Vector3();

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    const lienzo = renderer.domElement;
    lienzo.setAttribute('role', 'img');
    lienzo.setAttribute('aria-label', posterX.querySelector('img').alt);
    escena.prepend(lienzo);

    let visible = true, pedido = false, anim = 0;
    function pintar() {
      pedido = false;
      for (const p of partes) p.o.position.copy(p.base).addScaledVector(p.ex, k);
      obj.copy(O0).lerp(O1, k);
      rel.copy(P0).lerp(P1, k).sub(obj).applyAxisAngle(EJE, yaw);
      camara.position.copy(obj).add(rel);
      camara.lookAt(obj);
      renderer.render(scene, camara);
      const w = escena.clientWidth, h = escena.clientHeight;
      for (const p of puntos) {
        const o = hs[p.dataset.hs];
        if (!o) continue;
        o.getWorldPosition(v).project(camara);
        poner(p, (v.x + 1) / 2 * w, (1 - v.y) / 2 * h, w, h);
      }
    }
    const pedir = () => { if (!pedido && visible) { pedido = true; requestAnimationFrame(pintar); } };
    function ajustar() {
      const w = escena.clientWidth, h = escena.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camara.aspect = w / h;
      camara.updateProjectionMatrix();
      pedir();
    }
    // Transición corta (giro, vista inicial): solo mientras se ve; fuera de pantalla salta al final
    function animar(desde, hasta, poner, dur = 480) {
      cancelAnimationFrame(anim);
      const t0 = performance.now();
      const paso = t => {
        const a = visible ? Math.min(1, (t - t0) / dur) : 1, e = 1 - (1 - a) ** 3;
        poner(desde + (hasta - desde) * e);
        pintar();
        if (a < 1) anim = requestAnimationFrame(paso);
      };
      anim = requestAnimationFrame(paso);
    }

    new ResizeObserver(ajustar).observe(escena);
    new IntersectionObserver(es => { visible = es.some(e => e.isIntersecting); if (visible) pedir(); else cancelAnimationFrame(anim); }).observe(escena);
    ajustar();
    pintar();

    // Arrastre horizontal para girar (en táctil, el desplazamiento vertical de la página sigue libre: touch-action pan-y)
    let arr = null;
    lienzo.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      arr = { x: e.clientX, yaw };
      lienzo.setPointerCapture(e.pointerId);
      lienzo.classList.add('arrastrando');
    });
    lienzo.addEventListener('pointermove', e => {
      if (!arr) return;
      yaw = arr.yaw - (e.clientX - arr.x) * 0.008;
      pedir();
    });
    const soltar = () => { arr = null; lienzo.classList.remove('arrastrando'); };
    lienzo.addEventListener('pointerup', soltar);
    lienzo.addEventListener('pointercancel', soltar);

    modo3d = {
      pedir,
      marcar(grupo) {
        for (const p of partes) for (const l of p.lineas) l.material = p.grupo === grupo ? linSel : lin;
        pedir();
      },
      girar(d) { animar(yaw, yaw + d, x => { yaw = x; }); },
      inicio() {
        const y0 = yaw, k0 = k;
        rango.value = 100;
        animar(0, 1, a => { yaw = y0 * (1 - a); k = k0 + (1 - k0) * a; });
        valorTexto();
      },
    };
    const activo = puntos.find(p => p.getAttribute('aria-pressed') === 'true');
    if (activo) modo3d.marcar(activo.dataset.grupo);
    posterX.hidden = false;
    posterM.hidden = true;
    requestAnimationFrame(() => {
      escena.classList.add('con-3d');
      giro.hidden = false;
      if (carga) carga.hidden = true;
    });
  }
}
