import { Choice } from "@/components/editor/Fields";
import { editor as e } from "@/content";

// How fast one picture gives way to the next: Fast, Normal or Slow, the same three words in every banner editor
// (nobody needs to type milliseconds). `steps` are the three times in ms; a saved value shows as the nearest one.
export const SPEED_STEPS: readonly [number, number, number] = [250, 500, 900];

export function SpeedChoice({ value, onChange, steps = SPEED_STEPS }: { value: number; onChange: (ms: number) => void; steps?: readonly [number, number, number] }) {
  const nearest = steps.reduce((best, s) => (Math.abs(s - value) < Math.abs(best - value) ? s : best));
  const labels = [e.speedFast, e.speedNormal, e.speedSlow];
  return <Choice label={e.speed} value={String(nearest)} options={steps.map((s, i) => ({ id: String(s), label: labels[i]! }))} onChange={(ms) => onChange(Number(ms))} />;
}
