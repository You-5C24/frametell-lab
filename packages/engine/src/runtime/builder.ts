import { wordTime, type TimedPage } from '../shared/timing.js';
import { resolveColor, type StylePack } from '../styles/index.js';
import {
  clamp,
  easeOut,
  lerp,
  STAGE_SIZE,
  type CameraKey,
  cameraPresets,
} from './camera.js';
import { createLibHelpers, type LibHelpers } from './lib.js';

export interface TimedAction {
  readonly at: number;
  readonly dur: number;
  readonly apply: (k: number, lt: number) => void;
  lastKey?: string;
}

export interface SharedPageState {
  readonly acts: TimedAction[];
  readonly ticks: Array<(lt: number, absT: number) => void>;
  cams: readonly CameraKey[];
  seedState: number;
}

const SVG_NS = 'http://www.w3.org/2000/svg';

function hashString(input: string): number {
  let x = 2166136261;
  for (const ch of input) x = Math.imul(x ^ ch.charCodeAt(0), 16777619);
  return (x >>> 0) % 100_000;
}

export function createSvg<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | number | undefined>,
  parent?: Element
): SVGElementTagNameMap[K] {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v !== undefined) el.setAttribute(k, String(v));
  }
  if (parent) parent.appendChild(el);
  return el;
}

export function createHtml<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  text?: string,
  parent?: Element
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  if (parent) parent.appendChild(el);
  return el;
}

/** 伪随机数，每页用固定的种子，同一页每次跑出来都一样。不用 Math.random()。 */
export function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let r = Math.imul(state ^ (state >>> 15), 1 | state);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

/** 执行一个定时动作，进度（取到小数点后 4 位）变了才执行。同一个 `lt` 结果总是一样。 */
export function applyTimedAction(action: TimedAction, lt: number): void {
  const dur = Math.max(0.01, action.dur);
  const k = clamp((lt - action.at) / dur);
  const nextKey = k.toFixed(4);
  if (nextKey === action.lastKey) return;
  action.lastKey = nextKey;
  action.apply(k, lt);
}

/** `pages/*.js` 里写页面用的那套接口，脚本里叫 `P`。 */
export class PageBuilder {
  readonly page: TimedPage;
  readonly style: StylePack;
  readonly svg: SVGSVGElement;
  readonly html: HTMLDivElement;
  readonly sh: SharedPageState;
  readonly lib: LibHelpers;

  constructor(
    page: TimedPage,
    host: Element,
    style: StylePack,
    shared?: SharedPageState
  ) {
    this.page = page;
    this.style = style;
    this.svg = createSvg(
      'svg',
      {
        class: 'ink',
        viewBox: `0 0 ${STAGE_SIZE.width} ${STAGE_SIZE.height}`,
        width: STAGE_SIZE.width,
        height: STAGE_SIZE.height,
      },
      host
    );
    this.html = createHtml('div', 'txt', undefined, host);
    this.sh = shared ?? {
      acts: [],
      ticks: [],
      cams: [],
      seedState: hashString(page.id) * 97 + 1,
    };
    this.lib = createLibHelpers(this);
  }

  /** 第 `index` 句台词开始的页内时间（秒），可以再加一个偏移 `dt`。 */
  c(index: number, dt = 0): number {
    const cue = this.page.cues[Math.min(index, this.page.cues.length - 1)];
    return (cue ? cue.start - this.page.start : 0) + dt;
  }

  /** 第 `index` 句台词念到 `word` 时的页内时间（秒）。 */
  cw(index: number, word: string, dt = 0, nth = 0): number {
    const cue = this.page.cues[Math.min(index, this.page.cues.length - 1)];
    return (cue ? wordTime(cue, word, nth) - this.page.start : 0) + dt;
  }

  /** 第 `index` 句台词结束时的页内时间。 */
  ce(index: number, dt = 0): number {
    const cue = this.page.cues[Math.min(index, this.page.cues.length - 1)];
    return (cue ? cue.end - this.page.start : 0) + dt;
  }

  get endT(): number {
    return this.page.speechEnd - this.page.start;
  }

  nextSeed(): number {
    this.sh.seedState += 1;
    return this.sh.seedState;
  }

  act(spec: {
    at: number;
    dur: number;
    apply: (k: number, lt: number) => void;
  }): TimedAction {
    const action: TimedAction = {
      at: spec.at,
      dur: spec.dur,
      apply: spec.apply,
    };
    this.sh.acts.push(action);
    return action;
  }

  tick(fn: (lt: number, absT: number) => void): void {
    this.sh.ticks.push(fn);
  }

  color(tokenOrCss?: string): string {
    return resolveColor(this.style, tokenOrCss);
  }

  /** 画一个带样式的框，到 `at` 秒时淡入并往上浮出来。 */
  box(
    x: number,
    y: number,
    w: number,
    h: number,
    opts: {
      fill?: string;
      stroke?: string;
      r?: number;
      sw?: number;
      at?: number;
      dur?: number;
    } = {}
  ): HTMLDivElement {
    const card = createHtml('div', 'card-box', undefined, this.html);
    const radius = opts.r ?? this.style.cardRadius;
    card.style.left = `${x}px`;
    card.style.top = `${y}px`;
    card.style.width = `${w}px`;
    card.style.height = `${h}px`;
    card.style.borderRadius = `${radius}px`;
    card.style.background = opts.fill
      ? this.color(opts.fill)
      : this.style.cardBg;
    card.style.border = `${opts.sw ?? 2}px solid ${
      opts.stroke ? this.color(opts.stroke) : this.style.cardBorder
    }`;
    card.style.boxShadow = this.style.cardShadow;

    const at = opts.at ?? 0;
    const dur = opts.dur ?? 0.45;
    this.act({
      at,
      dur,
      apply: (k) => {
        const e = easeOut(k);
        card.style.opacity = e.toFixed(3);
        card.style.transform = `translateY(${((1 - e) * 18).toFixed(
          1
        )}px) scale(${lerp(0.97, 1, e).toFixed(4)})`;
      },
    });
    return card;
  }

  /** 在 `#stage` 上放一段带样式的文字，不压底部留给字幕的区域。 */
  text(
    str: string,
    opts: {
      x: number;
      y: number;
      w?: number;
      size?: number;
      weight?: number;
      color?: string;
      mono?: boolean;
      align?: 'left' | 'center' | 'right';
      at?: number;
      dur?: number;
      lh?: number;
    }
  ): HTMLDivElement {
    const el = createHtml('div', 'tx', str, this.html);
    el.style.left = `${opts.x}px`;
    el.style.top = `${opts.y}px`;
    if (opts.w != null) el.style.width = `${opts.w}px`;
    el.style.fontSize = `${opts.size ?? 32}px`;
    el.style.fontWeight = String(opts.weight ?? 500);
    el.style.lineHeight = String(opts.lh ?? 1.4);
    el.style.color = this.color(opts.color ?? 'ink');
    el.style.fontFamily = opts.mono ? this.style.fontMono : this.style.fontSans;
    if (opts.align) el.style.textAlign = opts.align;

    const at = opts.at ?? 0;
    const dur = opts.dur ?? 0.35;
    this.act({
      at,
      dur,
      apply: (k) => {
        const e = easeOut(k);
        el.style.opacity = e.toFixed(3);
        el.style.transform = `translateY(${((1 - e) * 10).toFixed(1)}px)`;
      },
    });
    return el;
  }

  /** 画一条从 (x1, y1) 指向 (x2, y2) 的 SVG 箭头，用 `dur` 秒一笔画出来。 */
  arrow(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    opts: {
      color?: string;
      sw?: number;
      at?: number;
      dur?: number;
      dashed?: boolean;
    } = {}
  ): void {
    const stroke = this.color(opts.color ?? 'accent');
    const sw = opts.sw ?? this.style.strokeWidth;
    const angle = Math.atan2(y2 - y1, x2 - x1);
    const headLen = 16;
    const hx1 = x2 - headLen * Math.cos(angle - 0.45);
    const hy1 = y2 - headLen * Math.sin(angle - 0.45);
    const hx2 = x2 - headLen * Math.cos(angle + 0.45);
    const hy2 = y2 - headLen * Math.sin(angle + 0.45);

    const g = createSvg('g', {}, this.svg);
    const shaft = createSvg(
      'line',
      {
        x1,
        y1,
        x2,
        y2,
        stroke,
        'stroke-width': sw,
        'stroke-linecap': 'round',
        ...(opts.dashed ? { 'stroke-dasharray': '12 10' } : {}),
      },
      g
    );
    const head = createSvg(
      'path',
      {
        d: `M${hx1} ${hy1} L${x2} ${y2} L${hx2} ${hy2}`,
        fill: 'none',
        stroke,
        'stroke-width': sw,
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
      },
      g
    );

    const len = Math.hypot(x2 - x1, y2 - y1) + 2;
    this.act({
      at: opts.at ?? 0,
      dur: opts.dur ?? 0.45,
      apply: (k) => {
        const e = easeOut(k);
        g.style.opacity = e > 0.01 ? '1' : '0';
        if (!opts.dashed) {
          shaft.style.strokeDasharray = `${len} ${len}`;
          shaft.style.strokeDashoffset = ((1 - e) * len).toFixed(1);
        }
        head.style.opacity = clamp((e - 0.55) / 0.45).toFixed(3);
      },
    });
  }

  /** 设置这一页的镜头关键帧，镜头停一下、动一下、再停下。 */
  cam(keys: readonly CameraKey[]): void {
    this.sh.cams = keys;
  }

  push = cameraPresets.push;
  pan = cameraPresets.pan;
  slam = cameraPresets.slam;
  shake = cameraPresets.shake;
  back = cameraPresets.back;
}
