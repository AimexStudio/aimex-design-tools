/*!
 * Aimex flipbook embed loader v1
 * Usage on any site (GoHighLevel: Custom JS/HTML element):
 *   <div data-aimex-flipbook="FLIPBOOK_ID"></div>
 *   <script src="https://embed.aimexstudio.co.za/embed.js" async></script>
 * - Replaces each placeholder with an auto-sizing iframe.
 * - Forwards viewer events to the host page's GA4 (gtag), Tag Manager (dataLayer) and Meta Pixel (fbq).
 */
(function () {
  'use strict';
  if (window.__aimexFlipbook) return window.__aimexFlipbook.scan();

  var script = document.currentScript || document.querySelector('script[src*="/embed.js"]');
  var ORIGIN = new URL(script ? script.src : location.href).origin;
  var frames = [];

  function forward(name, params) {
    try {
      if (typeof window.gtag === 'function') window.gtag('event', name, params);
      else if (Array.isArray(window.dataLayer)) window.dataLayer.push(Object.assign({ event: name }, params));
      if (typeof window.fbq === 'function' && (name === 'flipbook_click' || name === 'flipbook_complete')) {
        window.fbq('trackCustom', name === 'flipbook_click' ? 'FlipbookClick' : 'FlipbookComplete', params);
      }
    } catch {
      /* analytics must never break the host page */
    }
  }

  function sendViewport(frame) {
    try {
      frame.contentWindow.postMessage(
        { source: 'aimex-flipbook-host', type: 'viewport', height: window.innerHeight },
        ORIGIN,
      );
    } catch {
      /* frame not ready yet: it asks again with a 'ready' message */
    }
  }

  function mount(el) {
    var id = (el.getAttribute('data-aimex-flipbook') || '').trim();
    if (!/^[A-Za-z0-9]{10,40}$/.test(id) || el.getAttribute('data-aimex-mounted')) return;
    el.setAttribute('data-aimex-mounted', '1');
    var frame = document.createElement('iframe');
    frame.src = ORIGIN + '/f/' + id + '?mode=auto';
    frame.title = el.getAttribute('data-title') || 'Flipbook';
    frame.loading = 'lazy';
    frame.allow = 'fullscreen';
    frame.style.cssText =
      'display:block;width:100%;height:' +
      Math.round(Math.min(760, Math.max(360, (el.clientWidth || 800) * 0.75))) +
      'px;border:0;background:transparent;transition:height .2s ease';
    frame.addEventListener('load', function () {
      sendViewport(frame);
    });
    el.replaceChildren(frame);
    frames.push(frame);
  }

  function scan() {
    var els = document.querySelectorAll('[data-aimex-flipbook]');
    for (var i = 0; i < els.length; i++) mount(els[i]);
  }

  window.addEventListener('message', function (e) {
    if (e.origin !== ORIGIN || !e.data || e.data.source !== 'aimex-flipbook') return;
    var frame = null;
    for (var i = 0; i < frames.length; i++) if (frames[i].contentWindow === e.source) frame = frames[i];
    if (!frame) return;
    if (e.data.type === 'resize' && typeof e.data.height === 'number')
      frame.style.height = Math.max(200, Math.min(4000, e.data.height)) + 'px';
    if (e.data.type === 'ready') sendViewport(frame);
    if (e.data.type === 'event' && typeof e.data.name === 'string' && /^flipbook_[a-z_]+$/.test(e.data.name))
      forward(e.data.name, e.data.params || {});
  });

  var t;
  window.addEventListener('resize', function () {
    clearTimeout(t);
    t = setTimeout(function () {
      frames.forEach(sendViewport);
    }, 150);
  });

  window.__aimexFlipbook = { scan: scan };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', scan);
  else scan();
  // Page builders (GHL included) sometimes inject the placeholder after this script runs.
  var pending = false;
  new MutationObserver(function () {
    if (pending) return;
    pending = true;
    requestAnimationFrame(function () {
      pending = false;
      scan();
    });
  }).observe(document.documentElement, { childList: true, subtree: true });
})();
