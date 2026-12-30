// Sound and touch of a real key, from a recording of one: a low, soft thud going
// down and a crisper tick as the cap springs back. The cover is synthesised.
import { DOWN, RATE, UP } from './clicks';

let ctx: AudioContext | null = null;
let down: AudioBuffer[] = [], up: AudioBuffer[] = [];
export const feel = { sound: true, vibrate: true };

function render(rate: number, ms: number, make: (t: number, i: number) => number): AudioBuffer {
  const n = Math.floor((rate * ms) / 1000), b = new AudioBuffer({ length: n, sampleRate: rate }), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = make(i / rate, i);
  return b;
}
/** Unpacked while the page is idle, so the first press does not wait for it. */
function build() {
  if (down.length) return;
  const open = (s: string) => {
    const raw = atob(s), b = new AudioBuffer({ length: raw.length, sampleRate: RATE }), d = b.getChannelData(0);
    for (let i = 0; i < raw.length; i++) {
      const y = raw.charCodeAt(i) / 127.5 - 1;
      d[i] = (Math.sign(y) * (256 ** Math.abs(y) - 1)) / 255;
    }
    return b;
  };
  down = DOWN.map(open);
  up = UP.map(open);
}
/** An iPhone mutes a web page's sounds with its silent switch unless the page says it
    plays sound on purpose. The person has the sound switched on here, so it does. */
function loud() {
  const s = (navigator as { audioSession?: { type: string } }).audioSession;
  try {
    if (s && s.type !== 'playback') s.type = 'playback';
  } catch {
    /* an older Safari */
  }
}
function resume(c: AudioContext) {
  loud();
  if (c.state !== 'running') void c.resume().catch(() => {});
}
if (typeof document !== 'undefined') {
  // Safari lets sound start when a finger lifts, not when it lands
  for (const n of ['touchend', 'pointerup', 'click'] as const)
    document.addEventListener(n, () => pressed && feel.sound && ctx && ctx.state !== 'running' && resume(ctx), { capture: true, passive: true });
  // Left running in the background, iOS can bring it back silent; the next press wakes it.
  document.addEventListener('visibilitychange', () => document.hidden && ctx?.state === 'running' && void ctx.suspend().catch(() => {}));
}
let last = -1, pressed = false;
function play(set: 'down' | 'up', gain: number, big: boolean) {
  if (!feel.sound) return;
  try {
    if (!ctx) {
      ctx = new AudioContext({ latencyHint: 'interactive' });
      build();
    }
    pressed = true;
    resume(ctx);
    const list = set === 'down' ? down : up, src = ctx.createBufferSource(), g = ctx.createGain();
    // never the same take twice running
    let i = Math.floor(Math.random() * list.length);
    if (i === last) i = (i + 1) % list.length;
    src.buffer = list[(last = i)];
    // the big number keys sound a little deeper
    src.playbackRate.value = (big ? 0.96 : 1.03) * (0.98 + Math.random() * 0.04);
    g.gain.value = gain * (0.92 + Math.random() * 0.16);
    src.connect(g).connect(ctx.destination);
    src.start();
  } catch {
    /* no audio on this device */
  }
}
if (typeof window !== 'undefined' && 'AudioBuffer' in window)
  setTimeout(() => {
    try {
      build();
      // opened early and silent; the first touch only has to wake it
      ctx ??= new AudioContext({ latencyHint: 'interactive' });
    } catch {
      /* no audio on this device */
    }
  }, 600);
let tick: HTMLLabelElement | null = null;
function buzz() {
  if (!feel.vibrate) return;
  if (navigator.vibrate) return void navigator.vibrate(6);
  // iPhone: a switch gives a small tick where Safari allows it
  if (!/iPhone|iPad/.test(navigator.userAgent)) return;
  if (!tick) {
    tick = document.createElement('label');
    tick.style.cssText = 'position:fixed;opacity:0;pointer-events:none;left:-99px';
    tick.setAttribute('aria-hidden', 'true');
    tick.innerHTML = '<input type="checkbox" switch tabindex="-1">';
    document.body.append(tick);
  }
  tick.click();
}
export function keyDown(big: boolean) {
  play('down', 0.09, big);
  buzz();
}
export const keyUp = (big: boolean) => play('up', 0.13, big);

// ── the slide cover ──
let rub: { g: GainNode; f: BiquadFilterNode } | null = null, hush = 0;
function wake() {
  if (!ctx) {
    ctx = new AudioContext({ latencyHint: 'interactive' });
    build();
  }
  pressed = true;
  if (feel.sound) resume(ctx);
  return ctx;
}
/** Plastic rubbing on plastic: louder and brighter the faster it moves. */
export function scrape(speed: number) {
  if (!feel.sound && !rub) return;
  try {
    const c = wake();
    if (!rub) {
      let slow = 0;
      const b = render(c.sampleRate, 1400, (t) => {
        // small irregular catches, so it does not sound like wind
        slow += (Math.random() - slow) * 0.002;
        return (Math.random() * 2 - 1) * (0.55 + 0.45 * Math.sin(t * 210 + 9 * slow)) * (0.5 + slow);
      });
      const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
      (s.buffer = b), (s.loop = true), (f.type = 'bandpass'), (f.Q.value = 0.7), (g.gain.value = 0);
      s.connect(f).connect(g).connect(c.destination);
      s.start();
      rub = { g, f };
    }
    const v = feel.sound ? Math.min(1, speed) : 0;
    rub.g.gain.setTargetAtTime(v * 0.16, c.currentTime, 0.025);
    rub.f.frequency.setTargetAtTime(900 + 1700 * v, c.currentTime, 0.04);
    clearTimeout(hush);
    hush = window.setTimeout(() => rub?.g.gain.setTargetAtTime(0, c.currentTime, 0.03), 70);
  } catch {
    /* no audio on this device */
  }
}
/** The case seating on its catches, or letting go of them. */
export function snap(on: boolean) {
  if (feel.vibrate && navigator.vibrate) navigator.vibrate(on ? [14, 24, 10] : 8);
  if (!feel.sound) return;
  try {
    const c = wake(), s = c.createBufferSource(), g = c.createGain();
    s.buffer = render(c.sampleRate, 130, (t) => {
      const hit = (at: number, a: number) => (t < at ? 0 : a * ((Math.random() * 2 - 1) * Math.exp(-(t - at) / 0.0022) + 0.8 * Math.sin(6.283 * 640 * (t - at)) * Math.exp(-(t - at) / 0.007) + 0.7 * Math.sin(6.283 * 215 * (t - at)) * Math.exp(-(t - at) / 0.022)));
      return on ? hit(0, 0.55) + hit(0.017, 0.4) : hit(0, 0.32);
    });
    g.gain.value = 0.75;
    s.connect(g).connect(c.destination);
    s.start();
  } catch {
    /* no audio on this device */
  }
}
