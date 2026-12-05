/* LAEQ & Asociados: ajustes de accesibilidad en tiempo de ejecución (3 dic 2026).
   Corrige nombres accesibles, etiquetas de <select>, orden de encabezados,
   zonas desplazables sin foco y contraste de texto insuficiente (WCAG AA). */
(function () {
  'use strict';

  function parse(c) {
    var m = c && c.match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    var p = m[1].split(/[\s,\/]+/).filter(Boolean).map(parseFloat);
    return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1];
  }
  function blend(top, bottom) {
    var a = top[3];
    return [top[0] * a + bottom[0] * (1 - a), top[1] * a + bottom[1] * (1 - a), top[2] * a + bottom[2] * (1 - a), 1];
  }
  function lum(c) {
    var v = [c[0], c[1], c[2]].map(function (x) {
      x /= 255;
      return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
  }
  function ratio(a, b) {
    var l1 = lum(a), l2 = lum(b);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  }
  function rgb2hsl(c) {
    var r = c[0] / 255, g = c[1] / 255, b = c[2] / 255;
    var max = Math.max(r, g, b), min = Math.min(r, g, b), h = 0, s = 0, l = (max + min) / 2;
    if (max !== min) {
      var d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
      h /= 6;
    }
    return [h, s, l];
  }
  function hsl2rgb(h, s, l) {
    function f(p, q, t) {
      if (t < 0) t += 1;
      if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    }
    if (s === 0) return [l * 255, l * 255, l * 255, 1];
    var q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
    return [f(p, q, h + 1 / 3) * 255, f(p, q, h) * 255, f(p, q, h - 1 / 3) * 255, 1];
  }
  function background(el) {
    var layers = [], e = el;
    while (e && e.nodeType === 1) {
      var cs = getComputedStyle(e);
      if (cs.backgroundImage && cs.backgroundImage !== 'none' && /url\(/.test(cs.backgroundImage)) return null; // texto sobre foto: no se toca
      var c = parse(cs.backgroundColor);
      if (c && c[3] > 0) {
        layers.push(c);
        if (c[3] >= 1) break;
      }
      e = e.parentElement;
    }
    var bg = [255, 255, 255, 1];
    for (var i = layers.length - 1; i >= 0; i--) bg = blend(layers[i], bg);
    return bg;
  }
  function hasOwnText(el) {
    for (var n = el.firstChild; n; n = n.nextSibling) {
      if (n.nodeType === 3 && n.nodeValue.trim()) return true;
    }
    return false;
  }

  var checked = new WeakSet();
  function fixContrastOne(el) {
    if (checked.has(el)) return;
    if (!hasOwnText(el) || /^(SCRIPT|STYLE|NOSCRIPT|OPTION)$/.test(el.tagName)) { checked.add(el); return; }
    var cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none') return; // se revisa cuando aparezca
    checked.add(el);
    if (cs.webkitTextFillColor && /rgba\(0, 0, 0, 0\)|transparent/.test(cs.webkitTextFillColor)) return;
    var fg = parse(cs.color);
    if (!fg || fg[3] === 0) return;
    var bg = background(el);
    if (!bg) return;
    var size = parseFloat(cs.fontSize), weight = parseInt(cs.fontWeight, 10) || 400;
    var need = (size >= 24 || (size >= 18.66 && weight >= 700)) ? 3.1 : 4.6;
    var solid = blend(fg, bg);
    if (ratio(solid, bg) >= need) return;
    var hsl = rgb2hsl(solid), dark = lum(bg) > 0.18, l = hsl[2], out = solid;
    for (var k = 0; k < 60; k++) {
      l = dark ? Math.max(0, l - 0.02) : Math.min(1, l + 0.02);
      out = hsl2rgb(hsl[0], hsl[1], l);
      if (ratio(out, bg) >= need || l === 0 || l === 1) break;
    }
    el.style.setProperty('color', 'rgb(' + Math.round(out[0]) + ',' + Math.round(out[1]) + ',' + Math.round(out[2]) + ')', 'important');
  }

  var scrollChecked = new WeakSet();
  function fixScrollableOne(e) {
    if (scrollChecked.has(e) || e.hasAttribute('tabindex')) return;
    var cs = getComputedStyle(e);
    if (!/(auto|scroll)/.test(cs.overflowX + cs.overflowY)) return;
    if (e.scrollWidth > e.clientWidth + 2 || e.scrollHeight > e.clientHeight + 2) {
      scrollChecked.add(e);
      if (!e.querySelector('a[href], button, input, select, textarea, [tabindex]')) {
        e.setAttribute('tabindex', '0');
        if (!e.getAttribute('aria-label')) e.setAttribute('aria-label', 'Contenido desplazable');
      }
    }
  }

  function fixNames() {
    var btns = document.querySelectorAll('button, [role="button"], a[href]');
    for (var i = 0; i < btns.length; i++) {
      var b = btns[i];
      if (b.textContent.trim() || b.getAttribute('aria-label') || b.getAttribute('aria-labelledby') || b.getAttribute('title')) continue;
      var img = b.querySelector('img[alt]');
      if (img && img.alt.trim()) continue;
      var hint = (b.getAttribute('data-c') || '').trim();
      b.setAttribute('aria-label', b.tagName === 'A' ? (hint || 'Enlace') : (hint ? 'Abrir ' + hint : 'Abrir menú'));
    }
    var sels = document.querySelectorAll('select, input:not([type="hidden"]), textarea');
    for (var j = 0; j < sels.length; j++) {
      var s = sels[j];
      if (s.getAttribute('aria-label') || s.getAttribute('aria-labelledby') || s.closest('label') || (s.id && document.querySelector('label[for="' + s.id + '"]'))) continue;
      var txt = (s.previousElementSibling && s.previousElementSibling.textContent.trim()) ||
                (s.parentElement && s.parentElement.previousElementSibling && s.parentElement.previousElementSibling.textContent.trim()) ||
                s.getAttribute('placeholder') ||
                (s.options && s.options[0] && s.options[0].text) || 'Campo';
      s.setAttribute('aria-label', txt.replace(/[:*]\s*$/, '').slice(0, 60));
    }
  }

  function fixHeadings() {
    var hs = document.querySelectorAll('h1, h2, h3, h4, h5, h6');
    var last = 0;
    for (var i = 0; i < hs.length; i++) {
      var h = hs[i], lvl = parseInt(h.tagName.charAt(1), 10);
      if (last && lvl > last + 1) {
        lvl = last + 1;
        h.setAttribute('role', 'heading');
        h.setAttribute('aria-level', String(lvl));
      }
      last = lvl;
    }
  }

  var idle = window.requestIdleCallback || function (cb) {
    return setTimeout(function () { cb({ timeRemaining: function () { return 8; }, didTimeout: false }); }, 60);
  };
  var queue = null, pos = 0, pending = false;
  function work(deadline) {
    if (!queue) {
      try { fixNames(); fixHeadings(); } catch (e) {}
      queue = document.body.getElementsByTagName('*');
      pos = 0;
    }
    var n = 0;
    while (pos < queue.length && (deadline.timeRemaining() > 4 || n < 15)) {
      try { fixContrastOne(queue[pos]); fixScrollableOne(queue[pos]); } catch (e) {}
      pos++; n++;
      if (n >= 120) break; // trozos pequeños: nunca una tarea larga
    }
    if (pos < queue.length) idle(work, { timeout: 2000 });
    else { queue = null; pending = false; }
  }
  var timer;
  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(function () {
      if (pending) return;
      pending = true;
      idle(work, { timeout: 2000 });
    }, 400);
  }
  function start() {
    schedule();
    [2500, 6000].forEach(function (t) { setTimeout(schedule, t); });
    new MutationObserver(function (list) {
      for (var i = 0; i < list.length; i++) {
        for (var j = 0; j < list[i].addedNodes.length; j++) {
          if (list[i].addedNodes[j].nodeType === 1) { schedule(); return; }
        }
      }
    }).observe(document.getElementById('root') || document.body, { childList: true, subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
