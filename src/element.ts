// <casio-calc model="991ex" color="black"></casio-calc>
import { mountCalculator, type Options } from './mount';
import { MODELS, MODEL_IDS, type ModelId } from './models';

const COLORS: Record<string, string> = { silver: 'classic', '1st': 'classic', old: 'classic' };
const modelOf = (s: string): ModelId | undefined => {
  const n = s.toLowerCase().replace(/[^a-z0-9]/g, '').replace(/^fx/, '').replace('plus', '');
  return MODEL_IDS.find((id) => id === n);
};

class CasioCalc extends HTMLElement {
  static observedAttributes = ['model', 'color', 'lang', 'bar', 'cover', 'sound', 'keys', 'save', 'width'];
  calc?: ReturnType<typeof mountCalculator>;
  private due = false;
  connectedCallback() {
    this.start();
  }
  disconnectedCallback() {
    this.calc?.destroy();
    this.calc = undefined;
  }
  attributeChangedCallback() {
    // several settings changed together rebuild it once
    if (!this.calc || this.due) return;
    this.due = true;
    queueMicrotask(() => {
      this.due = false;
      if (this.isConnected) this.start();
    });
  }
  /** opens it over the whole screen; call it from a click */
  full() {
    this.calc?.full();
  }
  close() {
    this.calc?.close();
  }
  private start() {
    this.calc?.destroy();
    const get = (n: string) => this.getAttribute(n)?.trim() || undefined, flag = (n: string) => (this.hasAttribute(n) ? !/^(off|no|false|0)$/i.test(get(n) ?? '') : undefined);
    const asked = (get('model') ?? '').split(',').filter((s) => s.trim()), models: ModelId[] = [];
    for (const s of asked) {
      const id = modelOf(s);
      if (!id) console.warn(`casio-calc: no model "${s.trim()}". Use ${MODEL_IDS.join(', ')}.`);
      else if (!models.includes(id)) models.push(id);
    }
    let color = get('color')?.toLowerCase();
    if (color) color = COLORS[color] ?? color;
    const lacks = (models.length ? models : MODEL_IDS).filter((id) => !MODELS[id].editions.some((e) => e.id === color));
    if (color && lacks.length) {
      console.warn(`casio-calc: ${lacks.join(', ')} has no colour "${color}".`);
      color = undefined;
    }
    const width = get('width'), keys = get('keys'), save = get('save');
    if (width) this.style.setProperty('--casio-width', /^\d+$/.test(width) ? width + 'px' : width);
    this.calc = mountCalculator(this, {
      models, color, lang: get('lang') === 'en' ? 'en' : 'bn', // one model in one colour stands alone, as an object on the page
      bar: flag('bar') ?? !(models.length === 1 && color), cover: flag('cover'), sound: flag('sound'),
      keys: keys as Options['keys'], store: save === 'off' ? '' : save && `fw-calc-v1:${save}`,
    });
  }
}
if (!customElements.get('casio-calc')) customElements.define('casio-calc', CasioCalc);
