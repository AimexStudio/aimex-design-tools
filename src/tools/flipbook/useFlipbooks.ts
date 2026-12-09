import { useEffect, useState } from 'react';
import { watchFlipbook, watchFlipbooks } from './api';
import type { Flipbook } from './types';

type Load<T> = { status: 'loading' } | { status: 'error'; error: string } | { status: 'ready'; data: T };

const friendly = (e: Error) =>
  /permission/i.test(e.message)
    ? 'You do not have access to flipbooks. Sign in with your AIMEX Studio account.'
    : 'Could not load flipbooks. Check your connection and refresh.';

export function useFlipbooks(max?: number): Load<Flipbook[]> {
  const [state, setState] = useState<Load<Flipbook[]>>({ status: 'loading' });
  useEffect(
    () =>
      watchFlipbooks(
        (data) => setState({ status: 'ready', data }),
        (e) => setState({ status: 'error', error: friendly(e) }),
        max,
      ),
    [max],
  );
  return state;
}

export function useFlipbook(id: string): Load<Flipbook | null> {
  const [state, setState] = useState<Load<Flipbook | null>>({ status: 'loading' });
  useEffect(
    () =>
      watchFlipbook(
        id,
        (data) => setState({ status: 'ready', data }),
        (e) => setState({ status: 'error', error: friendly(e) }),
      ),
    [id],
  );
  return state;
}
