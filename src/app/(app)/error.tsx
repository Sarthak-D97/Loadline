"use client";

import { Empty } from "@/components/ui";

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <Empty title="Something went wrong loading this page" action={<button type="button" className="btn" onClick={reset}>Try again</button>}>
      Nothing was changed. If it keeps happening, tell your admin what you were doing.
    </Empty>
  );
}
