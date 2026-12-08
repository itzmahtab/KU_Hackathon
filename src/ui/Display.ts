/**
 * The retro handheld presentation, done in CSS around the canvas so it costs
 * nothing per frame and works with both renderers:
 *
 *   F  toggles the handheld frame (bezel, label, speaker grille)
 *   L  toggles LCD mode (green-tinted screen + scanlines)
 *
 * Both choices are saved. The frame starts off on narrow screens.
 */

const FRAME_KEY = 'decodify.frame.v1';
const LCD_KEY = 'decodify.lcd.v1';

function read(key: string, fallback: boolean): boolean {
  try {
    const value = localStorage.getItem(key);
    return value === null ? fallback : value === '1';
  } catch {
    return fallback;
  }
}

function write(key: string, value: boolean): void {
  try {
    localStorage.setItem(key, value ? '1' : '0');
  } catch {
    // Not saved in private mode; the toggle still works.
  }
}

function refreshScale(): void {
  // The canvas parent changed size without a window resize.
  requestAnimationFrame(() => window.__DECODIFY__?.scale.refresh());
}

function apply(frame: boolean, lcd: boolean): void {
  document.body.classList.toggle('no-frame', !frame);
  document.body.classList.toggle('lcd', lcd);
  refreshScale();
}

export function installDisplayToggles(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  let frame = read(FRAME_KEY, window.innerWidth >= 760);
  let lcd = read(LCD_KEY, false);
  apply(frame, lcd);

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    if (event.code === 'KeyF') {
      frame = !frame;
      write(FRAME_KEY, frame);
      apply(frame, lcd);
    } else if (event.code === 'KeyL') {
      lcd = !lcd;
      write(LCD_KEY, lcd);
      apply(frame, lcd);
    }
  });
}
