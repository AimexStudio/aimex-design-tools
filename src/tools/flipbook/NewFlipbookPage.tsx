import { useEffect, useRef, useState, type DragEvent, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '@/components/Button';
import { Field } from '@/components/Field';
import { Icon } from '@/components/Icon';
import { useToast } from '@/components/Toast';
import { useUser } from '@/lib/auth';
import { formatBytes } from '@/lib/format';
import { createFlipbook, validatePdf, type CreateStage } from './api';
import { ConvertError } from './errors';
import './flipbook.css';

function titleFromFile(name: string) {
  return name
    .replace(/\.pdf$/i, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export default function NewFlipbookPage() {
  const user = useUser();
  const navigate = useNavigate();
  const toast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState('');
  const [title, setTitle] = useState('');
  const [titleError, setTitleError] = useState('');
  const [client, setClient] = useState('');
  const [offerPdf, setOfferPdf] = useState(true);
  const [dragging, setDragging] = useState(false);
  const [stage, setStage] = useState<CreateStage | null>(null);
  const [error, setError] = useState('');

  const busy = stage !== null;

  useEffect(() => {
    if (!busy) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [busy]);

  function pick(f: File | undefined) {
    if (!f) return;
    const err = validatePdf(f);
    setFileError(err ?? '');
    if (err) return;
    setFile(f);
    setError('');
    if (!title) setTitle(titleFromFile(f.name));
  }

  function onDrop(e: DragEvent) {
    e.preventDefault();
    setDragging(false);
    pick(e.dataTransfer.files[0]);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!file) return setFileError('Choose a PDF to convert.');
    if (!title.trim()) return setTitleError('Give the flipbook a title. The client’s visitors see it.');
    setTitleError('');
    setError('');
    setStage({ step: 'rendering', done: 0, total: 1 });
    try {
      const id = await createFlipbook({ file, title, client, uploadPdf: offerPdf }, user, setStage);
      toast('Flipbook created and live');
      navigate(`/flipbooks/${id}`, { replace: true });
    } catch (err) {
      console.error(err);
      setStage(null);
      setError(
        err instanceof ConvertError
          ? err.message
          : 'Something went wrong while uploading. Nothing was published. Try again.',
      );
    }
  }

  return (
    <div className="page">
      <nav className="page__crumbs" aria-label="Breadcrumb">
        <Link to="/flipbooks">PDF Flipbooks</Link>
        <span aria-hidden>/</span>
        <span aria-current="page">New</span>
      </nav>
      <div className="page__head">
        <div>
          <h1 className="page__title">New flipbook</h1>
          <p className="page__lede">
            The PDF is converted in this browser tab, then uploaded. Keep the tab open until it finishes.
          </p>
        </div>
      </div>

      {busy ? (
        <Progress stage={stage} file={file} />
      ) : (
        <form className="fb-new" onSubmit={submit} noValidate>
          <div
            className="fb-drop"
            data-dragging={dragging}
            data-has-file={!!file}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
          >
            <input
              ref={input}
              type="file"
              accept="application/pdf,.pdf"
              className="sr-only"
              id="pdf"
              onChange={(e) => pick(e.target.files?.[0])}
              aria-describedby={fileError ? 'pdf-err' : 'pdf-hint'}
            />
            {file ? (
              <div className="fb-file">
                <span className="fb-file__icon">
                  <Icon name="page" size={20} />
                </span>
                <div>
                  <p className="fb-file__name">{file.name}</p>
                  <p className="fb-file__meta num">{formatBytes(file.size)}</p>
                </div>
                <Button size="sm" onClick={() => input.current?.click()}>
                  Replace
                </Button>
              </div>
            ) : (
              <>
                <span className="fb-drop__icon">
                  <Icon name="upload" size={22} />
                </span>
                <p className="fb-drop__title">Drop a PDF here</p>
                <p className="fb-drop__hint" id="pdf-hint">
                  Up to 100 MB and 200 pages. Pages are rendered at print-sharp resolution.
                </p>
                <Button onClick={() => input.current?.click()}>Choose a file</Button>
              </>
            )}
            {fileError && (
              <p className="field__error" id="pdf-err" role="alert">
                {fileError}
              </p>
            )}
          </div>

          <div className="fb-new__fields">
            <Field label="Title" hint="Shown to visitors as the flipbook’s name." error={titleError}>
              <input
                className="input"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={120}
                autoComplete="off"
                required
              />
            </Field>
            <Field label="Client" optional hint="For finding it later in the library.">
              <input
                className="input"
                value={client}
                onChange={(e) => setClient(e.target.value)}
                maxLength={80}
                autoComplete="organization"
              />
            </Field>
            <label className="switch">
              <input type="checkbox" checked={offerPdf} onChange={(e) => setOfferPdf(e.target.checked)} />
              Let visitors download the original PDF
            </label>
            {error && (
              <div className="notice notice--danger" role="alert">
                <Icon name="alert" />
                {error}
              </div>
            )}
            <div className="fb-new__actions">
              <Button type="submit" variant="primary" icon="book" disabled={!file}>
                Create flipbook
              </Button>
              <Link to="/flipbooks" className="btn btn--ghost">
                Cancel
              </Link>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}

function Progress({ stage, file }: { stage: CreateStage | null; file: File | null }) {
  if (!stage) return null;
  const steps = [
    { key: 'rendering', label: 'Rendering pages' },
    { key: 'uploading', label: 'Uploading' },
    { key: 'publishing', label: 'Publishing' },
  ] as const;
  const idx = steps.findIndex((s) => s.key === stage.step);
  const pct =
    stage.step === 'publishing' ? 100 : stage.total ? Math.round((stage.done / stage.total) * 100) : 0;
  return (
    <div className="card fb-progress" role="status" aria-live="polite">
      <p className="fb-progress__file">{file?.name}</p>
      <ol className="fb-steps">
        {steps.map((s, i) => (
          <li key={s.key} data-state={i < idx ? 'done' : i === idx ? 'active' : 'todo'}>
            <span className="fb-steps__dot">{i < idx ? <Icon name="check" size={12} /> : i + 1}</span>
            {s.label}
            {i === idx && stage.step !== 'publishing' && (
              <span className="fb-steps__count num">
                {stage.done} / {stage.total}
              </span>
            )}
          </li>
        ))}
      </ol>
      <div className="fb-bar" aria-hidden>
        <span style={{ transform: `scaleX(${pct / 100})` }} />
      </div>
      <p className="fb-progress__note">Keep this tab open. Large PDFs take a minute or two.</p>
    </div>
  );
}
