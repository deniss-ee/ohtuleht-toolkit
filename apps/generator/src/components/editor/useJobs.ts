import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { ui } from "@/content";
import { formatSize } from "@/lib/format";
import type { Optimised } from "@/lib/optimise";

function failed(e: unknown) {
  console.error(e);
  toast.error(ui.errFailed);
}

// For work that finishes later: gives the value as it is now (the person may have typed meanwhile), or null when the
// editor was closed, so a late result neither undoes their changes nor reopens the editor.
export function useLatest<T>(value: T): () => T | null {
  const ref = useRef(value);
  ref.current = value;
  const open = useRef(true);
  useEffect(() => {
    open.current = true;
    return () => {
      open.current = false;
    };
  }, []);
  return () => (open.current ? ref.current : null);
}

// A slow job of an editor (pictures are prepared in the browser): `working` says which one runs, so its button can spin.
export function useJobs<T extends string>() {
  const [working, setWorking] = useState<T | null>(null);
  const work = async (what: T, job: () => Promise<unknown>) => {
    setWorking(what);
    try {
      await job();
    } catch (e) {
      failed(e);
    } finally {
      setWorking(null);
    }
  };
  return { working, work };
}

// Making a download: `busy` while the zip is written.
export function useBusy() {
  const [busy, setBusy] = useState(false);
  const run = async (job: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await job();
    } catch (e) {
      failed(e);
    } finally {
      setBusy(false);
    }
  };
  return { busy, run };
}

// Tells the person what the optimiser saved (nothing is said when the pictures were already as small as they get).
export function reportOptimised(list: Optimised[], message: (before: string, after: string) => string) {
  const before = list.reduce((n, o) => n + o.before, 0);
  const after = list.reduce((n, o) => n + o.after, 0);
  if (after < before) toast.success(message(formatSize(before), formatSize(after)));
}
