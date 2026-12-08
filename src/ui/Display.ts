/**
 * The retro handheld presentation, done in CSS around the canvas so it costs
 * nothing per frame and works with both renderers.
 *
 *   - The handheld frame shows automatically on screens wide enough for it
 *     and hides on narrow ones (phones). There is no key for it.
 *   - L toggles LCD mode (green-tinted screen + scanlines). Saved.
 */

const LCD_KEY = 'decodify.lcd.v1';
const FRAME_MIN_WIDTH = 760;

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

function apply(lcd: boolean): void {
  document.body.classList.toggle('no-frame', window.innerWidth < FRAME_MIN_WIDTH);
  document.body.classList.toggle('lcd', lcd);
  refreshScale();
}

export function installDisplayToggles(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  let lcd = read(LCD_KEY, false);
  apply(lcd);

  window.addEventListener('resize', () => apply(lcd));
  window.addEventListener('keydown', (event) => {
    if (event.repeat || event.code !== 'KeyL') return;
    lcd = !lcd;
    write(LCD_KEY, lcd);
    apply(lcd);
  });
}
