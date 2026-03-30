export function SkeletonCard() {
  return (
    <article className="skeleton-card" aria-hidden="true">
      <div className="skeleton skeleton-image" />
      <div className="skeleton skeleton-line w-full" />
      <div className="skeleton skeleton-line w-80" />
      <div className="skeleton skeleton-line w-60" />
    </article>
  );
}

export function SkeletonProjectGrid({ count = 3 }) {
  return (
    <div className="project-grid">
      {Array.from({ length: count }).map((_, i) => (
        <SkeletonCard key={i} />
      ))}
    </div>
  );
}

export function SkeletonLeadCard() {
  return (
    <div className="skeleton-lead" aria-hidden="true">
      <div className="skeleton skeleton-line w-32" />
      <div className="skeleton skeleton-line w-24" />
      <div className="skeleton skeleton-line w-full" />
      <div className="skeleton skeleton-line w-48" />
    </div>
  );
}

export function SkeletonLeadList({ count = 5 }) {
  return (
    <div className="lead-list">
      {Array.from({ length: count }).map((_, i) => (
        <SkeletonLeadCard key={i} />
      ))}
    </div>
  );
}
