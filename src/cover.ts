// The slide cover: dragged on from the top edge and off again, with the scrape
// of plastic on plastic and the click when it seats.
import type { App } from './app';
import { scrape, snap } from './feel';

export class Cover {
  /** 0 is off, 1 is fully seated */
  pos = 0;
  private raf = 0;
  private dragged = false;
  onchange?: () => void;
  constructor(private app: App, private host: HTMLElement, signal: AbortSignal) {
    let id = -1, y0 = 0, p0 = 0, live = false, last = 0, v = 0, t = 0;
    host.addEventListener('pointerdown', (e) => {
      const el = (e.target as HTMLElement).closest('.cov, [data-plate]');
      this.dragged = false;
      if (!el || e.button) return;
      cancelAnimationFrame(this.raf);
      (id = e.pointerId), (y0 = e.clientY), (p0 = this.pos), (live = false), (last = y0), (v = 0), (t = e.timeStamp);
    });
    window.addEventListener('pointermove', (e) => {
      if (e.pointerId !== id) return;
      const d = e.clientY - y0;
      if (!live && Math.abs(d) < 7) return;
      live = this.dragged = true;
      v = 0.6 * v + 0.4 * ((e.clientY - last) / Math.max(1, e.timeStamp - t));
      (last = e.clientY), (t = e.timeStamp);
      this.set(p0 + d / host.clientHeight);
      scrape(Math.abs(v) * 0.5);
    }, { signal });
    const end = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      id = -1;
      if (live) this.go(v > 0.35 ? 1 : v < -0.35 ? 0 : this.pos > 0.5 ? 1 : 0);
      else if (this.pos > 0.5 && e.type === 'pointerup') this.go(0);
      else if (this.pos > 0) this.go(this.pos > 0.5 ? 1 : 0);
    };
    window.addEventListener('pointerup', end, { signal });
    window.addEventListener('pointercancel', end, { signal });
    host.addEventListener('click', (e) => this.dragged && ((this.dragged = false), e.stopPropagation()), true);
  }
  get on() {
    return this.pos === 1;
  }
  /** Puts the cover where it was after the body has been rebuilt. */
  paint() {
    const el = this.host.querySelector<HTMLElement>('.cov');
    if (!el) return;
    this.host.firstElementChild?.classList.toggle('fr-on', this.pos > 0);
    el.style.visibility = this.pos > 0 ? 'visible' : 'hidden';
    el.style.opacity = String(Math.min(1, this.pos * 9));
    el.style.transform = `translate3d(0, ${((this.pos - 1) * 104).toFixed(2)}%, 0)`;
  }
  private set(p: number) {
    const was = this.pos;
    this.pos = Math.max(0, Math.min(1, p));
    if (this.pos === 1 && was < 1) snap(true);
    else if (was === 1 && this.pos < 1) snap(false);
    this.app.covered = this.pos > 0;
    this.paint();
    if ((this.pos === 1) !== (was === 1) || (this.pos === 0) !== (was === 0)) this.onchange?.();
  }
  toggle() {
    this.go(this.pos > 0.5 ? 0 : 1);
  }
  go(to: 0 | 1) {
    cancelAnimationFrame(this.raf);
    const from = this.pos, far = Math.abs(to - from);
    if (!far) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return this.set(to);
    const ms = 260 + 420 * far, t0 = performance.now();
    let prev = from;
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / ms), e = k < 0.5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2;
      const p = from + (to - from) * e;
      scrape(Math.abs(p - prev) * 22);
      prev = p;
      this.set(k === 1 ? to : Math.min(p, 0.9995));
      if (k < 1) this.raf = requestAnimationFrame(step);
      else scrape(0);
    };
    this.raf = requestAnimationFrame(step);
  }
}
