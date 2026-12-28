// The slide cover: dragged on from the top edge and off again, with the scrape
// of plastic on plastic and the click when it seats.
import type { App } from './app';
import { scrape, snap } from './feel';
import { skin } from './skins';

export class Cover {
  /** 0 is off, 1 is fully seated */
  pos = 0;
  private raf = 0;
  private dragged = false;
  onchange?: () => void;
  /** a finger is moving it up or down */
  held = false;
  /** Lets go of the finger, which now turns the cover over; its click is not a tap. */
  release = () => {};
  constructor(private app: App, private host: HTMLElement, signal: AbortSignal) {
    let id = -1, x0 = 0, y0 = 0, p0 = 0, live = false, last = 0, v = 0, t = 0;
    host.addEventListener('pointerdown', (e) => {
      const el = (e.target as HTMLElement).closest('.cov, [data-plate]');
      this.dragged = false;
      if (!el || e.button) return;
      cancelAnimationFrame(this.raf);
      (id = e.pointerId), (x0 = e.clientX), (y0 = e.clientY), (p0 = this.pos), (live = false), (last = y0), (v = 0), (t = e.timeStamp);
    });
    this.release = () => ((id = -1), (this.dragged = true));
    window.addEventListener('pointermove', (e) => {
      if (e.pointerId !== id) return;
      const d = e.clientY - y0;
      if (!live && (Math.abs(d) < 7 || Math.abs(e.clientX - x0) > Math.abs(d))) return;
      live = this.held = this.dragged = true;
      v = 0.6 * v + 0.4 * ((e.clientY - last) / Math.max(1, e.timeStamp - t));
      (last = e.clientY), (t = e.timeStamp);
      this.set(p0 + d / host.clientHeight);
      scrape(Math.abs(v) * 0.5);
    }, { signal });
    const end = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      id = -1;
      this.held = false;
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
  /** On at once, after it has been turned back. */
  seat() {
    this.set(1);
  }
  /** Off at once: it is in the hand now. */
  off() {
    cancelAnimationFrame(this.raf);
    if (this.pos === 0) return;
    this.pos = 0;
    this.app.covered = false;
    this.paint();
    this.onchange?.();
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

/** The cover taken off and turned over, so that what is printed inside can be read. Beside the calculator where there is room, over it on a phone. */
export class Lid {
  private el: HTMLElement | null = null;
  private turning: Animation | null = null;
  onchange?: () => void;
  constructor(private app: App, private host: HTMLElement, private cover: Cover, private name: () => string, signal: AbortSignal) {
    // a swipe to either side turns the seated cover over, and another turns it back
    let id = -1, x0 = 0, y0 = 0, base = 0, angle = 0, v = 0, last = 0, t = 0, live: HTMLElement | null = null;
    host.addEventListener('pointerdown', (e) => {
      if (e.button || id !== -1 || !(e.target as HTMLElement).closest('.cov, .lid') || !(this.el ? !this.turning : cover.on && this.inside)) return;
      (id = e.pointerId), (x0 = last = e.clientX), (y0 = e.clientY), (t = e.timeStamp), (v = 0), (live = null);
    });
    window.addEventListener('pointermove', (e) => {
      if (e.pointerId !== id) return;
      const d = e.clientX - x0;
      if (!live) {
        if (cover.held) return void (id = -1);
        if (Math.abs(d) < 7 || Math.abs(d) <= Math.abs(e.clientY - y0)) return;
        cover.release();
        base = this.el ? 180 : 0;
        live = this.el ?? this.make();
        if (!live) return void (id = -1);
        live.classList.remove('still');
        cover.off();
      }
      v = 0.6 * v + 0.4 * ((e.clientX - last) / Math.max(1, e.timeStamp - t));
      (last = e.clientX), (t = e.timeStamp);
      angle = base + Math.max(-180, Math.min(180, (d / host.clientWidth) * 230));
      (live.firstElementChild as HTMLElement).style.transform = `rotateY(${angle}deg)`;
    }, { signal });
    const end = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      id = -1;
      const el = live, by = angle - base;
      live = null;
      // gone with a change of model in the middle of the swipe
      if (!el?.isConnected) return;
      const over = e.type !== 'pointercancel' && (Math.abs(by) > 80 || (Math.abs(v) > 0.35 && v * by > 0));
      this.settle(el, angle, over ? base + (by < 0 ? -180 : 180) : base);
    };
    window.addEventListener('pointerup', end, { signal });
    window.addEventListener('pointercancel', end, { signal });
  }
  /** Lets it fall to the nearer side: the print stays open, the front goes back on the calculator. */
  private settle(el: HTMLElement, from: number, to: number) {
    const t = el.firstElementChild as HTMLElement, open = Math.abs(to) % 360 === 180;
    this.el = open ? el : null;
    this.place();
    const done = () => {
      t.style.transform = '';
      this.turning?.cancel();
      this.turning = null;
      if (open) el.classList.add('still');
      else el.remove(), this.cover.seat();
      this.onchange?.();
    };
    if (open) snap(false);
    if (!t.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return done();
    this.turning = t.animate([{ transform: `rotateY(${from}deg)` }, { transform: `rotateY(${to}deg)` }], { duration: 160 + Math.abs(to - from) * 2.2, easing: 'ease-out', fill: 'both' });
    this.turning.onfinish = done;
  }
  /** only some machines have anything printed there */
  get inside() {
    return skin(this.app.model.id, this.app.edition === 'classic').inside;
  }
  get open() {
    return !!this.el;
  }
  /** After the body has been rebuilt the cover is gone with it. */
  reset() {
    this.turning?.cancel();
    this.el = this.turning = null;
  }
  place() {
    const dev = this.host.firstElementChild as HTMLElement | null;
    const room = (this.host.closest('.calc')?.clientWidth ?? 0) > (dev?.offsetWidth ?? 0) * 2.16 && !this.host.closest('.cfull');
    dev?.classList.toggle('beside', !!this.el && room);
    dev?.classList.toggle('under', !!this.el && !room);
  }
  toggle() {
    if (this.el) return this.shut();
    const from = this.cover.pos;
    if (!this.make()) return;
    this.cover.off();
    this.place();
    this.turn(from > 0.5 ? 'translateY(0) rotateY(0deg)' : 'translateY(-34%) rotateY(0deg)', from > 0.5 ? 1 : 0, false);
    this.onchange?.();
  }
  private make() {
    const sk = skin(this.app.model.id, this.app.edition === 'classic'), dev = this.host.firstElementChild;
    if (!sk.inside || !dev) return null;
    const el = document.createElement('div');
    el.className = 'lid';
    el.setAttribute('role', 'group');
    el.setAttribute('aria-label', this.name());
    el.innerHTML = `<div class="turn"><div class="out">${sk.cover}</div><div class="in">${sk.inside}</div></div>`;
    el.addEventListener('click', () => this.shut());
    dev.querySelectorAll('.lid').forEach((old) => old.remove()); // one that was still on its way out
    dev.append(el);
    return (this.el = el);
  }
  private shut() {
    const el = this.el;
    if (!el) return;
    this.el = null;
    this.place();
    this.turn('translateY(-34%) rotateY(0deg)', 0, true, el);
    this.onchange?.();
  }
  private turn(off: string, seen: number, back: boolean, el = this.el!) {
    const done = () => (back ? el.remove() : el.classList.add('still')), t = el.firstElementChild as HTMLElement;
    this.turning?.cancel();
    this.turning = null;
    el.classList.remove('still');
    if (!t.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return done();
    snap(back);
    const time: KeyframeAnimationOptions = { duration: back ? 560 : 820, easing: 'ease-in-out', direction: back ? 'reverse' : 'normal', fill: 'both' };
    const a = (this.turning = t.animate([{ transform: off }, { transform: 'translateY(-9%) rotateY(0deg)', offset: 0.4 }, { transform: 'translateY(0) rotateY(180deg)' }], time));
    // the fading is the holder's: on the turning part itself it would flatten the two faces into one
    el.animate([{ opacity: seen }, { opacity: 1, offset: 0.4 }, { opacity: 1 }], time);
    a.onfinish = () => {
      done();
      if (!back) a.cancel();
      if (this.turning === a) this.turning = null;
    };
  }
}
