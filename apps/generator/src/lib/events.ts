// Messages between parts of the app that do not know each other. One list, so a name cannot be mistyped.
interface Events {
  downloaded: undefined; // a zip was saved: the app stops warning about unsaved work
  "show-all": undefined; // "To fix" pointed at a field that quick edit hides
  "show-tab": string; // "To fix" points at a field in a settings tab that is not open (the tab's name)
  reveal: string; // "To fix" points at a field that may be folded away (its id)
}

const name = (event: keyof Events) => `ol-${event}`;

export function emit<E extends keyof Events>(event: E, ...detail: Events[E] extends undefined ? [] : [Events[E]]) {
  window.dispatchEvent(new CustomEvent(name(event), { detail: detail[0] }));
}

// Listens until the returned function is called (the shape a React effect wants back).
export function on<E extends keyof Events>(event: E, handler: (detail: Events[E]) => void) {
  const listener = (e: Event) => handler((e as CustomEvent<Events[E]>).detail);
  window.addEventListener(name(event), listener);
  return () => window.removeEventListener(name(event), listener);
}
