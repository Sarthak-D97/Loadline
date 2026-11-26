"use client";

import { useEffect, useRef } from "react";

/**
 * On a narrow screen a chart scrolls sideways. This brings the current day or week next to the
 * pinned name column, so the first thing on screen is now, not the oldest column.
 */
export function ScrollNow() {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const scroller = ref.current?.closest<HTMLElement>("[data-scroller]");
    const now = scroller?.querySelector<HTMLElement>('[data-now="true"]');
    const pinned = scroller?.querySelector<HTMLElement>("[data-pinned]");
    if (!scroller || !now || scroller.scrollWidth <= scroller.clientWidth) return;
    const left = now.getBoundingClientRect().left - scroller.getBoundingClientRect().left + scroller.scrollLeft;
    scroller.scrollLeft = Math.max(0, left - (pinned?.offsetWidth ?? 0) - now.offsetWidth);
  }, []);
  return <span ref={ref} hidden />;
}
