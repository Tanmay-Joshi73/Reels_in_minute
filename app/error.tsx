"use client";

import { useEffect } from "react";
import { RecoveryPage } from "@/src/components/site/RecoveryPage";

export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <RecoveryPage
      eyebrow="Something went wrong"
      title="We dropped a frame."
      action={
        <button
          type="button"
          onClick={() => retry()}
          className="inline-flex h-12 items-center rounded-full border border-line-strong px-6 text-[0.95rem] font-medium transition-colors hover:border-bone"
        >
          Try again
        </button>
      }
    >
      This page hit an error while loading. Try again, or reach us directly.
    </RecoveryPage>
  );
}
