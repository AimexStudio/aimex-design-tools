/**
 * Public flipbook viewer: embed.aimexstudio.co.za/f/{id}
 *
 * Modes
 *   ?mode=auto  Loaded by embed.js. The page grows to fit the book and tells the host page its height.
 *   (default)   Fills the window. Used by plain iframes, direct links and the platform's preview.
 *
 * Talks to the host page only through postMessage ({ source: 'aimex-flipbook', ... }); embed.js forwards
 * analytics events to the host's GA4, Tag Manager or Meta Pixel.
 */
import { PageFlip } from 'page-flip/dist/js/page-flip.module.js';
import './viewer.css';

interface Hotspot {
  type: 'link' | 'page' | 'popup';
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  href?: string;
  page?: number;
}
interface Manifest {
  v: 1;
  id: string;
  status: 'live' | 'unpublished';
  title?: string;
  pageWidth?: number;
  pageHeight?: number;
  accent?: string;
  stage?: string;
  download?: string;
  popupUrl?: string;
  pages?: { src: string; thumb: string; text: string; hotspots: Hotspot[] }[];
}

const env = import.meta.env as Record<string, string | undefined>;
const BUCKET = env.VITE_FIREBASE_STORAGE_BUCKET ?? 'demo-aimex-design-tools.appspot.com';
const STORAGE_ORIGIN =
  env.VITE_USE_EMULATORS === 'true' ? 'http://127.0.0.1:9199' : 'https://firebasestorage.googleapis.com';

const params = new URLSearchParams(location.search);
const AUTO = params.get('mode') === 'auto';
const EMBEDDED = window.parent !== window;
const MIN_W = 300; // below 2 x this the book shows one page at a time
const BAR_H = 56;

const root = document.getElementById('fbv')!;
document.body.classList.add(AUTO ? 'auto' : 'fill');

const ICON = {
  prev: '<path d="M15 5l-7 7 7 7"/>',
  next: '<path d="M9 5l7 7-7 7"/>',
  grid: '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/>',
  full: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  down: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
};
const svg = (k: keyof typeof ICON) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`;

function esc(s: unknown): string {
  return String(s ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  );
}

function safeUrl(u: string | undefined, protocols = ['https:', 'http:', 'mailto:', 'tel:']): string | null {
  if (!u) return null;
  try {
    const url = new URL(u);
    return protocols.includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

function post(msg: Record<string, unknown>) {
  if (EMBEDDED) window.parent.postMessage({ source: 'aimex-flipbook', ...msg }, '*');
}

let title = 'Flipbook';
function track(name: string, data: Record<string, unknown> = {}) {
  post({ type: 'event', name, params: { flipbook_title: title, ...data } });
}

function showState(heading: string, text: string) {
  root.innerHTML = `<div class="fbv-state" role="status"><h1>${esc(heading)}</h1><p>${esc(text)}</p></div>`;
  reportHeight();
}

function reportHeight() {
  if (AUTO)
    requestAnimationFrame(() =>
      post({ type: 'resize', height: Math.ceil(root.getBoundingClientRect().height) }),
    );
}

async function load() {
  const m = location.pathname.match(/^\/f\/([A-Za-z0-9]{10,40})\/?$/);
  if (!m) return showState('Flipbook not found', 'Check the link or embed code.');
  const id = m[1]!;
  const url = `${STORAGE_ORIGIN}/v0/b/${BUCKET}/o/${encodeURIComponent(`flipbooks/${id}/book.json`)}?alt=media`;
  let manifest: Manifest;
  try {
    const res = await fetch(url, { cache: 'no-cache' });
    if (res.status === 404 || res.status === 403)
      return showState('This flipbook isn’t available', 'It may have been removed or unpublished.');
    if (!res.ok) throw new Error(String(res.status));
    manifest = (await res.json()) as Manifest;
  } catch {
    return showState('The flipbook didn’t load', 'Check your connection and refresh the page.');
  }
  if (manifest.status !== 'live' || !manifest.pages?.length) {
    return showState('This flipbook isn’t available', 'It may have been removed or unpublished.');
  }
  render(manifest);
}

function render(b: Manifest) {
  const pages = b.pages!;
  const n = pages.length;
  title = b.title || 'Flipbook';
  document.title = title;
  const pw = b.pageWidth || 595;
  const ph = b.pageHeight || 842;
  const ratio = pw / ph;
  if (b.accent && /^#[0-9a-f]{6}$/i.test(b.accent))
    document.documentElement.style.setProperty('--accent', b.accent);
  if (b.stage && /^#[0-9a-f]{6}$/i.test(b.stage))
    document.documentElement.style.setProperty('--stage', b.stage);
  const download = safeUrl(b.download, ['https:', 'http:']);
  const popupUrl = safeUrl(b.popupUrl, ['https:']);

  // Preload with progress, so the book never opens on blank sheets.
  root.innerHTML = `<div class="fbv-state" role="status"><span class="fbv-spinner"></span><div class="fbv-progress"><span></span></div><span class="fbv-sr">Loading pages</span></div>`;
  reportHeight();
  const bar = root.querySelector<HTMLElement>('.fbv-progress span')!;
  let loaded = 0;
  const first = Math.min(n, 4); // the first spreads; the rest load in the background
  const ready = new Promise<void>((resolve) => {
    pages.forEach((p, i) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = img.onerror = () => {
        if (i < first) {
          loaded++;
          bar.style.transform = `scaleX(${loaded / first})`;
          if (loaded === first) resolve();
        }
      };
      img.src = p.src;
    });
  });
  void ready.then(build);

  function build() {
    root.innerHTML = `
      <h1 class="fbv-sr">${esc(title)}</h1>
      <div class="fbv-stage"><div class="fbv-book"></div></div>
      <div class="fbv-bar" role="toolbar" aria-label="Flipbook controls">
        <button type="button" class="fbv-btn" data-act="prev" aria-label="Previous page">${svg('prev')}</button>
        <span class="fbv-count" aria-live="polite"></span>
        <button type="button" class="fbv-btn" data-act="next" aria-label="Next page">${svg('next')}</button>
        <span class="fbv-gap"></span>
        <button type="button" class="fbv-btn" data-act="grid" aria-label="Show all pages" aria-expanded="false" aria-controls="fbv-thumbs">${svg('grid')}</button>
        ${download ? `<a class="fbv-btn" href="${esc(download)}" target="_blank" rel="noopener" aria-label="Download PDF" data-act="download">${svg('down')}</a>` : ''}
        ${document.fullscreenEnabled ? `<button type="button" class="fbv-btn" data-act="full" aria-label="Full screen">${svg('full')}</button>` : ''}
      </div>
      <div class="fbv-thumbs" id="fbv-thumbs" hidden></div>
      <div class="fbv-modal" hidden><div class="fbv-dialog" role="dialog" aria-modal="true" aria-label="Form">
        <button type="button" class="fbv-close" aria-label="Close">×</button><div class="fbv-body"></div></div></div>`;

    const q = <T extends HTMLElement>(s: string) => root.querySelector<T>(s)!;
    const book = q('.fbv-book');
    const count = q('.fbv-count');
    const thumbs = q('#fbv-thumbs');
    const modal = q('.fbv-modal');
    const body = q('.fbv-body');
    const prevBtn = q<HTMLButtonElement>('[data-act=prev]');
    const nextBtn = q<HTMLButtonElement>('[data-act=next]');
    let viewportH = window.innerHeight;
    let finished = false;
    let lastTracked = -1;
    let lastFocus: HTMLElement | null = null;

    book.innerHTML = pages
      .map((p, i) => {
        const hs = (p.hotspots || [])
          .map((h, j) => {
            const href = h.type === 'link' ? safeUrl(h.href) : null;
            if (h.type === 'link' && !href) return '';
            const label =
              h.label ||
              (h.type === 'page' ? `Go to page ${h.page}` : h.type === 'popup' ? 'Open form' : 'Open link');
            return `<a class="fbv-hot" href="${href ? esc(href) : '#'}"${href ? ' target="_blank" rel="noopener"' : ''} data-p="${i}" data-h="${j}" aria-label="${esc(label)}"></a>`;
          })
          .join('');
        return `<div class="fbv-page"${i === 0 || i === n - 1 ? ' data-density="hard"' : ''}>
          <img src="${esc(p.src)}" alt="${esc(`${title}, page ${i + 1}`)}" draggable="false">${hs}
          <div class="fbv-text">${esc(p.text)}</div></div>`;
      })
      .join('');
    thumbs.innerHTML = pages
      .map(
        (p, i) =>
          `<button type="button" class="fbv-thumb" data-i="${i}" aria-label="Go to page ${i + 1}"><img src="${esc(p.thumb)}" alt="" loading="lazy">${i + 1}</button>`,
      )
      .join('');

    // Position hotspots through the CSSOM: the strict CSP (style-src 'self') ignores style="" in markup.
    book.querySelectorAll<HTMLElement>('.fbv-hot').forEach((a) => {
      const h = pages[Number(a.dataset.p)]!.hotspots[Number(a.dataset.h)]!;
      Object.assign(a.style, { left: `${+h.x}%`, top: `${+h.y}%`, width: `${+h.w}%`, height: `${+h.h}%` });
    });

    let pf: PageFlip | null = null;

    function size() {
      const w = book.clientWidth;
      const portrait = w < MIN_W * 2;
      const natural = portrait ? w / ratio : w / 2 / ratio;
      const full = !!document.fullscreenElement;
      // Fill mode (iframe, link, platform preview): the whole book and toolbar fit the window, no scrolling.
      const stage = book.parentElement!;
      const cs = getComputedStyle(stage);
      const chrome =
        BAR_H +
        parseFloat(cs.paddingTop) +
        parseFloat(cs.paddingBottom) +
        (thumbs.hidden ? 0 : thumbs.offsetHeight);
      const cap = AUTO && !full ? viewportH * 0.86 - BAR_H : window.innerHeight - chrome;
      book.style.height = `${Math.round(Math.max(220, Math.min(natural, cap)))}px`;
      pf?.update();
      reportHeight();
    }

    size();
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const flip = new PageFlip(book, {
      width: pw,
      height: ph,
      size: 'stretch',
      minWidth: MIN_W,
      maxWidth: 3000,
      minHeight: 200,
      maxHeight: 4000,
      showCover: true,
      usePortrait: true,
      mobileScrollSupport: true,
      maxShadowOpacity: 0.4,
      flippingTime: reduced ? 250 : 800,
      drawShadow: !reduced,
    });
    flip.loadFromHTML(book.querySelectorAll<HTMLElement>('.fbv-page'));
    pf = flip;
    // page-flip sets a min width/height on its container that would overflow narrow embeds.
    book.style.minWidth = '0';
    book.style.minHeight = '0';

    const landscape = () => flip.getOrientation() === 'landscape';
    function onPage(i: number) {
      const spread = landscape() && i > 0 && i < n - 1;
      count.textContent = spread ? `${i + 1}–${Math.min(i + 2, n)} / ${n}` : `${i + 1} / ${n}`;
      prevBtn.disabled = i <= 0;
      nextBtn.disabled = i >= n - (spread ? 2 : 1);
      thumbs
        .querySelectorAll('.fbv-thumb')
        .forEach((t, j) => t.setAttribute('aria-current', String(j === i || (spread && j === i + 1))));
      if (i !== lastTracked) {
        lastTracked = i;
        track('flipbook_page_view', { page_number: i + 1, page_count: n });
      }
      if (!finished && i >= n - 2) {
        finished = true;
        track('flipbook_complete', { page_count: n });
      }
    }
    flip.on('flip', (e) => onPage(e.data as number));
    flip.on('changeOrientation', () => {
      size();
      onPage(flip.getCurrentPageIndex());
    });
    onPage(0);
    track('flipbook_open', { page_count: n });
    root.classList.add('fbv-hint');
    setTimeout(() => root.classList.remove('fbv-hint'), 3200);

    function openPopup() {
      if (!popupUrl) return;
      lastFocus = document.activeElement as HTMLElement;
      const frame = document.createElement('iframe');
      frame.src = popupUrl;
      frame.title = 'Form';
      body.replaceChildren(frame);
      modal.hidden = false;
      q<HTMLButtonElement>('.fbv-close').focus();
    }
    function closePopup() {
      modal.hidden = true;
      body.replaceChildren();
      lastFocus?.focus();
    }

    root.addEventListener('click', (e) => {
      const t = e.target as HTMLElement;
      const act = t.closest<HTMLElement>('[data-act]')?.dataset.act;
      if (act === 'prev') flip.flipPrev();
      if (act === 'next') flip.flipNext();
      if (act === 'download') track('flipbook_download');
      if (act === 'grid') {
        thumbs.hidden = !thumbs.hidden;
        q('[data-act=grid]').setAttribute('aria-expanded', String(!thumbs.hidden));
        size();
      }
      if (act === 'full') {
        if (document.fullscreenElement) void document.exitFullscreen();
        else document.documentElement.requestFullscreen().catch(() => undefined);
      }
      const th = t.closest<HTMLElement>('.fbv-thumb');
      if (th) flip.flip(Number(th.dataset.i));
      const hot = t.closest<HTMLElement>('.fbv-hot');
      if (hot) {
        const h = pages[Number(hot.dataset.p)]!.hotspots[Number(hot.dataset.h)]!;
        track('flipbook_click', {
          page_number: Number(hot.dataset.p) + 1,
          link_type: h.type,
          link_text: h.label || '',
          link_url: h.href || '',
        });
        if (h.type === 'page') {
          e.preventDefault();
          flip.flip(Math.max(0, Math.min(n - 1, (h.page ?? 1) - 1)));
        } else if (h.type === 'popup') {
          e.preventDefault();
          openPopup();
        }
      }
      if (t.closest('.fbv-close') || t === modal) closePopup();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !modal.hidden) return closePopup();
      if (!modal.hidden) return;
      if (e.key === 'ArrowRight') flip.flipNext();
      if (e.key === 'ArrowLeft') flip.flipPrev();
    });
    document.addEventListener('fullscreenchange', () => setTimeout(size, 50));

    let lastW = 0;
    new ResizeObserver(() => {
      if (book.clientWidth !== lastW) {
        lastW = book.clientWidth;
        size();
      }
    }).observe(root);
    window.addEventListener('resize', size);
    window.addEventListener('message', (e) => {
      const d = e.data as { source?: string; type?: string; height?: number } | null;
      if (
        d?.source === 'aimex-flipbook-host' &&
        d.type === 'viewport' &&
        typeof d.height === 'number' &&
        d.height > 200
      ) {
        viewportH = d.height;
        size();
      }
    });
    post({ type: 'ready' });
  }
}

void load();
