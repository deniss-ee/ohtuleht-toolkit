// A drag: follow the pointer anywhere on the page until it is let go.
export function trackPointer(move: (e: PointerEvent) => void, end?: () => void) {
  const up = () => {
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", up);
    end?.();
  };
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", up);
}
