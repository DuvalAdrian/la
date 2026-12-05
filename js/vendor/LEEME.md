# vendor/: librerías de terceros (copias locales, sin CDN)

Instaladas con npm el 4 dic 2026 en una carpeta temporal (nunca en OneDrive), con permiso del dueño, y copiadas aquí
sin modificar (salvo las rutas de import de los módulos de three.js, ver abajo). construir.py las copia a
`demo/js/vendor/` y las sirve con huella (`?v=`).

| Carpeta | Paquete npm | Versión | Archivos | Licencia |
|---|---|---|---|---|
| `gsap/` | `gsap` | 3.15.1 | `gsap.min.js`, `ScrollTrigger.min.js`, `SplitText.min.js`, `DrawSVGPlugin.min.js` (UMD, `dist/`) | GSAP Standard «no charge» (`gsap/LICENCIA.txt`) |
| `lenis/` | `lenis` | 1.3.30 | `lenis.min.js` (UMD), `lenis.css` | MIT (`lenis/LICENSE.txt`) |
| `three/` | `three` | 0.185.0 | `three.module.min.js` + `three.core.min.js`, `GLTFLoader.js`, `BufferGeometryUtils.js`, `SkeletonUtils.js` | MIT (`three/LICENSE.txt`) |

- three 0.185.0 es la última versión que publica `three.module.min.js` (0.186 y 0.187 ya no lo traen).
- En `GLTFLoader.js`, `BufferGeometryUtils.js` y `SkeletonUtils.js` (de `examples/jsm/`) solo se cambió
  `from 'three'` por `from './three.module.min.js'` y las rutas `../utils/…` por `./…`, para usarlos sin «import map».
- three.js NO se carga en el primer pintado: solo una pieza diferida (fase F4) lo importa, por intersección o clic.
- Fuentes IBM Plex: ver `../fuentes/` y `../TOKENS.md` (paquetes `@ibm/plex-sans-variable` 1.0.0 y
  `@ibm/plex-mono` 2.5.0, OFL).
