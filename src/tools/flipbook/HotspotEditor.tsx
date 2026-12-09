import { useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import { Button } from '@/components/Button';
import { Field } from '@/components/Field';
import { Icon } from '@/components/Icon';
import type { FlipbookPage, Hotspot, HotspotType } from './types';

interface Props {
  pages: FlipbookPage[];
  pageWidth: number;
  pageHeight: number;
  popupUrl: string;
  onChange: (pages: FlipbookPage[]) => void;
}

type Drag =
  | { mode: 'draw'; x0: number; y0: number; x: number; y: number }
  | { mode: 'move'; id: string; dx: number; dy: number }
  | { mode: 'resize'; id: string };

const MIN = 2; // % — smaller boxes are treated as accidental clicks
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const round = (v: number) => Math.round(v * 100) / 100;
const newId = () => Math.random().toString(36).slice(2, 10);

export function isValidUrl(s: string | undefined): boolean {
  if (!s) return false;
  try {
    const u = new URL(s);
    return (
      u.protocol === 'https:' || u.protocol === 'http:' || u.protocol === 'mailto:' || u.protocol === 'tel:'
    );
  } catch {
    return false;
  }
}

export function hotspotProblem(h: Hotspot, pageCount: number, popupUrl: string): string | null {
  if (h.type === 'link' && !isValidUrl(h.href)) return 'Add a full web address, starting with https://';
  if (h.type === 'page' && !(h.page && h.page >= 1 && h.page <= pageCount))
    return `Choose a page from 1 to ${pageCount}.`;
  if (h.type === 'popup' && !popupUrl) return 'Set the form popup URL under Settings.';
  return null;
}

export function HotspotEditor({ pages, pageWidth, pageHeight, popupUrl, onChange }: Props) {
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const page = pages[index];
  if (!page) return null;
  const sel = page.hotspots.find((h) => h.id === selected) ?? null;

  function pct(e: RPointerEvent) {
    const r = stageRef.current!.getBoundingClientRect();
    return {
      x: clamp(((e.clientX - r.left) / r.width) * 100, 0, 100),
      y: clamp(((e.clientY - r.top) / r.height) * 100, 0, 100),
    };
  }

  function updatePage(hotspots: Hotspot[]) {
    onChange(pages.map((p, i) => (i === index ? { ...p, hotspots } : p)));
  }
  function updateHotspot(id: string, patch: Partial<Hotspot>) {
    updatePage(page!.hotspots.map((h) => (h.id === id ? { ...h, ...patch } : h)));
  }
  function remove(id: string) {
    updatePage(page!.hotspots.filter((h) => h.id !== id));
    setSelected(null);
  }

  function onDown(e: RPointerEvent) {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement;
    const p = pct(e);
    stageRef.current!.setPointerCapture(e.pointerId);
    const hid = target.closest<HTMLElement>('[data-hid]')?.dataset.hid;
    if (target.dataset.handle && hid) {
      setSelected(hid);
      setDrag({ mode: 'resize', id: hid });
    } else if (hid) {
      const h = page!.hotspots.find((x) => x.id === hid)!;
      setSelected(hid);
      setDrag({ mode: 'move', id: hid, dx: p.x - h.x, dy: p.y - h.y });
    } else {
      setSelected(null);
      setDrag({ mode: 'draw', x0: p.x, y0: p.y, x: p.x, y: p.y });
    }
  }

  function onMove(e: RPointerEvent) {
    if (!drag) return;
    const p = pct(e);
    if (drag.mode === 'draw') setDrag({ ...drag, x: p.x, y: p.y });
    else if (drag.mode === 'move') {
      const h = page!.hotspots.find((x) => x.id === drag.id)!;
      updateHotspot(drag.id, {
        x: round(clamp(p.x - drag.dx, 0, 100 - h.w)),
        y: round(clamp(p.y - drag.dy, 0, 100 - h.h)),
      });
    } else {
      const h = page!.hotspots.find((x) => x.id === drag.id)!;
      updateHotspot(drag.id, {
        w: round(clamp(p.x - h.x, MIN, 100 - h.x)),
        h: round(clamp(p.y - h.y, MIN, 100 - h.y)),
      });
    }
  }

  function onUp() {
    if (drag?.mode === 'draw') {
      const x = Math.min(drag.x0, drag.x);
      const y = Math.min(drag.y0, drag.y);
      const w = Math.abs(drag.x - drag.x0);
      const h = Math.abs(drag.y - drag.y0);
      if (w >= MIN && h >= MIN) {
        const hs: Hotspot = {
          id: newId(),
          type: 'link',
          x: round(x),
          y: round(y),
          w: round(w),
          h: round(h),
          label: '',
          href: 'https://',
        };
        updatePage([...page!.hotspots, hs]);
        setSelected(hs.id);
      }
    }
    setDrag(null);
  }

  const drawRect =
    drag?.mode === 'draw'
      ? {
          left: `${Math.min(drag.x0, drag.x)}%`,
          top: `${Math.min(drag.y0, drag.y)}%`,
          width: `${Math.abs(drag.x - drag.x0)}%`,
          height: `${Math.abs(drag.y - drag.y0)}%`,
        }
      : null;

  return (
    <div className="hs">
      <div className="hs__pages" role="tablist" aria-label="Pages">
        {pages.map((p, i) => (
          <button
            key={p.path}
            type="button"
            role="tab"
            aria-selected={i === index}
            className="hs__thumb"
            onClick={() => {
              setIndex(i);
              setSelected(null);
            }}
          >
            <img
              src={p.thumb}
              alt=""
              width={56}
              height={Math.round((56 * pageHeight) / pageWidth)}
              loading="lazy"
            />
            <span className="num">{i + 1}</span>
            {p.hotspots.length > 0 && (
              <span className="hs__dot num" aria-label={`${p.hotspots.length} clickable areas`}>
                {p.hotspots.length}
              </span>
            )}
          </button>
        ))}
      </div>

      <div className="hs__work">
        <div>
          <div
            ref={stageRef}
            className="hs__stage"
            style={{
              aspectRatio: `${pageWidth} / ${pageHeight}`,
              ['--ratio' as string]: pageWidth / pageHeight,
            }}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={() => setDrag(null)}
          >
            <img src={page.src} alt={`Page ${index + 1}`} draggable={false} />
            {page.hotspots.map((h) => {
              const bad = hotspotProblem(h, pages.length, popupUrl);
              return (
                <div
                  key={h.id}
                  data-hid={h.id}
                  className="hs__box"
                  data-selected={h.id === selected}
                  data-invalid={!!bad}
                  style={{ left: `${h.x}%`, top: `${h.y}%`, width: `${h.w}%`, height: `${h.h}%` }}
                  title={h.label || h.type}
                >
                  <span className="hs__tag">
                    <Icon name={h.type === 'link' ? 'link' : h.type === 'page' ? 'page' : 'form'} size={12} />
                  </span>
                  {h.id === selected && <span className="hs__handle" data-handle="1" />}
                </div>
              );
            })}
            {drawRect && <div className="hs__box hs__box--draft" style={drawRect} />}
          </div>
          <p className="field__hint hs__help">
            <Icon name="cursor" size={12} /> Drag on the page to draw a clickable area. Drag an area to move
            it; drag its corner to resize.
          </p>
        </div>

        <div className="hs__panel">
          {sel ? (
            <HotspotForm
              key={sel.id}
              h={sel}
              pageCount={pages.length}
              popupUrl={popupUrl}
              onChange={(patch) => updateHotspot(sel.id, patch)}
              onDelete={() => remove(sel.id)}
              onDone={() => setSelected(null)}
            />
          ) : (
            <div className="fb-stack">
              <h3 className="hs__heading">
                Page {index + 1}{' '}
                <span className="fb-muted">
                  · {page.hotspots.length} clickable {page.hotspots.length === 1 ? 'area' : 'areas'}
                </span>
              </h3>
              {page.hotspots.length === 0 ? (
                <p className="fb-muted">
                  No clickable areas on this page. Draw one over a button, product or link in the PDF.
                </p>
              ) : (
                <ul className="hs__list">
                  {page.hotspots.map((h) => (
                    <li key={h.id}>
                      <button type="button" onClick={() => setSelected(h.id)}>
                        <Icon name={h.type === 'link' ? 'link' : h.type === 'page' ? 'page' : 'form'} />
                        <span>{h.label || describe(h)}</span>
                        {hotspotProblem(h, pages.length, popupUrl) && (
                          <span className="badge badge--warning">Fix</span>
                        )}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function describe(h: Hotspot) {
  if (h.type === 'link') return h.href && h.href !== 'https://' ? h.href.replace(/^https?:\/\//, '') : 'Link';
  if (h.type === 'page') return `Go to page ${h.page ?? '?'}`;
  return 'Form popup';
}

function HotspotForm({
  h,
  pageCount,
  popupUrl,
  onChange,
  onDelete,
  onDone,
}: {
  h: Hotspot;
  pageCount: number;
  popupUrl: string;
  onChange: (p: Partial<Hotspot>) => void;
  onDelete: () => void;
  onDone: () => void;
}) {
  const problem = hotspotProblem(h, pageCount, popupUrl);
  const types: { v: HotspotType; label: string }[] = [
    { v: 'link', label: 'Link' },
    { v: 'page', label: 'Go to page' },
    { v: 'popup', label: 'Form popup' },
  ];
  return (
    <div className="fb-stack">
      <h3 className="hs__heading">Clickable area</h3>
      <div className="segmented" role="group" aria-label="What happens on click">
        {types.map((t) => (
          <button
            key={t.v}
            type="button"
            aria-pressed={h.type === t.v}
            onClick={() => onChange({ type: t.v, page: t.v === 'page' ? (h.page ?? 1) : h.page })}
          >
            {t.label}
          </button>
        ))}
      </div>
      {h.type === 'link' && (
        <Field label="Web address" error={problem ?? undefined}>
          <input
            className="input"
            type="url"
            inputMode="url"
            value={h.href ?? ''}
            onChange={(e) => onChange({ href: e.target.value.trim() })}
            placeholder="https://"
            autoComplete="url"
          />
        </Field>
      )}
      {h.type === 'page' && (
        <Field label="Page number" error={problem ?? undefined}>
          <input
            className="input num"
            type="number"
            inputMode="numeric"
            min={1}
            max={pageCount}
            value={h.page ?? ''}
            onChange={(e) => onChange({ page: Number(e.target.value) || undefined })}
          />
        </Field>
      )}
      {h.type === 'popup' && (
        <p className={problem ? 'notice notice--warning' : 'field__hint'}>
          {problem ??
            'Opens the form set under Settings → Form popup, so leads go straight into GoHighLevel.'}
        </p>
      )}
      <Field
        label="Label"
        optional
        hint="Read out by screen readers and sent with click analytics, e.g. “Shop packs”."
      >
        <input
          className="input"
          value={h.label}
          maxLength={80}
          onChange={(e) => onChange({ label: e.target.value })}
        />
      </Field>
      <div className="hs__formactions">
        <Button variant="danger" size="sm" icon="trash" onClick={onDelete}>
          Remove area
        </Button>
        <Button size="sm" onClick={onDone}>
          Done
        </Button>
      </div>
    </div>
  );
}
