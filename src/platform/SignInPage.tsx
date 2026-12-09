import { useState } from 'react';
import { useAuth } from '@/lib/auth';
import { env } from '@/lib/env';
import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { Wordmark } from './Shell';
import './signin.css';

export function SignInPage() {
  const { state, signIn } = useAuth();
  const [busy, setBusy] = useState(false);
  const error = state.status === 'signed-out' ? state.error : undefined;

  async function go() {
    setBusy(true);
    await signIn();
    setBusy(false);
  }

  return (
    <main className="signin">
      <div className="signin__panel">
        <Wordmark />
        <h1 className="signin__title">Sign in to the studio's tools</h1>
        <p className="signin__text">
          For the AIMEX Studio team. Use your @{env.allowedDomain} Google account.
        </p>
        {error && (
          <div className="notice notice--danger" role="alert">
            <Icon name="alert" />
            <span>{error}</span>
          </div>
        )}
        <Button variant="primary" onClick={go} loading={busy} className="signin__btn">
          {!busy && <GoogleMark />}
          Continue with Google
        </Button>
      </div>
    </main>
  );
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 18 18" width="16" height="16" aria-hidden>
      <path
        fill="#fff"
        d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.62z"
      />
      <path
        fill="#fff"
        opacity=".85"
        d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.84.86-3.04.86-2.34 0-4.33-1.58-5.04-3.7H.96v2.33A9 9 0 0 0 9 18z"
      />
      <path fill="#fff" opacity=".7" d="M3.96 10.72a5.4 5.4 0 0 1 0-3.44V4.95H.96a9 9 0 0 0 0 8.1z" />
      <path
        fill="#fff"
        opacity=".85"
        d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.58A9 9 0 0 0 .96 4.95l3 2.33C4.67 5.16 6.66 3.58 9 3.58z"
      />
    </svg>
  );
}
