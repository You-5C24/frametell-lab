import {
  layoutTimeline,
  type ScriptConfig,
  type TimedPage,
  type TimelineLayout,
} from '../shared/timing.js';
import { resolveStylePack, type StylePack } from '../styles/index.js';
import { applyTimedAction, createHtml, PageBuilder } from './builder.js';
import { clamp, evalCameraAt, smooth, STAGE_SIZE } from './camera.js';

type VisualFn = (P: PageBuilder, pg: TimedPage) => void;

interface RenderedPage {
  readonly pg: TimedPage;
  readonly root: HTMLDivElement;
  readonly cam: HTMLDivElement;
  readonly hud: HTMLDivElement;
  readonly builder: PageBuilder;
}

interface StageWindow {
  SCRIPT?: ScriptConfig;
  ENGINE?: {
    readonly stage: typeof STAGE_SIZE;
    readonly style: StylePack;
    readonly layout: TimelineLayout | null;
    visual: (id: string, fn: VisualFn) => void;
    renderAt: (t: number) => void;
    seek: (t: number) => void;
  };
  __ready?: Promise<number>;
}

function injectStyleSheet(style: StylePack): void {
  const el = document.createElement('style');
  el.textContent = [
    `html,body{margin:0;overflow:hidden;background:#0F1114}`,
    `#frame{width:${STAGE_SIZE.width}px;height:${STAGE_SIZE.height}px;position:relative;overflow:hidden;font-family:${style.fontSans};color:${style.palette.ink};background:${style.frameBg}}`,
    `#grid{position:absolute;inset:0;pointer-events:none;background:${style.gridCss}}`,
    `#stage,.page,.cam,.hud,.txt,svg.ink{position:absolute;inset:0}`,
    `.page{display:none;transform-origin:center center}`,
    `.cam,.hud{transform-origin:0 0}`,
    `.card-box,.tx,.lib-pill,.lib-track{position:absolute;box-sizing:border-box;opacity:0}`,
    `.lib-pill{padding:8px 18px;border-radius:999px;font-size:22px;font-weight:700;letter-spacing:0.03em}`,
    `.lib-track{height:16px;border-radius:999px;overflow:hidden}`,
    `.lib-track-fill{height:100%;width:0%;border-radius:999px}`,
    `.chrome{position:absolute;top:40px;left:64px;right:64px;display:flex;align-items:center;justify-content:space-between;z-index:20;pointer-events:none}`,
    `.ch-left{display:flex;align-items:center;gap:14px;font-size:24px;color:${style.palette.soft}}`,
    `.ch-left b{color:${style.palette.ink};font-weight:700}`,
    `.ch-style{padding:6px 16px;border-radius:999px;font-family:${style.fontMono};font-size:20px;color:${style.palette.blue};background:${style.palette.blueF}}`,
    `.hud-title{position:absolute;top:96px;left:64px;right:64px;font-size:52px;font-weight:700;color:${style.palette.ink};line-height:1.2}`,
    `.subs{position:absolute;left:120px;right:120px;bottom:44px;display:flex;justify-content:center;z-index:30;pointer-events:none;opacity:0}`,
    `.subs span{padding:14px 30px;border-radius:18px;font-size:34px;font-weight:600;line-height:1.35;color:${style.subText};background:${style.subBg};border:1.5px solid ${style.subBorder};box-shadow:0 6px 24px rgba(0,0,0,0.12)}`,
  ].join('');
  document.head.appendChild(el);
}

function buildChrome(
  frame: HTMLElement,
  style: StylePack,
  script: ScriptConfig
) {
  const chrome = createHtml('div', 'chrome', undefined, frame);
  const left = createHtml('div', 'ch-left', undefined, chrome);
  const courseEl = createHtml(
    'b',
    '',
    script.META?.course ?? 'Frametell Engine',
    left
  );
  createHtml('span', '', '·', left);
  const secEl = createHtml('span', 'ch-sec', '', left);
  createHtml('span', 'ch-style', style.id, chrome);
  return { el: chrome, courseEl, secEl };
}

function resolveStyleId(script: ScriptConfig): string | undefined {
  if (typeof location !== 'undefined' && location.search) {
    const param = new URLSearchParams(location.search).get('style');
    if (param) return param;
  }
  return script.META?.style;
}

function boot(): void {
  const win = globalThis as unknown as StageWindow;
  const visuals = new Map<string, VisualFn>();
  let layout: TimelineLayout | null = null;
  let pages: RenderedPage[] = [];
  let chrome: ReturnType<typeof buildChrome> | null = null;
  let subsSpan: HTMLSpanElement | null = null;
  let subsWrap: HTMLDivElement | null = null;
  let lastSub = '';
  let activeStyle = resolveStylePack(win.SCRIPT?.META?.style);

  const visual = (id: string, fn: VisualFn): void => {
    visuals.set(id, fn);
  };

  const init = (): TimelineLayout => {
    const script = win.SCRIPT;
    if (!script?.PAGES?.length)
      throw new Error('Missing SCRIPT.PAGES on window');

    activeStyle = resolveStylePack(resolveStyleId(script));
    if (win.ENGINE) (win.ENGINE as { style: StylePack }).style = activeStyle;
    injectStyleSheet(activeStyle);

    document.body.innerHTML = '';
    const frame = createHtml('div', '', undefined, document.body);
    frame.id = 'frame';
    const grid = createHtml('div', '', undefined, frame);
    grid.id = 'grid';
    const stage = createHtml('div', '', undefined, frame);
    stage.id = 'stage';

    chrome = buildChrome(frame, activeStyle, script);
    subsWrap = createHtml('div', 'subs', undefined, frame);
    subsSpan = createHtml('span', '', '', subsWrap);

    layout = layoutTimeline(script.PAGES, script.META);
    pages = layout.pages.map((pg) => {
      const root = createHtml('div', 'page', undefined, stage);
      root.dataset.page = pg.id;
      const cam = createHtml('div', 'cam', undefined, root);
      const hud = createHtml('div', 'hud', undefined, root);
      const titleEl = createHtml('div', 'hud-title', pg.title, hud);
      titleEl.style.fontFamily = activeStyle.fontSans;

      const builder = new PageBuilder(pg, cam, activeStyle);
      const fn = visuals.get(pg.id);
      if (fn) fn(builder, pg);
      return { pg, root, cam, hud, builder };
    });

    return layout;
  };

  /** 画出片子第 `t` 秒的样子。同一个 `t` 画出来总是一样，和之前跳到过哪里无关。 */
  const renderAt = (t: number): void => {
    if (!layout) return;
    const { fade, fadeDelay, fadeOut } = layout;

    for (const p of pages) {
      const { start, end, index } = p.pg;
      const isLast = index === pages.length - 1;
      const inK =
        index === 0
          ? 1
          : smooth(start - fade + fadeDelay, start + fadeDelay, t);
      const outK = isLast
        ? fadeOut > 0
          ? smooth(end - fadeOut, end, t)
          : 0
        : smooth(end - fade + fadeDelay, end + fadeDelay, t);
      const vis = clamp(inK * (1 - outK));

      if (vis <= 0.001) {
        if (p.root.style.display !== 'none') p.root.style.display = 'none';
        continue;
      }

      p.root.style.display = 'block';
      p.root.style.opacity = vis.toFixed(4);
      const turn = isLast ? 0 : outK;
      p.root.style.transform = `translate(${(
        -turn * 36 +
        (1 - inK) * 24
      ).toFixed(2)}px, 0)`;

      const lt = t - start;
      const c = evalCameraAt(p.builder.sh.cams, lt);
      const cx0 = STAGE_SIZE.width / 2;
      const cy0 = STAGE_SIZE.height / 2;
      p.cam.style.transform =
        c.s === 1 && c.x === cx0 && c.y === cy0
          ? ''
          : `translate(${(cx0 - c.x * c.s).toFixed(2)}px, ${(
              cy0 -
              c.y * c.s
            ).toFixed(2)}px) scale(${c.s.toFixed(4)})`;

      for (const act of p.builder.sh.acts) applyTimedAction(act, lt);
      for (const fn of p.builder.sh.ticks) fn(lt, t);
    }

    if (chrome && pages.length > 0) {
      let current = pages[0];
      for (const p of pages) {
        if (t >= p.pg.start - 0.3) current = p;
      }
      if (chrome.secEl.textContent !== current.pg.section) {
        chrome.secEl.textContent = current.pg.section;
      }
      chrome.el.style.opacity = smooth(0.15, 0.8, t).toFixed(3);
    }

    if (subsWrap && subsSpan) {
      let nextSub = '';
      for (const p of pages) {
        if (t < p.pg.start || t > p.pg.end) continue;
        for (const cue of p.pg.cues) {
          if (t >= cue.start && t < cue.end) nextSub = cue.sub;
        }
      }
      if (lastSub !== nextSub) {
        lastSub = nextSub;
        subsSpan.textContent = nextSub;
        subsWrap.style.opacity = nextSub ? '1' : '0';
      }
    }
  };

  win.ENGINE = {
    stage: STAGE_SIZE,
    style: activeStyle,
    get layout() {
      return layout;
    },
    visual,
    renderAt,
    seek: renderAt,
  };

  win.__ready = new Promise<number>((resolve) => {
    const start = () => {
      const built = init();
      renderAt(0);
      resolve(built.duration);
    };
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', start, { once: true });
    } else {
      start();
    }
  });
}

boot();
