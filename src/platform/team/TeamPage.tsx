import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Button } from '@/components/Button';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { Field } from '@/components/Field';
import { useToast } from '@/components/Toast';
import { useIsAdmin, useUser } from '@/lib/auth';
import { env } from '@/lib/env';
import { formatRelative } from '@/lib/format';
import {
  addMember,
  isOwnerEmail,
  isValidEmail,
  memberExists,
  removeMember,
  setRole,
  watchMembers,
  type Member,
  type Role,
} from '@/lib/members';
import './team.css';

type Load = { status: 'loading' } | { status: 'error'; error: string } | { status: 'ready'; data: Member[] };

export function TeamPage() {
  const admin = useIsAdmin();
  if (!admin) {
    return (
      <div className="page">
        <div className="page__head">
          <h1 className="page__title">Team access</h1>
        </div>
        <div className="card tm-empty">
          Only admins can manage who has access. Ask Gerald if someone needs adding.
        </div>
      </div>
    );
  }
  return <TeamAdmin />;
}

function TeamAdmin() {
  const me = useUser();
  const toast = useToast();
  const [state, setState] = useState<Load>({ status: 'loading' });
  const [removing, setRemoving] = useState<Member | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(
    () =>
      watchMembers(
        (data) => setState({ status: 'ready', data }),
        () =>
          setState({
            status: 'error',
            error: 'Could not load the team list. Check your connection and refresh.',
          }),
      ),
    [],
  );

  const counts = useMemo(() => {
    const d = state.status === 'ready' ? state.data : [];
    return { total: d.length, admins: d.filter((m) => m.role === 'admin' || isOwnerEmail(m.email)).length };
  }, [state]);

  async function changeRole(m: Member, role: Role) {
    try {
      await setRole(m.email, role);
      toast(`${m.name || m.email} is now ${role === 'admin' ? 'an admin' : 'a member'}`);
    } catch {
      toast('Could not change the role. Try again.', 'error');
    }
  }

  async function remove() {
    if (!removing) return;
    setBusy(true);
    try {
      await removeMember(removing.email);
      toast(`${removing.name || removing.email} no longer has access`);
    } catch {
      toast('Could not remove them. Try again.', 'error');
    } finally {
      setBusy(false);
      setRemoving(null);
    }
  }

  return (
    <div className="page">
      <div className="page__head">
        <div>
          <h1 className="page__title">Team access</h1>
          <p className="page__lede">
            Only people on this list can sign in. Removing someone ends their access straight away. Their
            flipbooks and suggestions stay.
          </p>
        </div>
      </div>

      <AddMemberForm />

      <section className="tm-section" aria-labelledby="tm-list-title">
        <div className="tm-listhead">
          <h2 className="tm-h" id="tm-list-title">
            People with access
          </h2>
          {state.status === 'ready' && (
            <span className="tm-count num">
              {counts.total} {counts.total === 1 ? 'person' : 'people'}, {counts.admins}{' '}
              {counts.admins === 1 ? 'admin' : 'admins'}
            </span>
          )}
        </div>

        {state.status === 'error' && (
          <div className="notice notice--danger" role="alert">
            {state.error}
          </div>
        )}
        {state.status === 'loading' && (
          <div className="card" aria-busy="true" aria-label="Loading the team">
            {Array.from({ length: 3 }, (_, i) => (
              <div key={i} className="tm-skel">
                <div className="skeleton" style={{ width: 32, height: 32, borderRadius: 999 }} />
                <div className="skeleton" style={{ width: '30%', height: 14 }} />
              </div>
            ))}
          </div>
        )}
        {state.status === 'ready' && (
          <div className="card table-wrap">
            <table className="table tm-table">
              <thead>
                <tr>
                  <th scope="col">Person</th>
                  <th scope="col">Role</th>
                  <th scope="col" className="tm-col-seen">
                    Last signed in
                  </th>
                  <th scope="col" className="tm-col-by">
                    Added by
                  </th>
                  <th scope="col">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {state.data.map((m) => {
                  const owner = isOwnerEmail(m.email);
                  const self = m.email === me.email?.toLowerCase();
                  return (
                    <tr key={m.email}>
                      <td>
                        <div className="tm-person">
                          {m.photoURL ? (
                            <img
                              src={m.photoURL}
                              alt=""
                              width={32}
                              height={32}
                              referrerPolicy="no-referrer"
                            />
                          ) : (
                            <span className="tm-initials" aria-hidden>
                              {(m.name || m.email).slice(0, 1).toUpperCase()}
                            </span>
                          )}
                          <div>
                            <span className="tm-name">
                              {m.name || 'Not signed in yet'}
                              {self && <span className="tm-you"> (you)</span>}
                            </span>
                            <span className="tm-email">{m.email}</span>
                          </div>
                        </div>
                      </td>
                      <td>
                        {owner ? (
                          <span className="tm-fixed">Owner</span>
                        ) : (
                          <>
                            <label className="sr-only" htmlFor={`role-${m.email}`}>
                              Role for {m.email}
                            </label>
                            <select
                              id={`role-${m.email}`}
                              className="select tm-select"
                              value={m.role}
                              disabled={self}
                              onChange={(e) => changeRole(m, e.target.value as Role)}
                            >
                              <option value="member">Member</option>
                              <option value="admin">Admin</option>
                            </select>
                          </>
                        )}
                      </td>
                      <td className="tm-col-seen fb-muted">
                        {m.lastSignInAt ? formatRelative(m.lastSignInAt.toDate()) : 'Never'}
                      </td>
                      <td className="tm-col-by fb-muted">{m.addedBy.name || m.addedBy.email}</td>
                      <td className="tm-actions">
                        {!owner && !self && (
                          <Button variant="ghost" size="sm" onClick={() => setRemoving(m)}>
                            Remove
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="field__hint tm-foot">
          Admins can add and remove people and set the status of suggestions. The owner (
          {env.ownerEmails.join(', ')}) can’t be removed or demoted, so the platform can never be locked.
        </p>
      </section>

      <ConfirmDialog
        open={!!removing}
        title={`Remove ${removing?.name || removing?.email || ''}?`}
        body="They lose access immediately, including any tab they have open. Their flipbooks and suggestions stay. You can add them again at any time."
        confirmLabel="Remove access"
        danger
        busy={busy}
        onConfirm={remove}
        onClose={() => setRemoving(null)}
      />
    </div>
  );
}

function AddMemberForm() {
  const me = useUser();
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [role, setRoleValue] = useState<Role>('member');
  const [outsideOk, setOutsideOk] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const clean = email.trim().toLowerCase();
  const outside = isValidEmail(clean) && !clean.endsWith('@' + env.allowedDomain);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!isValidEmail(clean))
      return setError('Enter their full email address, e.g. name@' + env.allowedDomain);
    if (outside && !outsideOk)
      return setError(`Tick the box to confirm adding someone outside @${env.allowedDomain}.`);
    setBusy(true);
    setError('');
    try {
      if (await memberExists(clean)) {
        setError(`${clean} is already on the team.`);
        return;
      }
      await addMember(clean, role, me);
      toast(`${clean} added. They can sign in with Google now`);
      setEmail('');
      setRoleValue('member');
      setOutsideOk(false);
    } catch {
      setError('Could not add them. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="card tm-add" onSubmit={submit} noValidate aria-labelledby="tm-add-title">
      <h2 className="tm-h" id="tm-add-title">
        Add someone
      </h2>
      <div className="tm-addrow">
        <Field label="Google account email" error={error || undefined}>
          <input
            className="input"
            type="email"
            inputMode="email"
            autoComplete="off"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setError('');
            }}
            placeholder={`name@${env.allowedDomain}`}
          />
        </Field>
        <Field label="Role">
          <select className="select" value={role} onChange={(e) => setRoleValue(e.target.value as Role)}>
            <option value="member">Member: uses the tools</option>
            <option value="admin">Admin: also manages access</option>
          </select>
        </Field>
        <Button type="submit" variant="primary" loading={busy} className="tm-addbtn">
          Add to team
        </Button>
      </div>
      {outside && (
        <label className="switch tm-outside">
          <input type="checkbox" checked={outsideOk} onChange={(e) => setOutsideOk(e.target.checked)} />
          {clean} is outside @{env.allowedDomain}. I want to give them access, e.g. a freelancer.
        </label>
      )}
    </form>
  );
}
