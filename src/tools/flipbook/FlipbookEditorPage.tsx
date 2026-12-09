import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Button, buttonClass } from '@/components/Button';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { EmptyState } from '@/components/EmptyState';
import { Field } from '@/components/Field';
import { Icon } from '@/components/Icon';
import { useToast } from '@/components/Toast';
import { formatBytes, formatDate, formatRelative } from '@/lib/format';
import { deleteFlipbook, embedUrl, saveFlipbook, type FlipbookPatch } from './api';
import { EmbedPanel } from './EmbedPanel';
import { HotspotEditor, hotspotProblem, isValidUrl } from './HotspotEditor';
import { PageSkeleton } from './PageSkeleton';
import { useFlipbook } from './useFlipbooks';
import type { Flipbook } from './types';
import './flipbook.css';

type Draft = Required<
  Pick<FlipbookPatch, 'title' | 'client' | 'accent' | 'stage' | 'allowDownload' | 'popupUrl' | 'pages'>
>;
const toDraft = (b: Flipbook): Draft => ({
  title: b.title,
  client: b.client,
  accent: b.accent,
  stage: b.stage,
  allowDownload: b.allowDownload,
  popupUrl: b.popupUrl,
  pages: b.pages,
});

export default function FlipbookEditorPage() {
  const { id = '' } = useParams();
  const state = useFlipbook(id);
  if (state.status === 'loading') return <PageSkeleton />;
  if (state.status === 'error')
    return (
      <div className="page">
        <div className="notice notice--danger" role="alert">
          {state.error}
        </div>
      </div>
    );
  if (!state.data)
    return (
      <div className="page">
        <div className="card">
          <EmptyState
            title="Flipbook not found"
            text="It may have been deleted by someone on the team."
            action={
              <Link className="btn" to="/flipbooks">
                Back to flipbooks
              </Link>
            }
          />
        </div>
      </div>
    );
  return <Editor key={state.data.id} book={state.data} />;
}

function Editor({ book }: { book: Flipbook }) {
  const toast = useToast();
  const navigate = useNavigate();
  const [draft, setDraft] = useState<Draft>(() => toDraft(book));
  const [base, setBase] = useState<Draft>(() => toDraft(book));
  const [tab, setTab] = useState<'preview' | 'areas'>('preview');
  const [saving, setSaving] = useState(false);
  const [confirm, setConfirm] = useState<null | 'delete' | 'unpublish'>(null);
  const [working, setWorking] = useState(false);
  const [previewKey, setPreviewKey] = useState(0);

  const dirty = useMemo(() => JSON.stringify(draft) !== JSON.stringify(base), [draft, base]);

  // Pick up changes a teammate saved, unless we are mid-edit (adjusting state during render, not in an effect).
  const remoteKey = book.updatedAt?.toMillis() ?? 0;
  const [seenKey, setSeenKey] = useState(remoteKey);
  if (remoteKey !== seenKey) {
    setSeenKey(remoteKey);
    if (!dirty) {
      const next = toDraft(book);
      setDraft(next);
      setBase(next);
    }
  }

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const titleError = draft.title.trim() ? undefined : 'A title is required.';
  const popupError =
    draft.popupUrl && !isValidUrl(draft.popupUrl)
      ? 'Use the full form URL, starting with https://'
      : undefined;
  const areaProblems = draft.pages.reduce(
    (n, p) => n + p.hotspots.filter((h) => hotspotProblem(h, draft.pages.length, draft.popupUrl)).length,
    0,
  );
  const canSave = dirty && !titleError && !popupError && areaProblems === 0;

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => ({ ...d, [k]: v }));

  async function save() {
    setSaving(true);
    try {
      const clean = { ...draft, title: draft.title.trim(), client: draft.client.trim() };
      await saveFlipbook(book, clean);
      setBase(clean);
      setDraft(clean);
      setPreviewKey((k) => k + 1);
      toast(book.status === 'live' ? 'Saved. Embeds update within a minute.' : 'Saved');
    } catch (e) {
      console.error(e);
      toast('Could not save. Check your connection and try again.', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function setStatus(status: Flipbook['status']) {
    setWorking(true);
    try {
      await saveFlipbook({ ...book, ...base }, { status });
      setPreviewKey((k) => k + 1);
      toast(
        status === 'live'
          ? 'Published. Embeds are showing it again.'
          : 'Unpublished. Embeds now show “not available”.',
      );
    } catch {
      toast('Could not change the status. Try again.', 'error');
    } finally {
      setWorking(false);
      setConfirm(null);
    }
  }

  async function remove() {
    setWorking(true);
    try {
      await deleteFlipbook(book.id);
      toast('Flipbook deleted');
      navigate('/flipbooks', { replace: true });
    } catch {
      toast('Could not delete the flipbook. Try again.', 'error');
      setWorking(false);
      setConfirm(null);
    }
  }

  return (
    <div className="page fb-editor">
      <nav className="page__crumbs" aria-label="Breadcrumb">
        <Link to="/flipbooks">PDF Flipbooks</Link>
        <span aria-hidden>/</span>
        <span aria-current="page">{book.title}</span>
      </nav>
      <div className="page__head">
        <div>
          <h1 className="page__title">{book.title}</h1>
          <dl className="fb-meta">
            <div>
              <dt>Status</dt>
              <dd className={book.status === 'live' ? undefined : 'fb-meta__off'}>
                {book.status === 'live' ? 'Published' : 'Unpublished'}
              </dd>
            </div>
            <div>
              <dt>Client</dt>
              <dd>{book.client || 'Not set'}</dd>
            </div>
            <div>
              <dt>Pages</dt>
              <dd className="num">{book.pageCount}</dd>
            </div>
            <div>
              <dt>Created</dt>
              <dd>
                {formatDate(book.createdAt?.toDate())} by {book.createdBy.name || book.createdBy.email}
              </dd>
            </div>
          </dl>
        </div>
        <div className="fb-actions">
          <a
            className={buttonClass({ variant: 'secondary' })}
            href={embedUrl(book.id)}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Icon name="external" /> Open viewer
          </a>
          {book.status === 'live' ? (
            <Button onClick={() => setConfirm('unpublish')}>Unpublish</Button>
          ) : (
            <Button variant="primary" onClick={() => setStatus('live')} loading={working}>
              Publish
            </Button>
          )}
        </div>
      </div>

      <div className="fb-grid">
        <section className="card fb-main" aria-label="Flipbook">
          <div className="card__head">
            <div className="segmented" role="group" aria-label="View">
              <button type="button" aria-pressed={tab === 'preview'} onClick={() => setTab('preview')}>
                Preview
              </button>
              <button type="button" aria-pressed={tab === 'areas'} onClick={() => setTab('areas')}>
                Clickable areas
                {areaProblems > 0 && <span className="fb-tabwarn num">({areaProblems} to fix)</span>}
              </button>
            </div>
            {tab === 'preview' && <span className="field__hint">Shows the published version</span>}
          </div>
          {tab === 'preview' ? (
            <div className="fb-preview">
              {book.status === 'live' ? (
                <iframe
                  key={previewKey}
                  src={`${embedUrl(book.id)}?preview=${previewKey}`}
                  title={`Preview of ${book.title}`}
                  allow="fullscreen"
                />
              ) : (
                <EmptyState
                  title="Unpublished"
                  text="Publish the flipbook to preview it as visitors see it."
                />
              )}
            </div>
          ) : (
            <div className="card__body">
              <HotspotEditor
                pages={draft.pages}
                pageWidth={book.pageWidth}
                pageHeight={book.pageHeight}
                popupUrl={draft.popupUrl}
                onChange={(pages) => set('pages', pages)}
              />
            </div>
          )}
        </section>

        <div className="fb-side">
          <EmbedPanel book={book} />

          <section className="card" aria-labelledby="settings-title">
            <div className="card__head">
              <h2 className="card__title" id="settings-title">
                Settings
              </h2>
            </div>
            <div className="card__body fb-stack">
              <Field label="Title" error={titleError}>
                <input
                  className="input"
                  value={draft.title}
                  maxLength={120}
                  onChange={(e) => set('title', e.target.value)}
                />
              </Field>
              <Field label="Client" optional>
                <input
                  className="input"
                  value={draft.client}
                  maxLength={80}
                  onChange={(e) => set('client', e.target.value)}
                />
              </Field>
              <div className="fb-two">
                <Field label="Accent colour" hint="Links and focus rings.">
                  <ColorInput value={draft.accent} onChange={(v) => set('accent', v)} />
                </Field>
                <Field label="Background" hint="Behind the pages.">
                  <ColorInput value={draft.stage} onChange={(v) => set('stage', v)} />
                </Field>
              </div>
              <Field
                label="Form popup URL"
                optional
                error={popupError}
                hint="Your GHL form’s embed link. Opens from “Form popup” areas."
              >
                <input
                  className="input input--mono"
                  type="url"
                  inputMode="url"
                  placeholder="https://api.leadconnectorhq.com/widget/form/…"
                  value={draft.popupUrl}
                  onChange={(e) => set('popupUrl', e.target.value.trim())}
                />
              </Field>
              <label className="switch">
                <input
                  type="checkbox"
                  checked={draft.allowDownload}
                  disabled={!book.pdfUrl}
                  onChange={(e) => set('allowDownload', e.target.checked)}
                />
                Show a PDF download button
              </label>
              {!book.pdfUrl && (
                <p className="field__hint">
                  The original PDF wasn’t uploaded, so downloads aren’t available.
                </p>
              )}
            </div>
          </section>

          <section className="card" aria-labelledby="file-title">
            <div className="card__head">
              <h2 className="card__title" id="file-title">
                Source
              </h2>
            </div>
            <dl className="card__body fb-dl">
              <dt>File</dt>
              <dd>{book.pdfName}</dd>
              <dt>Size</dt>
              <dd className="num">{formatBytes(book.pdfBytes)}</dd>
              <dt>Page size</dt>
              <dd className="num">
                {book.pageWidth} × {book.pageHeight} pt
              </dd>
              <dt>Last saved</dt>
              <dd>{formatRelative(book.updatedAt?.toDate())}</dd>
            </dl>
            <div className="fb-danger">
              <Button variant="danger" size="sm" icon="trash" onClick={() => setConfirm('delete')}>
                Delete flipbook
              </Button>
            </div>
          </section>
        </div>
      </div>

      {dirty && (
        <div className="fb-savebar" role="region" aria-label="Unsaved changes">
          <p>
            You have unsaved changes.
            {areaProblems > 0 && (
              <span className="fb-savebar__warn">
                {' '}
                Fix {areaProblems} clickable {areaProblems === 1 ? 'area' : 'areas'} before saving.
              </span>
            )}
          </p>
          <div className="fb-actions">
            <Button variant="ghost" onClick={() => setDraft(base)} disabled={saving}>
              Discard
            </Button>
            <Button variant="primary" onClick={save} loading={saving} disabled={!canSave}>
              {book.status === 'live' ? 'Save and update embeds' : 'Save'}
            </Button>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirm === 'unpublish'}
        title="Unpublish this flipbook?"
        body="Every website embedding it will show “This flipbook isn’t available” until you publish it again. Nothing is deleted."
        confirmLabel="Unpublish"
        busy={working}
        onConfirm={() => setStatus('unpublished')}
        onClose={() => setConfirm(null)}
      />
      <ConfirmDialog
        open={confirm === 'delete'}
        title="Delete this flipbook?"
        body={`“${book.title}” and its ${book.pageCount} page images are removed for good, and embeds on client sites stop working. This can’t be undone.`}
        confirmLabel="Delete for good"
        danger
        busy={working}
        onConfirm={remove}
        onClose={() => setConfirm(null)}
      />
    </div>
  );
}

function ColorInput({
  value,
  onChange,
  ...rest
}: {
  value: string;
  onChange: (v: string) => void;
  id?: string;
}) {
  const [text, setText] = useState(value);
  const [prev, setPrev] = useState(value);
  if (value !== prev) {
    setPrev(value);
    setText(value);
  }
  return (
    <div className="color-input">
      <input type="color" value={value} onChange={(e) => onChange(e.target.value)} aria-label="Pick colour" />
      <input
        className="input input--mono"
        value={text}
        maxLength={7}
        onChange={(e) => {
          setText(e.target.value);
          if (/^#[0-9a-f]{6}$/i.test(e.target.value)) onChange(e.target.value.toLowerCase());
        }}
        {...rest}
      />
    </div>
  );
}
