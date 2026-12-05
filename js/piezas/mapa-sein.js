// piezas/mapa-sein.js · DUEÑO: rama s3. Portada, acto 4: «energiza» el póster del SEIN (brief A9).
// Solo si el póster todavía no se ve: lo esconde y lo «enciende» de norte a sur con una máscara cuando entra un 30 %
// en pantalla. Una vez, sin destellos. Con «reducir movimiento» no hace nada (estado final).
export function iniciar(el, herramientas) {
  if (herramientas.reducido) return;
  const poster = el.querySelector('.sein-poster');
  if (!poster || !('IntersectionObserver' in window)) return;
  const r = poster.getBoundingClientRect();
  if (r.top < innerHeight && r.bottom > 0) return; // ya se ve: no se anima
  poster.classList.add('sein-espera');
  const io = new IntersectionObserver(es => {
    if (!es.some(e => e.isIntersecting)) return;
    io.disconnect();
    requestAnimationFrame(() => poster.classList.add('sein-energiza'));
  }, { threshold: 0.3 });
  io.observe(poster);
}
