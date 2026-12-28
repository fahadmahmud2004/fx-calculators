// Puts a calculator into its own shadow root, so the page's styles and ours never mix: model and colour pickers, the calculator,
// full screen, sound and vibration switches, and the reference card.
import calcCss from './calc.css';
import pageCss from './page.css';
import fontCss from './fonts.css';
import { wearCss } from './skins';
import { App } from './app';
import { feel } from './feel';
import { Cover } from './cover';
import { MODELS, MODEL_IDS, type ModelId } from './models';
import { CONSTS, CONVS } from './data';

const T = {
  bn: { full: 'ফুল স্ক্রিন', sound: 'সাউন্ড', vib: 'ভাইব্রেশন', card: 'কনস্ট্যান্ট ও কনভার্শন', exit: 'কভার পরাতে CASIO লেখা থেকে নিচে টানো, বের হতে চাপো', constant: 'কনস্ট্যান্ট', conversion: 'কনভার্শন', close: 'বন্ধ', color: 'রঙ', model: 'মডেল', keys: 'CONST বা CONV চেপে নম্বরটা লেখো', on: 'কভার পরাও', off: 'কভার খোলো' },
  en: { full: 'Full screen', sound: 'Sound', vib: 'Vibration', card: 'Constants and conversions', exit: 'Pull down from CASIO for the cover, tap it to leave', constant: 'Constants', conversion: 'Conversions', close: 'Close', color: 'Colour', model: 'Model', keys: 'Press CONST or CONV, then the number', on: 'Put cover on', off: 'Take cover off' },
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
  root.innerHTML = `
    <div class="c-bar"${o.bar === false ? ' hidden' : ''}>
      <div class="c-models"${ids.length < 2 ? ' hidden' : ''} role="group" aria-label="${t.model}">${ids.map((id) => `<button type="button" data-m="${id}">${MODELS[id].name.replace('fx-', '<span>fx-</span>')}</button>`).join('')}</div>
      <div class="c-tools"><div class="c-colors" role="group" aria-label="${t.color}"></div>
        <button type="button" class="c-btn" data-t="sound"></button><button type="button" class="c-btn" data-t="vibrate"></button>
        <button type="button" class="c-btn" data-t="card">${t.card}</button><button type="button" class="c-btn" data-t="cover"></button><button type="button" class="c-btn c-main" data-t="full">${t.full}</button></div>
    </div>
    <div class="c-stage"><div class="c-host"></div></div>
    <dialog class="c-card"></dialog>`;
  const $ = <E extends HTMLElement>(s: string) => root.querySelector<E>(s)!;
  const host = $('.c-host'), stage = $('.c-stage'), card = $<HTMLDialogElement>('.c-card');
  const typing = () => full || o.keys === 'page' || (o.keys !== 'off' && last === el);
  let full = false, hint = 0;
  const saved = o.store ?? `fw-calc-v1${o.models?.length ? ':' + [...ids, o.color].filter(Boolean).join('-') : ''}`;
  const app = new App(host, { model: ids.length === 1 ? ids[0] : undefined, edition: o.color, store: saved, signal, typing }), cover = new Cover(app, host, signal);
  if (!ids.includes(app.model.id)) app.pick(ids[0]);
  if (o.sound !== undefined) feel.sound = o.sound;
  if (o.cover) cover.pos = 1;
  window.addEventListener('pointerdown', (e) => (last = e.composedPath().includes(el) ? el : last === el ? null : last), { signal, capture: true });
  app.onbuild = () => cover.paint();
  cover.paint();

  const paint = () => {
    root.querySelectorAll<HTMLElement>('[data-m]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.m === app.model.id)));
    $('.c-colors').hidden = !!o.color || app.model.editions.length < 2;
    $('.c-colors').innerHTML = app.model.editions.map((e) => `<button type="button" data-e="${e.id}" aria-pressed="${e.id === app.edition}" aria-label="${e[lang]}" title="${e[lang]}" style="--a:${e.swatch[0]};--b:${e.swatch[1]};--c:${e.swatch[2]}"></button>`).join('');
    for (const k of ['sound', 'vibrate'] as const) {
      const b = $(`[data-t="${k}"]`);
      b.textContent = k === 'sound' ? t.sound : t.vib;
      b.setAttribute('aria-pressed', String(feel[k]));
    }
    $('[data-t="cover"]').textContent = cover.pos > 0 ? t.off : t.on;
    $('[data-t="card"]').hidden = app.model.id === '100ms';
  };
  app.onchange = cover.onchange = paint;
  paint();

  // ── full screen ──
  const leave = () => {
    if (!full) return;
    full = false;
    stage.classList.remove('cfull');
    el.classList.remove('big');
    stage.removeAttribute('popover');
    document.documentElement.classList.remove('casio-lock');
    stage.querySelector('.c-hint')?.remove();
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    if (history.state?.calc) history.back();
    app.draw();
  };
  const enter = () => {
    full = true;
    stage.classList.add('cfull');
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
    const h = document.createElement('div');
    h.className = 'c-hint';
    h.textContent = t.exit;
    stage.append(h);
    clearTimeout(hint);
    hint = window.setTimeout(() => h.remove(), 2600);
    app.draw();
  };
  window.addEventListener('popstate', () => full && leave(), { signal });
  document.addEventListener('fullscreenchange', () => !document.fullscreenElement && full && leave(), { signal });
  stage.addEventListener('click', (e) => full && (e.target as HTMLElement).closest('[data-plate]') && leave());
  window.addEventListener('resize', () => (app.draw(), app.fit()), { signal });

  root.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('button');
    if (!b) return;
    if (b.dataset.m) app.pick(b.dataset.m as ModelId);
    else if (b.dataset.e) app.pick(app.model.id, b.dataset.e);
    else if (b.dataset.t === 'full') enter();
    else if (b.dataset.t === 'sound' || b.dataset.t === 'vibrate') (feel[b.dataset.t] = !feel[b.dataset.t]), app.save(), paint();
    else if (b.dataset.t === 'cover') cover.toggle();
    else if (b.dataset.t === 'card') card.showModal();
    else if (b.dataset.t === 'close') card.close();
    if (!b.dataset.k) b.blur();
  });
  const two = (i: number) => String(i + 1).padStart(2, '0');
  card.innerHTML = `<div class="c-cardin"><header><b>${t.card}</b><button type="button" class="c-btn" data-t="close">${t.close}</button></header><p>${t.keys}</p>
    <h3>${t.constant}</h3><ol>${CONSTS.slice(0, 40).map((c, i) => `<li><b>${two(i)}</b><span>${c.html}</span><small>${c.name}</small></li>`).join('')}</ol>
    <h3>${t.conversion}</h3><ol>${CONVS.map((c, i) => `<li><b>${two(i)}</b><span>${c.from} ▸ ${c.to}</span></li>`).join('')}</ol></div>`;
  card.addEventListener('click', (e) => e.target === card && card.close());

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
