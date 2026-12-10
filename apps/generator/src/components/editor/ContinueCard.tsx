import { History } from "lucide-react";
import { IconChip } from "@/components/editor/IconChip";
import { Button } from "@/components/ui/button";
import { contentMarketing as t, getLang } from "@/content";
import { formats } from "@/formats";
import type { SavedInfo } from "@/lib/saved";

// "Continue where you left off": shown on the start screens when an unfinished banner or header bar is saved in this browser.
export function ContinueCard({ saved, onContinue, onDiscard }: { saved: SavedInfo; onContinue: () => void; onDiscard: () => void }) {
  const words = formats[saved.kind].saved();
  const name = saved.name.trim() || words.untitled;
  const when = new Date(saved.savedAt).toLocaleString(getLang() === "et" ? "et-EE" : "en-GB", { dateStyle: "medium", timeStyle: "short" });
  return (
    <div role="region" aria-label={t.continueTitle} className="@container rounded-xl bg-card p-4 shadow-panel ring-1 ring-foreground/[0.07]">
      <div className="flex flex-col gap-3 @lg:flex-row @lg:items-center">
      <div className="flex min-w-0 flex-1 items-center gap-3">
      <IconChip icon={History} tone="red" />
      <div className="min-w-0 flex-1">
        <div className="font-medium">{t.continueTitle}</div>
        <div className="truncate text-sm text-muted-foreground">{t.continueText(words.what, name, when)}</div>
      </div>
      </div>
      <div className="flex gap-2 *:flex-1 @lg:*:flex-none">
      <Button onClick={onContinue}>{t.continueButton}</Button>
      <Button variant="outline" onClick={onDiscard}>
        {t.continueDiscard}
      </Button>
      </div>
      </div>
    </div>
  );
}
