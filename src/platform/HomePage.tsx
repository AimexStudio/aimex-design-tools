import { Link } from 'react-router-dom';
import { Icon } from '@/components/Icon';
import { useUser } from '@/lib/auth';
import { formatRelative } from '@/lib/format';
import { useFlipbooks } from '@/tools/flipbook/useFlipbooks';
import { StatusBadge } from '@/tools/flipbook/StatusBadge';
import { tools } from './registry';
import './home.css';

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}

export function HomePage() {
  const user = useUser();
  const first = (user.displayName ?? '').split(' ')[0];
  const recent = useFlipbooks(6);

  return (
    <div className="page">
      <div className="page__head">
        <div>
          <h1 className="page__title">
            {greeting()}
            {first ? `, ${first}` : ''}
          </h1>
          <p className="page__lede">
            Studio tools for producing client deliverables. Pick a tool, or carry on with recent work.
          </p>
        </div>
      </div>

      <section aria-labelledby="tools-h" className="home__section">
        <h2 className="home__h" id="tools-h">
          Tools
        </h2>
        <ul className="home__tools">
          {tools.map((t) => (
            <li key={t.id}>
              <Link to={t.path} className="home__tool">
                <span className="home__toolicon">
                  <Icon name={t.icon} size={20} />
                </span>
                <span className="home__tooltext">
                  <span className="home__toolname">{t.name}</span>
                  <span className="home__toolsum">{t.summary}</span>
                </span>
                <Icon name="arrowLeft" />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="recent-h" className="home__section">
        <h2 className="home__h" id="recent-h">
          Recent flipbooks
        </h2>
        <div className="card">
          {recent.status === 'loading' && (
            <div className="home__recent" aria-busy="true">
              {Array.from({ length: 3 }, (_, i) => (
                <div key={i} className="skeleton" style={{ height: 44, margin: '8px 16px' }} />
              ))}
            </div>
          )}
          {recent.status === 'error' && <p className="home__empty">{recent.error}</p>}
          {recent.status === 'ready' && recent.data.length === 0 && (
            <p className="home__empty">
              Nothing yet. <Link to="/flipbooks/new">Upload your first PDF</Link>.
            </p>
          )}
          {recent.status === 'ready' && recent.data.length > 0 && (
            <ul className="home__recent">
              {recent.data.map((b) => (
                <li key={b.id}>
                  <Link to={`/flipbooks/${b.id}`} className="home__item">
                    {b.pages[0] && (
                      <img
                        src={b.pages[0].thumb}
                        alt=""
                        width={28}
                        height={Math.round((28 * b.pageHeight) / b.pageWidth)}
                        loading="lazy"
                      />
                    )}
                    <span className="home__itemtext">
                      <span className="home__itemtitle">{b.title}</span>
                      <span className="home__itemmeta">{b.client || 'No client set'}</span>
                    </span>
                    <StatusBadge status={b.status} />
                    <span className="home__itemtime">{formatRelative(b.updatedAt?.toDate())}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
