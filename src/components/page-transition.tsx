"use client";

import { usePathname } from "next/navigation";
import { ViewTransition } from "react";

// Keyed by path, so every page change settles in, including between pages in the same section
// (Load to Tasks). Filter changes keep the path and stay still.
export function PageTransition({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  return (
    <ViewTransition key={path} enter="page" exit="page" default="none">
      <div>{children}</div>
    </ViewTransition>
  );
}
