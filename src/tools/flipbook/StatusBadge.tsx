import type { FlipbookStatus } from './types';

export function StatusBadge({ status }: { status: FlipbookStatus }) {
  return status === 'live' ? (
    <span className="badge badge--success">Live</span>
  ) : (
    <span className="badge badge--neutral">Unpublished</span>
  );
}
