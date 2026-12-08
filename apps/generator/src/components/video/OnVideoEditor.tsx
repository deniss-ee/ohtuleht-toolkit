// Video editor: typing a card's text right on the video.
import { useEffect, useReducer, useRef } from "react";
import { videoSubs as t } from "@/content";
import { cueBlocks, type Block, type Cue, type SubsLook } from "@/lib/subs";

// Editing a part of a card right on the video. The text you see is the canvas drawing itself (the same as the finished video),
// so nothing changes its look while typing; this text box is invisible and only takes the typing, the caret keys and the clicks.
// It reports where the caret is, and the canvas draws it. Enter or Esc closes it; Shift+Enter starts a new line.
export function OnVideoEditor({ field, cue, canvas, look, onChange, onCaret, onClose }: { field: Block["kind"]; cue: Cue | undefined; canvas: HTMLCanvasElement | null; look: SubsLook; onChange: (v: string) => void; onCaret: (i: number) => void; onClose: () => void }) {
  const box = useRef<HTMLTextAreaElement>(null);
  // Laid out again when the video changes size on the screen (window resized, panels moved).
  const [, relayout] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    if (!canvas) return;
    const ro = new ResizeObserver(relayout);
    ro.observe(canvas);
    return () => ro.disconnect();
  }, [canvas]);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    el.focus();
    el.setSelectionRange(el.value.length, el.value.length);
  }, []);
  if (!cue || !canvas) return null;
  const b = cueBlocks(canvas.getContext("2d")!, cue, canvas.width, canvas.height, look).find((p) => p.kind === field);
  const k = canvas.getBoundingClientRect().width / canvas.width; // video pixels to screen pixels
  const names = { title: t.fieldTitle, text: t.fieldText, name: t.fieldName, role: t.fieldRole };
  const report = (el: HTMLTextAreaElement) => onCaret(el.selectionEnd);
  return (
    <textarea
      ref={box}
      aria-label={names[field]}
      className="absolute z-10 block resize-none overflow-hidden border-0 bg-transparent p-0 text-transparent caret-transparent outline-none selection:bg-transparent"
      style={b ? { left: b.x * k, top: b.y * k, width: b.w * k, height: b.h * k } : { left: 0, top: 0, width: 1, height: 1 }}
      value={cue[field]}
      onChange={(e) => {
        onChange(e.target.value);
        report(e.target);
      }}
      onSelect={(e) => report(e.currentTarget)}
      onKeyUp={(e) => report(e.currentTarget)}
      onClick={(e) => report(e.currentTarget)}
      onBlur={onClose}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Escape" || (e.key === "Enter" && !e.shiftKey)) {
          e.preventDefault();
          onClose();
        }
      }}
    />
  );
}

