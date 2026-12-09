import type { ReactNode } from 'react';

export function EmptyState({
  title,
  text,
  action,
  art,
}: {
  title: string;
  text: string;
  action?: ReactNode;
  art?: ReactNode;
}) {
  return (
    <div className="empty">
      {art && <div className="empty__art">{art}</div>}
      <h2 className="empty__title">{title}</h2>
      <p className="empty__text">{text}</p>
      {action}
    </div>
  );
}
