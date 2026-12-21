import { useRef, useState } from "react";
import { ImagePlus, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ui } from "@/content";

// The one way to add pictures to an editor: a dashed block with a button inside. Choose with the button or drop files on the block.
// It sits under the list it adds to (or under the single picture it replaces), the same in every editor.
const KINDS: Record<string, string[]> = { pictures: ["image/png", "image/jpeg", "image/webp"], "pictures+svg": ["image/png", "image/jpeg", "image/webp", "image/svg+xml"], video: ["video/mp4", "video/webm"] };

export function PictureDrop({ id, label, kind = "pictures", multiple = false, busy = false, disabled = false, hint, onFiles }: { id?: string; label: string; kind?: keyof typeof KINDS; multiple?: boolean; busy?: boolean; disabled?: boolean; hint?: string; onFiles: (files: File[]) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const accept = KINDS[kind]!;
  const take = (list: FileList | null | undefined) => {
    const files = [...(list ?? [])];
    if (!files.length || disabled || busy) return;
    const fit = files.filter((f) => accept.includes(f.type));
    if (!fit.length) return void toast.error(ui.dropWrongType);
    onFiles(multiple ? fit : fit.slice(0, 1));
  };
  return (
    <div
      className={`rounded-xl border-2 border-dashed p-4 text-center transition-colors ${over ? "border-primary bg-primary/5" : ""}`}
      onDragOver={(ev) => (ev.preventDefault(), setOver(true))}
      onDragLeave={() => setOver(false)}
      onDrop={(ev) => {
        ev.preventDefault();
        setOver(false);
        take(ev.dataTransfer.files);
      }}
    >
      <input ref={input} type="file" multiple={multiple} accept={accept.join(",")} className="sr-only" tabIndex={-1} aria-hidden onChange={(ev) => (take(ev.target.files), (ev.target.value = ""))} />
      <Button id={id} variant="outline" className="gap-2" disabled={disabled || busy} onClick={() => input.current?.click()}>
        {busy ? <Loader2 className="size-4 animate-spin" /> : <ImagePlus className="size-4" />} {label}
      </Button>
      <p className="mt-2 text-xs text-muted-foreground">{hint ?? (multiple ? ui.dropMany : ui.dropOne)}</p>
    </div>
  );
}
