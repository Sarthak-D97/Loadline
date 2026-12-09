"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

const reduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * One tooltip for the whole app. Any element with a `data-tip` attribute shows it on hover or
 * keyboard focus, placed above the element, growing toward the middle of the window and kept inside it. Fixed positioning, so a
 * scrolling table or chart never clips it.
 */
export function HoverTip() {
  const [tip, setTip] = useState<{ text: string; x: number; y: number; below: boolean; end: boolean } | null>(null);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let current: Element | null = null;
    const show = (e: Event) => {
      const el = (e.target as Element | null)?.closest?.("[data-tip]");
      if (!el || el === current) return;
      current = el;
      const r = el.getBoundingClientRect();
      const below = r.top < 64;
      // Grow away from the nearer window edge, so a tip on a chart cell never covers the totals column beside it.
      const end = r.left + r.width / 2 > window.innerWidth / 2;
      setTip({ text: el.getAttribute("data-tip") ?? "", x: end ? r.right : r.left, y: below ? r.bottom + 8 : r.top - 6, below, end });
    };
    const hide = (e: Event) => {
      const to = (e as MouseEvent).relatedTarget as Element | null;
      if (current && to && current.contains(to)) return;
      current = null;
      setTip(null);
    };
    const clear = () => {
      current = null;
      setTip(null);
    };
    document.addEventListener("pointerover", show);
    document.addEventListener("pointerout", hide);
    document.addEventListener("focusin", show);
    document.addEventListener("focusout", clear);
    window.addEventListener("scroll", clear, true);
    return () => {
      document.removeEventListener("pointerover", show);
      document.removeEventListener("pointerout", hide);
      document.removeEventListener("focusin", show);
      document.removeEventListener("focusout", clear);
      window.removeEventListener("scroll", clear, true);
    };
  }, []);

  // Keep the box inside the window once its width is known.
  useEffect(() => {
    const el = box.current;
    if (!el || !tip) return;
    const w = el.offsetWidth;
    const left = Math.max(8, Math.min(window.innerWidth - w - 8, tip.end ? tip.x - w : tip.x));
    el.style.left = `${left}px`;
  }, [tip]);

  if (!tip?.text) return null;
  return (
    <div
      ref={box}
      role="tooltip"
      className="tip"
      style={{ top: tip.y, left: tip.x, transform: tip.below ? "none" : "translateY(-100%)" }}
    >
      {tip.text}
    </div>
  );
}

/** Wraps content that should rise into view once, the first time it scrolls into sight. */
export function Reveal({ children, className = "", delay = 0, as: Tag = "div" }: { children: ReactNode; className?: string; delay?: number; as?: "div" | "section" | "li" | "figure" }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // Hidden only once script runs, so the page is complete without it.
    if (reduced() || el.getBoundingClientRect().top < window.innerHeight * 0.92) {
      el.dataset.shown = "true";
      return;
    }
    el.dataset.shown = "false";
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        el.dataset.shown = "true";
        io.disconnect();
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <Tag ref={ref as never} className={`reveal ${className}`} style={{ ["--reveal-delay" as string]: `${delay}ms` }}>
      {children}
    </Tag>
  );
}
