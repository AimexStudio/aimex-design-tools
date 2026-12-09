import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Button } from '@/components/Button';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { Field } from '@/components/Field';
import { Icon } from '@/components/Icon';
import { useToast } from '@/components/Toast';
import { useIsAdmin, useUser } from '@/lib/auth';
import { formatDate } from '@/lib/format';
import {
  addSuggestion,
  deleteSuggestion,
  LIMITS,
  OPEN_STATUSES,
  setStatus,
  STATUS_LABEL,
  toggleVote,
  watchSuggestions,
  type Suggestion,
  type SuggestionStatus,
} from './api';
import './suggestions.css';

type Load =
  { status: 'loading' } | { status: 'error'; error: string } | { status: 'ready'; data: Suggestion[] };
type View = 'open' | 'closed';

export function SuggestionsPage() {
  const user = useUser();
  const admin = useIsAdmin();
  const toast = useToast();
  const [state, setState] = useState<Load>({ status: 'loading' });
  const [view, setView] = useState<View>('open');
  const [confirmDelete, setConfirmDelete] = useState<Suggestion | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(
    () =>
      watchSuggestions(
        (data) => setState({ status: 'ready', data }),
        () =>
          setState({
            status: 'error',
            error: 'Could not load suggestions. Check your connection and refresh.',
          }),
      ),
    [],
  );

  const { open, closed } = useMemo(() => {
    const all = state.status === 'ready' ? state.data : [];
    const byVotes = (a: Suggestion, b: Suggestion) =>
      b.voteCount - a.voteCount || (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0);
    return {
      open: all.filter((s) => OPEN_STATUSES.includes(s.status)).sort(byVotes),
      closed: all.filter((s) => !OPEN_STATUSES.includes(s.status)),
    };
  }, [state]);
  const rows = view === 'open' ? open : closed;

  async function vote(s: Suggestion) {
    try {
      await toggleVote(s, user);
    } catch {
      toast('Your vote didn’t save. Try again.', 'error');
    }
  }

  async function remove() {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      await deleteSuggestion(confirmDelete.id);
      toast('Suggestion deleted');
    } catch {
      toast('Could not delete the suggestion. Try again.', 'error');
    } finally {
      setDeleting(false);
      setConfirmDelete(null);
    }
  }

  return (
    <div className="page">
      <div className="page__head">
        <div>
          <h1 className="page__title">Suggestions</h1>
          <p className="page__lede">
            Tell us which tool would save you time. Vote for the ideas you’d use too: the most-wanted ones get
            built first.
          </p>
        </div>
      </div>

      <div className="sg-layout">
        <SuggestionForm />

        <section aria-labelledby="sg-list-title">
          <div className="sg-listhead">
            <h2 className="sg-h" id="sg-list-title">
              {view === 'open' ? 'Open ideas' : 'Shipped and parked'}
            </h2>
            <div className="segmented" role="group" aria-label="Show">
              <button type="button" aria-pressed={view === 'open'} onClick={() => setView('open')}>
                Open <span className="num">({open.length})</span>
              </button>
              <button type="button" aria-pressed={view === 'closed'} onClick={() => setView('closed')}>
                Shipped and parked <span className="num">({closed.length})</span>
              </button>
            </div>
          </div>

          {state.status === 'loading' && (
            <div className="card" aria-busy="true" aria-label="Loading suggestions">
              {Array.from({ length: 3 }, (_, i) => (
                <div key={i} className="sg-skel">
                  <div className="skeleton" style={{ width: 48, height: 56 }} />
                  <div style={{ flex: 1, display: 'grid', gap: 8 }}>
                    <div className="skeleton" style={{ width: '45%', height: 16 }} />
                    <div className="skeleton" style={{ width: '80%', height: 12 }} />
                  </div>
                </div>
              ))}
            </div>
          )}
          {state.status === 'error' && (
            <div className="notice notice--danger" role="alert">
              {state.error}
            </div>
          )}
          {state.status === 'ready' && rows.length === 0 && (
            <div className="card sg-empty">
              {view === 'open'
                ? 'No open ideas yet. Be the first: what slows you down that a tool could fix?'
                : 'Nothing shipped or parked yet.'}
            </div>
          )}
          {state.status === 'ready' && rows.length > 0 && (
            <ul className="card sg-list">
              {rows.map((s) => (
                <SuggestionRow
                  key={s.id}
                  s={s}
                  voted={s.voters.includes(user.uid)}
                  canDelete={admin || s.createdBy.uid === user.uid}
                  admin={admin}
                  onVote={() => vote(s)}
                  onDelete={() => setConfirmDelete(s)}
                />
              ))}
            </ul>
          )}
        </section>
      </div>

      <ConfirmDialog
        open={!!confirmDelete}
        title="Delete this suggestion?"
        body={`“${confirmDelete?.title ?? ''}” and its votes are removed for good.`}
        confirmLabel="Delete"
        danger
        busy={deleting}
        onConfirm={remove}
        onClose={() => setConfirmDelete(null)}
      />
    </div>
  );
}

function SuggestionForm() {
  const user = useUser();
  const toast = useToast();
  const [title, setTitle] = useState('');
  const [details, setDetails] = useState('');
  const [errors, setErrors] = useState<{ title?: string; details?: string }>({});
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const next = {
      title: title.trim().length < 4 ? 'Name the tool in a few words.' : undefined,
      details:
        details.trim().length < 10
          ? 'Add a sentence on what it would do, so the team can picture it.'
          : undefined,
    };
    setErrors(next);
    if (next.title || next.details) return;
    setBusy(true);
    try {
      await addSuggestion(user, title, details);
      setTitle('');
      setDetails('');
      toast('Thanks. Your suggestion is on the list');
    } catch {
      toast('Your suggestion didn’t save. Try again.', 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="card sg-form" onSubmit={submit} noValidate aria-labelledby="sg-form-title">
      <h2 className="sg-h" id="sg-form-title">
        Suggest a tool
      </h2>
      <Field label="What tool do you need?" error={errors.title}>
        <input
          className="input"
          value={title}
          maxLength={LIMITS.title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="e.g. Resize one social post into every platform size"
          autoComplete="off"
        />
      </Field>
      <Field
        label="What would it do, and what would it save you?"
        hint={`${details.length} / ${LIMITS.details}`}
        error={errors.details}
      >
        <textarea
          className="input sg-textarea"
          value={details}
          maxLength={LIMITS.details}
          rows={5}
          onChange={(e) => setDetails(e.target.value)}
          placeholder="Today I export each size by hand in Canva for every client campaign. A tool that takes one design and outputs all sizes would save about an hour a week."
        />
      </Field>
      <Button type="submit" variant="primary" loading={busy}>
        Add suggestion
      </Button>
    </form>
  );
}

function SuggestionRow({
  s,
  voted,
  canDelete,
  admin,
  onVote,
  onDelete,
}: {
  s: Suggestion;
  voted: boolean;
  canDelete: boolean;
  admin: boolean;
  onVote: () => void;
  onDelete: () => void;
}) {
  const open = OPEN_STATUSES.includes(s.status);
  return (
    <li className="sg-row">
      <button
        type="button"
        className="sg-vote"
        aria-pressed={voted}
        onClick={onVote}
        disabled={!open}
        aria-label={`${voted ? 'Remove your vote for' : 'Vote for'} ${s.title}. ${s.voteCount} ${s.voteCount === 1 ? 'vote' : 'votes'}`}
      >
        <Icon name="arrowUp" />
        <span className="num">{s.voteCount}</span>
      </button>
      <div className="sg-body">
        <h3 className="sg-title">{s.title}</h3>
        <p className="sg-details">{s.details}</p>
        <dl className="sg-meta">
          <div>
            <dt>Status</dt>
            <dd className={`sg-status sg-status--${s.status}`}>{STATUS_LABEL[s.status]}</dd>
          </div>
          <div>
            <dt>Suggested by</dt>
            <dd>{s.createdBy.name || s.createdBy.email}</dd>
          </div>
          <div>
            <dt>Date</dt>
            <dd>{formatDate(s.createdAt?.toDate())}</dd>
          </div>
        </dl>
        {s.statusNote && <p className="sg-note">{s.statusNote}</p>}
        {(admin || canDelete) && (
          <div className="sg-actions">
            {admin && <StatusEditor s={s} />}
            {canDelete && (
              <Button variant="ghost" size="sm" icon="trash" onClick={onDelete}>
                Delete
              </Button>
            )}
          </div>
        )}
      </div>
    </li>
  );
}

/** Admins only (firestore.rules enforces it too): move an idea along and tell the team why. */
function StatusEditor({ s }: { s: Suggestion }) {
  const toast = useToast();
  const [status, setLocalStatus] = useState<SuggestionStatus>(s.status);
  const [note, setNote] = useState(s.statusNote);
  const [busy, setBusy] = useState(false);
  const dirty = status !== s.status || note.trim() !== s.statusNote;

  async function save() {
    setBusy(true);
    try {
      await setStatus(s.id, status, note);
      toast(`Marked as ${STATUS_LABEL[status].toLowerCase()}`);
    } catch {
      toast('Could not update the status. Try again.', 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="sg-admin">
      <label className="sr-only" htmlFor={`st-${s.id}`}>
        Status
      </label>
      <select
        id={`st-${s.id}`}
        className="select sg-select"
        value={status}
        onChange={(e) => setLocalStatus(e.target.value as SuggestionStatus)}
      >
        {(Object.keys(STATUS_LABEL) as SuggestionStatus[]).map((k) => (
          <option key={k} value={k}>
            {STATUS_LABEL[k]}
          </option>
        ))}
      </select>
      <label className="sr-only" htmlFor={`nt-${s.id}`}>
        Note to the team
      </label>
      <input
        id={`nt-${s.id}`}
        className="input sg-noteinput"
        value={note}
        maxLength={280}
        onChange={(e) => setNote(e.target.value)}
        placeholder="Note to the team (optional)"
      />
      <Button size="sm" variant="primary" onClick={save} disabled={!dirty} loading={busy}>
        Update
      </Button>
    </div>
  );
}
