import { useEffect, useId, useRef, useState } from "react";

const SHORTCUTS: readonly (readonly [string, string])[] = [
  ["Tab", "Move between cards and controls"],
  ["Enter or Space", "Select the focused card"],
  ["Escape", "Clear the selection"],
  ["Arrow keys", "Move the diagram"],
  ["+ and −", "Zoom in and out"],
  ["0", "Fit the whole diagram"],
  ["↑ and ↓ in the list", "Move through resources"],
];

/** Toolbar button that lists the keyboard shortcuts in a small panel. */
export function Shortcuts() {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    // Safari does not focus a button on click, so the key cannot be caught on
    // the panel itself. Capturing runs before the handler that clears the
    // selection, which skips a prevented event: this Escape only closes the list.
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      setOpen(false);
    };
    const onPointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener("keydown", onKeyDown, true);
    document.addEventListener("pointerdown", onPointerDown, true);
    return () => {
      document.removeEventListener("keydown", onKeyDown, true);
      document.removeEventListener("pointerdown", onPointerDown, true);
    };
  }, [open]);

  return (
    <div className="shortcuts" ref={root}>
      <button
        type="button"
        className="canvas-toolbar__button"
        aria-label="Keyboard shortcuts"
        title="Keyboard shortcuts"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
      >
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M2 4.5h12v7H2zM4.5 7h.01M7 7h.01M9.5 7h.01M12 7h.01M5 9.5h6" />
        </svg>
      </button>
      {open && (
        <div id={panelId} className="shortcuts__panel" role="region" aria-label="Keyboard shortcuts">
          <dl>
            {SHORTCUTS.map(([keys, action]) => (
              <div key={keys}>
                <dt>{keys}</dt>
                <dd>{action}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </div>
  );
}
