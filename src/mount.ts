// Puts a calculator into its own shadow root, so the page's styles and ours never mix: the calculator, and the toolbar above it
// with models and colours, the cover, sound, vibration and full screen.
import calcCss from './calc.css';
import pageCss from './page.css';
import fontCss from './fonts.css';
import { wearCss } from './skins';
import { App } from './app';
import { feel } from './feel';
import { Cover, Lid } from './cover';
import { MODELS, MODEL_IDS, type ModelId } from './models';

const T = {
  bn: { full: 'ফুল স্ক্রিন', sound: 'সাউন্ড', vib: 'ভাইব্রেশন', card: 'কনস্ট্যান্ট ও কনভার্শন', conv: 'কনভার্শন', back: 'ভেতরের লেখা', inside: 'কভারের ভেতরের লেখা', exit: 'কভার পরাতে CASIO লেখা থেকে নিচে টানো, বের হতে চাপো', color: 'রং', model: 'ক্যালকুলেটর বাছাই', size: 'সাইজ', turn: 'কভারটা পাশে টানলে ভেতরের লেখা দেখা যাবে', on: 'কভার পরাও', off: 'কভার খোলো' },
  en: { full: 'Full screen', sound: 'Sound', vib: 'Vibration', card: 'Constants and conversions', conv: 'Conversions', back: 'Inside', inside: 'Inside of the cover', exit: 'Pull down from CASIO for the cover, tap it to leave', color: 'Colour', model: 'Choose a calculator', size: 'Size', turn: 'Swipe the cover sideways to read the inside', on: 'Add cover', off: 'Remove cover' },
};

export interface Options {
  /** the models on offer; one alone hides the model row, none means all */
  models?: ModelId[];
  /** one colour and no other */
  color?: string;
  lang?: 'bn' | 'en';
  /** false leaves only the calculator, without the buttons above it */
  bar?: boolean;
  /** starts with the slide cover on */
  cover?: boolean;
  sound?: boolean;
  /** page: the keyboard always types here; touch: once it has been touched; off: never */
  keys?: 'page' | 'touch' | 'off';
  store?: string;
}
let last: Element | null = null;

const icon = (d: string) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const SLASH = '<path class="cut" d="M4 3.500 20.500 20"/><path d="M4 3.500 20.500 20"/>';
const ICON = {
  full: icon('<path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5"/>'),
  more: icon('<path d="m7 10 5 5 5-5"/>'),
  sound: icon('<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500ZM15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a7.800 7.800 0 0 1 0 11"/>'),
  vibrate: icon('<rect x="8" y="4" width="8" height="16" rx="2"/><path d="M4.800 9v6M19.200 9v6M2 10.800v2.400M22 10.800v2.400"/>'),
  small: icon('<rect x="8.500" y="6" width="7" height="12" rx="1.500"/>'),
  large: icon('<rect x="6" y="2.500" width="12" height="19" rx="2.500"/>'),
  // the cover: half way down the calculator, and turned over with its print
  cover: icon('<rect x="5" y="3" width="14" height="18" rx="2.500"/><path d="M5 12V5.500A2.500 2.500 0 0 1 7.500 3h9A2.500 2.500 0 0 1 19 5.500V12Z" fill="currentColor"/><path d="M9 16.500h.01M12 16.500h.01M15 16.500h.01" stroke-width="2"/>'),
  card: icon('<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8.500 7.500h7M8.500 11h2M13.500 11h2M8.500 14h2M13.500 14h2M8.500 17h2M13.500 17h2"/>'),
};
/** The small pictures in minis.webp, in the order minis.py puts them there. */
const MINIS = '991ex:black 991ex:blue 991ex:pink 991cw:black 991cw:pink 991es:black 991es:blue 991es:pink 991es:classic 100ms:black 100ms:classic'.split(' ');
const mini = (id: ModelId, edition: string) => `<i class="c-mini" style="--i:${Math.max(0, MINIS.indexOf(`${id}:${edition}`))}"></i>`;


export function mountCalculator(el: HTMLElement, o: Options = {}) {
  const lang = o.lang ?? 'bn', t = T[lang], ids = o.models?.length ? o.models : MODEL_IDS, stop = new AbortController(), signal = stop.signal;
  const once = (id: string, css: string) => {
    if (document.getElementById(id)) return;
    const s = document.createElement('style');
    (s.id = id), (s.textContent = css);
    document.head.append(s);
  };
  once('casio-fonts', `${fontCss}html.casio-lock, html.casio-lock body { overflow: hidden !important; overscroll-behavior: none; }`);
  const shadow = el.shadowRoot ?? el.attachShadow({ mode: 'open' });
  shadow.innerHTML = `<style>${calcCss}${pageCss}${wearCss()}</style><div class="calc"></div>`;
  const root = shadow.querySelector<HTMLElement>('.calc')!;
  const choice = ids.length > 1 || (!o.color && MODELS[ids[0]].editions.length > 1);
  root.innerHTML = `
    <div class="c-bar"${o.bar === false ? ' hidden' : ''}>
      <button type="button" class="c-main" data-t="full" aria-label="${t.full}" title="${t.full}">${ICON.full}</button>
      <button type="button" class="c-pick" data-t="pick" aria-expanded="false" title="${choice ? t.model : t.size}"></button>
      <div class="c-tools">${(['cover', 'card', 'sound', 'vibrate'] as const).map((k) => `<button type="button" class="c-tool" data-t="${k}">${ICON[k]}<span></span></button>`).join('')}</div>
      <div class="c-menu" role="group" aria-label="${t.model}" hidden>
        <label class="c-size">${ICON.small}<input type="range" aria-label="${t.size}" title="${t.size}">${ICON.large}</label>
        ${choice ? ids.map((id) => `<div class="c-row"><button type="button" class="c-name" data-m="${id}">${MODELS[id].name}</button>${MODELS[id].editions.filter((e) => !o.color || e.id === o.color).map((e) => `<button type="button" class="c-one" data-m="${id}" data-e="${e.id}" aria-label="${MODELS[id].name}, ${e[lang]}" title="${e[lang]}">${mini(id, e.id)}</button>`).join('')}</div>`).join('') : ''}
      </div>
    </div>
    <div class="c-stage"><div class="c-host"></div></div>`;
  const $ = <E extends HTMLElement>(s: string) => root.querySelector<E>(s)!;
  const host = $('.c-host'), stage = $('.c-stage');
  const typing = () => full || o.keys === 'page' || (o.keys !== 'off' && last === el);
  let full = false, told = false, hint = 0;
  const saved = o.store ?? `fw-calc-v1${o.models?.length ? ':' + [...ids, o.color].filter(Boolean).join('-') : ''}`;
  const app = new App(host, { model: ids.length === 1 ? ids[0] : undefined, edition: o.color, store: saved, signal, typing }), cover = new Cover(app, host, signal);
  const inside = () => (app.model.id === '991es' ? t.card : t.inside), lid = new Lid(app, host, cover, inside, signal);
  if (!ids.includes(app.model.id)) app.pick(ids[0]);
  if (o.sound !== undefined) feel.sound = o.sound;
  if (o.cover) cover.pos = 1;
  window.addEventListener('pointerdown', (e) => (last = e.composedPath().includes(el) ? el : last === el ? null : last), { signal, capture: true });
  app.onbuild = () => (lid.reset(), cover.paint());
  cover.paint();

  const paint = () => {
    root.querySelectorAll<HTMLElement>('[data-m]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.m === app.model.id && (!b.dataset.e || b.dataset.e === app.edition))));
    const now = app.model.editions.find((e) => e.id === app.edition) ?? app.model.editions[0];
    $('.c-pick').innerHTML = `${mini(app.model.id, now.id)}<span><b>${app.model.name}</b><i>${now[lang]}</i></span>${ICON.more}`;
    const label = (k: string, s: string, title = s) => {
      const b = $(`[data-t="${k}"]`);
      b.lastElementChild!.textContent = s;
      b.title = title;
      b.setAttribute('aria-label', title);
      return b;
    };
    for (const k of ['sound', 'vibrate'] as const) {
      const b = label(k, k === 'sound' ? t.sound : t.vib), svg = b.firstElementChild!;
      if (b.getAttribute('aria-pressed') !== String(feel[k])) svg.outerHTML = feel[k] ? ICON[k] : ICON[k].replace('</svg>', `${SLASH}</svg>`);
      b.setAttribute('aria-pressed', String(feel[k]));
    }
    // only a phone can shake
    $('[data-t="vibrate"]').hidden = !('vibrate' in navigator) || !matchMedia('(any-pointer: coarse)').matches;
    label('cover', cover.pos > 0 ? t.off : t.on);
    const card = label('card', app.model.id === '991es' ? t.conv : t.back, inside());
    card.hidden = !lid.printed;
    card.setAttribute('aria-expanded', String(lid.open));
  };
  // ── size ── from a small one to as wide as the page has room for
  const size = $<HTMLInputElement>('.c-size input'), wide = () => (host.firstElementChild as HTMLElement).offsetWidth;
  let normal = 0;
  const wear = () => {
    app.size ? root.style.setProperty('--size', `${app.size}px`) : root.style.removeProperty('--size');
    app.fit();
    lid.place();
  };
  const range = () => {
    root.style.removeProperty('--size');
    normal = wide();
    wear();
    const most = Math.min(root.clientWidth - 8, Math.max(640, normal));
    size.min = '200';
    size.max = String(most);
    size.value = String(wide());
    $('.c-size').hidden = most < 240;
    mark();
  };
  const mark = () => size.style.setProperty('--at', `${((+size.value - 200) / (+size.max - 200)) * 100}%`);
  size.addEventListener('input', () => {
    // the page's own size is easy to find again
    if (Math.abs(+size.value - normal) < 7) size.value = String(normal);
    app.size = +size.value === normal ? undefined : +size.value;
    mark();
    wear();
  });
  size.addEventListener('change', () => app.save());
  // the list steps aside while the slider is held, so the calculator can be seen
  size.addEventListener('pointerdown', () => $('.c-menu').classList.add('sizing'));
  for (const k of ['pointerup', 'pointercancel']) window.addEventListener(k, () => $('.c-menu').classList.remove('sizing'), { signal });
  size.addEventListener('keydown', (e) => e.stopPropagation());
  if (app.size) wear();
  const menu = (open: boolean) => {
    $('.c-menu').hidden = !open;
    if (open) range();
    $('.c-pick').setAttribute('aria-expanded', String(open));
  };
  // a touch anywhere else, or Esc, closes the list of calculators
  window.addEventListener('pointerdown', (e) => {
    if (!$('.c-menu').hidden && !e.composedPath().some((n) => n === $('.c-menu') || n === $('.c-pick'))) menu(false);
  }, { signal, capture: true });
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || $('.c-menu').hidden) return;
    e.stopImmediatePropagation();
    menu(false);
  }, { signal, capture: true });
  app.onchange = lid.onchange = paint;
  cover.onchange = () => {
    paint();
    // told once, where the buttons are out of sight
    if (full && cover.on && lid.printed && !told) (told = true), tell(t.turn);
  };
  paint();

  // ── full screen ──
  const tell = (s: string) => {
    stage.querySelector('.c-hint')?.remove();
    const h = document.createElement('div');
    h.className = 'c-hint';
    h.textContent = s;
    stage.append(h);
    clearTimeout(hint);
    hint = window.setTimeout(() => h.remove(), 2600);
  };
  /** An iPhone app opened from the home screen reports a page shorter than its screen by
      the height of the status bar, which left a bare strip below the machine. */
  const tall = () => {
    const s = innerWidth < innerHeight ? Math.max(screen.width, screen.height) : Math.min(screen.width, screen.height);
    const short = s - innerHeight;
    if ((navigator as { standalone?: boolean }).standalone && short > 0 && short < 80) stage.style.setProperty('--fh', `${s}px`);
    else stage.style.removeProperty('--fh');
  };
  /** The colour the calculator already stands on, so full screen looks like the page, light or dark. */
  const ground = () => {
    for (let n: Node | null = stage; n; n = n.parentNode ?? (n as ShadowRoot).host ?? null) {
      if (!(n instanceof Element)) continue;
      const c = getComputedStyle(n).backgroundColor;
      if (c && c !== 'transparent' && !/[,/] ?0\)$/.test(c)) return c;
    }
    return '';
  };
  const leave = () => {
    if (!full) return;
    full = false;
    stage.classList.remove('cfull');
    stage.style.background = '';
    el.classList.remove('big');
    lid.place();
    stage.removeAttribute('popover');
    document.documentElement.classList.remove('casio-lock');
    stage.querySelector('.c-hint')?.remove();
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    if (history.state?.calc) history.back();
    app.draw();
  };
  const enter = () => {
    full = true;
    tall();
    stage.style.background = ground();
    stage.classList.add('cfull');
    lid.place();
    el.classList.add('big');
    // the top layer: above every header of the page, whatever the box around us does
    if ('showPopover' in stage) {
      stage.setAttribute('popover', 'manual');
      stage.showPopover();
    }
    document.documentElement.classList.add('casio-lock');
    history.pushState({ calc: 1 }, '');
    const page = document.documentElement;
    if (page.requestFullscreen) void page.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
    tell(t.exit);
    app.draw();
  };
  window.addEventListener('popstate', () => full && leave(), { signal });
  document.addEventListener('fullscreenchange', () => !document.fullscreenElement && full && leave(), { signal });
  stage.addEventListener('click', (e) => full && (e.target as HTMLElement).closest('[data-plate]') && leave());
  window.addEventListener('resize', () => (tall(), app.draw(), app.fit(), lid.place(), $('.c-menu').hidden || range()), { signal });

  root.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('button');
    if (!b) return;
    if (b.dataset.m) app.pick(b.dataset.m as ModelId, b.dataset.e), menu(false);
    else if (b.dataset.t === 'pick') menu($('.c-menu').hidden);
    else if (b.dataset.t === 'full') enter();
    else if (b.dataset.t === 'sound' || b.dataset.t === 'vibrate') (feel[b.dataset.t] = !feel[b.dataset.t]), app.save(), paint();
    else if (b.dataset.t === 'cover') lid.open ? lid.toggle() : cover.toggle();
    else if (b.dataset.t === 'card') lid.toggle();
    if (!b.dataset.k) b.blur();
  });

  // The reflections follow the hand, but never on a phone that needs its strength.
  const slow = (navigator.hardwareConcurrency ?? 8) <= 4 || ((navigator as { deviceMemory?: number }).deviceMemory ?? 8) <= 3;
  if (!slow && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    let raf = 0, at = [0, 0], want = [0, 0];
    const light = (x: number, y: number) => {
      want = [Math.max(-1, Math.min(1, x)), Math.max(-1, Math.min(1, y))];
      if (raf || Math.abs(want[0] - at[0]) + Math.abs(want[1] - at[1]) < 0.03) return;
      raf = requestAnimationFrame(() => ((raf = 0), (at = want), app.light(at[0], at[1])));
    };
    window.addEventListener('deviceorientation', (e) => e.gamma !== null && light(e.gamma / 35, ((e.beta ?? 45) - 45) / 45), { signal });
    window.addEventListener('pointermove', (e) => e.pointerType === 'mouse' && light((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1), { signal });
  }

  const q = new URLSearchParams(location.search);
  const m = q.get('calc-m') as ModelId | null, sum = q.get('calc-q');
  // a scanned QR code opens in the first calculator that has that model
  if (sum && m && ids.includes(m) && !document.documentElement.dataset.casioQr) {
    document.documentElement.dataset.casioQr = '1';
    app.pick(m);
    app.open(sum);
  }
  return { app, cover, full: enter, close: leave, destroy: () => (leave(), stop.abort()) };
}
