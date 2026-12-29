export interface StageSize {
  readonly width: number;
  readonly height: number;
}

export interface SceneConfig {
  badge: string;
  title: string;
  subtitle: string;
  duration: number;
}

interface StageWindow {
  SCENE?: SceneConfig;
  ENGINE?: {
    readonly stage: StageSize;
    readonly scene: SceneConfig;
    renderAt: (t: number) => void;
  };
  __ready?: Promise<number>;
}

const STAGE: StageSize = { width: 1920, height: 1080 };
const DEFAULT_SCENE: SceneConfig = {
  badge: 'PA-01 · 1080p',
  title: 'Hello, Frametell Engine',
  subtitle: 'Deterministic frame-by-frame rendering',
  duration: 3,
};

const clamp = (v: number, lo = 0, hi = 1): number =>
  Math.max(lo, Math.min(hi, v));
const easeOut = (x: number): number => 1 - Math.pow(1 - clamp(x), 3);

function q<T extends Element>(root: ParentNode, sel: string): T {
  const el = root.querySelector<T>(sel);
  if (!el) throw new Error(`Missing stage element: ${sel}`);
  return el;
}

function mountStage(scene: SceneConfig) {
  const style = document.createElement('style');
  style.textContent = [
    'html,body{margin:0;overflow:hidden;background:#1C1917}',
    '#frame{width:1920px;height:1080px;position:relative;overflow:hidden;color:#292524;font-family:-apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif;background:radial-gradient(1200px 760px at 32% 28%,#FBF7EE,#F3EBDC 70%,#EAE0CE)}',
    '.grid{position:absolute;inset:0;background-image:radial-gradient(rgba(120,100,80,.14) 1.4px,transparent 1.6px);background-size:40px 40px}',
    '#card{position:absolute;inset:210px 160px;border-radius:28px;background:rgba(255,253,248,.9);border:2px solid rgba(68,64,60,.12);box-shadow:0 24px 60px rgba(28,25,23,.08);padding:88px 96px;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between}',
    '.row,.meta{display:flex;align-items:center;justify-content:space-between}',
    '#badge{padding:10px 22px;border-radius:999px;background:#F5E6D3;color:#9A5B25;font-size:26px;font-weight:600}',
    '.mono{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;color:#78716C;font-size:24px}',
    '#clock{font-size:28px} h1{margin:0 0 24px;font-size:84px;line-height:1.15;color:#1C1917} p{margin:0;font-size:38px;line-height:1.5;color:#57534E}',
    '.track{height:18px;margin-top:14px;border-radius:999px;background:#E7E0D3;overflow:hidden}',
    '#bar{height:100%;width:0%;border-radius:999px;background:linear-gradient(90deg,#D4A574,#B45309)}',
  ].join('');
  document.head.appendChild(style);

  const frame = document.createElement('div');
  frame.id = 'frame';
  frame.innerHTML = `<div class="grid"></div><div id="card"><div class="row"><span id="badge"></span><span id="clock" class="mono">0.00s</span></div><div><h1 id="title"></h1><p id="subtitle"></p></div><div><div class="meta mono"><span>TIMELINE PROGRESS</span><span id="pct">0%</span></div><div class="track"><div id="bar"></div></div></div></div>`;
  document.body.appendChild(frame);

  q<HTMLElement>(frame, '#badge').textContent = scene.badge;
  const title = q<HTMLElement>(frame, '#title');
  const subtitle = q<HTMLElement>(frame, '#subtitle');
  title.textContent = scene.title;
  subtitle.textContent = scene.subtitle;

  return {
    card: q<HTMLElement>(frame, '#card'),
    title,
    subtitle,
    clock: q<HTMLElement>(frame, '#clock'),
    pct: q<HTMLElement>(frame, '#pct'),
    bar: q<HTMLElement>(frame, '#bar'),
  };
}

function boot(): void {
  const win = globalThis as unknown as StageWindow;
  const scene: SceneConfig = win.SCENE ?? DEFAULT_SCENE;
  let refs: ReturnType<typeof mountStage> | null = null;
  const ui = () => (refs ??= mountStage(scene));

  /** 画出第 `t` 秒的样子。只看 `t`，不管之前怎么跳过来的，画出来的像素都一样。 */
  const renderAt = (t: number): void => {
    const el = ui();
    const duration = Math.max(0.1, Number(scene.duration) || 3);
    const progress = clamp(t / duration);
    const intro = easeOut(t / 0.65);
    const subIntro = easeOut((t - 0.25) / 0.6);

    el.card.style.opacity = intro.toFixed(3);
    el.card.style.transform = `translateY(${((1 - intro) * 32).toFixed(
      1
    )}px) scale(${(0.97 + 0.03 * intro).toFixed(4)})`;
    el.title.style.opacity = intro.toFixed(3);
    el.subtitle.style.opacity = subIntro.toFixed(3);
    el.subtitle.style.transform = `translateY(${((1 - subIntro) * 18).toFixed(
      1
    )}px)`;
    el.bar.style.width = `${(progress * 100).toFixed(2)}%`;
    el.pct.textContent = `${Math.round(progress * 100)}%`;
    el.clock.textContent = `${t.toFixed(2)}s / ${duration.toFixed(2)}s`;
  };

  win.ENGINE = { stage: STAGE, scene, renderAt };
  win.__ready = new Promise<number>((resolve) => {
    const start = () => {
      renderAt(0);
      resolve(Number(scene.duration) || 3);
    };
    if (document.body) start();
    else document.addEventListener('DOMContentLoaded', start, { once: true });
  });
}

boot();
