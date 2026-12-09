export function PageSkeleton() {
  return (
    <div className="page" aria-busy="true" aria-label="Loading">
      <div className="skeleton" style={{ width: 220, height: 28, marginBottom: 12 }} />
      <div className="skeleton" style={{ width: 360, height: 16, marginBottom: 32 }} />
      <div className="skeleton" style={{ height: 320, borderRadius: 12 }} />
    </div>
  );
}
