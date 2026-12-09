import { Link } from 'react-router-dom';
import { EmptyState } from '@/components/EmptyState';

export function NotFound() {
  return (
    <div className="page">
      <div className="card">
        <EmptyState
          title="Page not found"
          text="This address doesn’t match any tool. It may have moved."
          action={
            <Link className="btn" to="/">
              Go to overview
            </Link>
          }
        />
      </div>
    </div>
  );
}
