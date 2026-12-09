import { ViewTransition } from "react";

// When the data lands, the skeleton fades off the real page instead of being swapped out.
// Its boxes match the real title block (70px, taller on phones), panel header and table rows,
// so the fade lines up with the page underneath.
export default function Loading() {
  return (
    <ViewTransition exit="skeleton-out" default="none">
      <div aria-busy="true" aria-label="Loading">
        <div className="skeleton mb-4 h-[8.25rem] border border-ink lg:h-[4.375rem]" />
        <div className="border border-rule-strong">
          <div className="h-[2.625rem] border-b border-rule-strong bg-sheet" />
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="skeleton h-[3.25rem] border-b border-rule last:border-b-0" style={{ animationDelay: `${i * 60}ms` }} />
          ))}
        </div>
      </div>
    </ViewTransition>
  );
}
