import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ButtonLink } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { Icon } from '@/components/Icon';
import { formatRelative } from '@/lib/format';
import { useFlipbooks } from './useFlipbooks';
import { StatusBadge } from './StatusBadge';
import { BookArt } from './BookArt';
import './flipbook.css';

export default function FlipbookListPage() {
  const state = useFlipbooks();
  const [q, setQ] = useState('');
  const navigate = useNavigate();

  const rows = useMemo(() => {
    if (state.status !== 'ready') return [];
    const s = q.trim().toLowerCase();
    return s
      ? state.data.filter((b) => `${b.title} ${b.client} ${b.createdBy.name}`.toLowerCase().includes(s))
      : state.data;
  }, [state, q]);

  const hasAny = state.status === 'ready' && state.data.length > 0;

  return (
    <div className="page">
      <div className="page__head">
        <div>
          <h1 className="page__title">PDF Flipbooks</h1>
          <p className="page__lede">
            Upload a PDF, add clickable areas, and copy the embed code into the client's website.
          </p>
        </div>
        {hasAny && (
          <ButtonLink to="new" variant="primary" icon="plus">
            New flipbook
          </ButtonLink>
        )}
      </div>

      {state.status === 'error' && (
        <div className="notice notice--danger" role="alert">
          <Icon name="alert" />
          {state.error}
        </div>
      )}

      {state.status === 'loading' && <ListSkeleton />}

      {state.status === 'ready' && !hasAny && (
        <div className="card">
          <EmptyState
            art={<BookArt />}
            title="No flipbooks yet"
            text="Upload a brochure, catalogue or report as a PDF. It is converted in your browser and ready to embed in about a minute."
            action={
              <ButtonLink to="new" variant="primary" icon="upload">
                Upload a PDF
              </ButtonLink>
            }
          />
        </div>
      )}

      {hasAny && (
        <div className="card">
          <div className="fb-toolbar">
            <label className="fb-search">
              <Icon name="search" />
              <span className="sr-only">Search flipbooks</span>
              <input
                className="input"
                type="search"
                placeholder="Search by title, client or owner"
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </label>
            <span className="fb-count num">
              {rows.length} of {state.status === 'ready' ? state.data.length : 0}
            </span>
          </div>
          {rows.length === 0 ? (
            <p className="fb-nomatch">No flipbooks match “{q}”.</p>
          ) : (
            <div className="table-wrap">
              <table className="table fb-table">
                <thead>
                  <tr>
                    <th scope="col">Flipbook</th>
                    <th scope="col" className="num">
                      Pages
                    </th>
                    <th scope="col">Status</th>
                    <th scope="col" className="fb-col-owner">
                      Created by
                    </th>
                    <th scope="col" className="fb-col-updated">
                      Updated
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((b) => (
                    <tr key={b.id} onClick={() => navigate(b.id)} className="fb-row">
                      <td>
                        <div className="fb-titlecell">
                          {b.pages[0] ? (
                            <img
                              src={b.pages[0].thumb}
                              alt=""
                              width={36}
                              height={Math.round((36 * b.pageHeight) / b.pageWidth)}
                              loading="lazy"
                              className="fb-cover"
                            />
                          ) : (
                            <span className="fb-cover" />
                          )}
                          <div>
                            <Link to={b.id} className="fb-title" onClick={(e) => e.stopPropagation()}>
                              {b.title}
                            </Link>
                            <span className="fb-client">{b.client || 'No client set'}</span>
                          </div>
                        </div>
                      </td>
                      <td className="num">{b.pageCount}</td>
                      <td>
                        <StatusBadge status={b.status} />
                      </td>
                      <td className="fb-col-owner">{b.createdBy.name || b.createdBy.email}</td>
                      <td className="fb-muted fb-col-updated">{formatRelative(b.updatedAt?.toDate())}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function ListSkeleton() {
  return (
    <div className="card" aria-busy="true" aria-label="Loading flipbooks">
      {Array.from({ length: 5 }, (_, i) => (
        <div key={i} className="fb-skel-row">
          <div className="skeleton" style={{ width: 36, height: 50 }} />
          <div style={{ flex: 1, display: 'grid', gap: 6 }}>
            <div className="skeleton" style={{ width: '40%', height: 14 }} />
            <div className="skeleton" style={{ width: '22%', height: 12 }} />
          </div>
          <div className="skeleton" style={{ width: 60, height: 20, borderRadius: 999 }} />
        </div>
      ))}
    </div>
  );
}
