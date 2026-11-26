export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading">
      <div className="skeleton mb-4 h-[3.6rem] border border-rule-strong" />
      <div className="space-y-px border border-rule-strong">
        {Array.from({ length: 9 }, (_, i) => (
          <div key={i} className="skeleton h-10" style={{ animationDelay: `${i * 60}ms` }} />
        ))}
      </div>
    </div>
  );
}
