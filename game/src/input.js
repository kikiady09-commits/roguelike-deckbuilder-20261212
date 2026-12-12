// Pointer + keyboard wiring. Translates browser events into game actions;
// main.js decides what each action means. Coordinates are mapped into the
// fixed 1280x720 stage regardless of window size.
import { W, H } from './config.js';

export function attachInput(canvas, handlers) {
  const toStage = (ev) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (ev.clientX - rect.left) / rect.width * W,
      y: (ev.clientY - rect.top) / rect.height * H,
    };
  };
  canvas.addEventListener('pointermove', (ev) => handlers.hover(toStage(ev)));
  canvas.addEventListener('pointerdown', (ev) => {
    ev.preventDefault();
    handlers.press(toStage(ev));
  });
  canvas.addEventListener('contextmenu', (ev) => ev.preventDefault());
  window.addEventListener('keydown', (ev) => {
    if (ev.repeat) return;
    const key = ev.key;
    if ([' ', 'ArrowUp', 'ArrowDown'].includes(key)) ev.preventDefault();
    handlers.key(key);
  });
}
// Topmost hit wins: later registrations (cards, buttons) sit above enemies.
export function hitAt(hits, p) {
  for (let i = hits.length - 1; i >= 0; i--) {
    const h = hits[i];
    if (p.x >= h.x && p.x <= h.x + h.w && p.y >= h.y && p.y <= h.y + h.h) return h;
  }
  return null;
}
