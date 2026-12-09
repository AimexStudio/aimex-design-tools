import { useState } from 'react';
import { NavLink, Outlet, ScrollRestoration } from 'react-router-dom';
import { Icon } from '@/components/Icon';
import { Button } from '@/components/Button';
import { useAuth, useUser } from '@/lib/auth';
import { tools } from './registry';
import './shell.css';

export function Shell() {
  const user = useUser();
  const { signOut } = useAuth();
  const [open, setOpen] = useState(false);

  const initials = (user.displayName ?? user.email ?? '?')
    .split(/[\s@.]+/)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase())
    .join('');

  return (
    <div className="shell" data-open={open}>
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <header className="shell__topbar">
        <Button
          variant="ghost"
          iconOnly
          icon="menu"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-controls="sidebar"
        >
          Menu
        </Button>
        <Wordmark />
      </header>

      <aside className="shell__sidebar" id="sidebar">
        <div className="shell__brand">
          <Wordmark />
        </div>
        <nav className="shell__nav" aria-label="Main" onClick={() => setOpen(false)}>
          <NavLink to="/" end className="shell__link">
            <Icon name="home" /> Overview
          </NavLink>
          <p className="shell__section">Tools</p>
          {tools.map((t) => (
            <NavLink key={t.id} to={t.path} className="shell__link">
              <Icon name={t.icon} /> {t.name}
            </NavLink>
          ))}
        </nav>
        <div className="shell__user">
          {user.photoURL ? (
            <img
              src={user.photoURL}
              alt=""
              width={32}
              height={32}
              className="shell__avatar"
              referrerPolicy="no-referrer"
            />
          ) : (
            <span className="shell__avatar shell__avatar--initials" aria-hidden>
              {initials}
            </span>
          )}
          <div className="shell__who">
            <span className="shell__name">{user.displayName ?? 'Team member'}</span>
            <span className="shell__email">{user.email}</span>
          </div>
          <Button variant="ghost" size="sm" iconOnly icon="logout" onClick={signOut} title="Sign out">
            Sign out
          </Button>
        </div>
      </aside>
      <div className="shell__scrim" onClick={() => setOpen(false)} aria-hidden />

      <main className="shell__main" id="main" tabIndex={-1}>
        <Outlet />
      </main>
      <ScrollRestoration />
    </div>
  );
}

export function Wordmark() {
  return (
    <span className="wordmark">
      <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden>
        <rect width="20" height="20" rx="5" fill="var(--text)" />
        <path
          d="M5.5 14.5 10 5l4.5 9.5M7.3 11h5.4"
          stroke="var(--bg)"
          strokeWidth="1.8"
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span>
        Aimex <span className="wordmark__light">Design Tools</span>
      </span>
    </span>
  );
}
