import type { FlipbookStatus } from './types';

/** Status as plain words: no pill, no dot. Unpublished reads quieter. */
export function StatusText({ status }: { status: FlipbookStatus }) {
  return status === 'live' ? <span>Published</span> : <span className="fb-muted">Unpublished</span>;
}
