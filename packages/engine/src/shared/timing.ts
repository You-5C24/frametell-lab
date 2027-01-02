export type CueSpec = string | { readonly t: string; readonly hold?: number };

export interface PageSpec {
  readonly id: string;
  readonly section: string;
  readonly title: string;
  readonly cues: readonly CueSpec[];
  /** 最后一句台词说完后，在翻页或结束前多停的时间（秒）。 */
  readonly after?: number;
  /** 单独设置最后一页结尾停多久。 */
  readonly tail?: number;
}

export interface ScriptMeta {
  readonly course?: string;
  readonly no?: string;
  readonly style?: string;
  readonly gap?: number;
  readonly fade?: number;
  readonly fadeDelay?: number;
  readonly fadeOut?: number;
}

export interface ScriptConfig {
  readonly META?: ScriptMeta;
  readonly PAGES: readonly PageSpec[];
}

export interface TimedCue {
  readonly text: string;
  readonly sub: string;
  readonly start: number;
  readonly end: number;
  readonly hold: number;
}

export interface TimedPage {
  readonly id: string;
  readonly index: number;
  readonly section: string;
  readonly title: string;
  readonly start: number;
  readonly speechEnd: number;
  readonly end: number;
  readonly cues: readonly TimedCue[];
}

export interface TimelineLayout {
  readonly pages: readonly TimedPage[];
  readonly duration: number;
  readonly gap: number;
  readonly fade: number;
  readonly fadeDelay: number;
  readonly fadeOut: number;
}

const CPS = 4.4;
const BREATH = 0.28;
const COMMA = 0.14;
const LEAD = 0.45;
const DEFAULT_GAP = 1.2;
const DEFAULT_FADE = 0.55;
const DEFAULT_FADE_DELAY = 0.25;
const DEFAULT_END = 2.0;
const DEFAULT_FADE_OUT = 0.7;

/** 估一句话念出来有多长（按大约几个音节算），汉字、英文单词和数字都算进去。 */
export function spokenUnits(text: string): number {
  let u = 0;
  for (const ch of text) {
    if (/[\u4e00-\u9fff]/.test(ch)) u += 1;
  }
  const latin =
    text.replace(/[\u4e00-\u9fff]/g, ' ').match(/[A-Za-z_]+/g) || [];
  for (const w of latin) u += Math.max(1, w.replace(/_/g, '').length / 3.2);
  u += (text.match(/\d/g) || []).length * 0.9;
  return u;
}

const countInnerPauses = (text: string): number =>
  (text.slice(0, -1).match(/[，、；：——,]/g) || []).length;

/** 估出来的一句台词朗读时长（秒），同一句每次结果都一样。 */
export function cueDuration(text: string): number {
  return Math.max(
    1.3,
    spokenUnits(text) / CPS + countInnerPauses(text) * COMMA + BREATH
  );
}

/** 字幕上显示的文字：去掉句尾的逗号、句号这类标点。 */
export function subText(text: string): string {
  return text.replace(/[，。；：、,.;:]+$/u, '').replace(/——$/u, '');
}

/** 算出 `cue` 里念到 `word` 的时刻，从片子开头算（秒）。 */
export function wordTime(cue: TimedCue, word: string, nth = 0): number {
  let from = 0;
  let idx = -1;
  for (let n = 0; n <= nth; n++) {
    idx = cue.text.indexOf(word, from);
    if (idx < 0) break;
    from = idx + word.length;
  }
  if (idx < 0) return cue.start;
  const total = spokenUnits(cue.text) || 1;
  const spoken = (cue.end - cue.start) * 0.92;
  return cue.start + (spokenUnits(cue.text.slice(0, idx)) / total) * spoken;
}

/** 把所有页面和台词排到同一条时间轴上，同样的输入每次排出来都一样。 */
export function layoutTimeline(
  pages: readonly PageSpec[],
  meta: ScriptMeta = {}
): TimelineLayout {
  const gap = meta.gap ?? DEFAULT_GAP;
  const fade = Math.min(meta.fade ?? DEFAULT_FADE, gap);
  const fadeDelay = meta.fadeDelay ?? DEFAULT_FADE_DELAY;
  const fadeOut = meta.fadeOut ?? DEFAULT_FADE_OUT;

  let cursor = 0;
  const out: TimedPage[] = pages.map((pg, index) => {
    const start = cursor;
    let ct = start + LEAD;
    const cues: TimedCue[] = pg.cues.map((spec) => {
      const text = typeof spec === 'string' ? spec : spec.t;
      const hold = typeof spec === 'string' ? 0 : spec.hold ?? 0;
      const d = cueDuration(text);
      const cue: TimedCue = {
        text,
        sub: subText(text),
        start: ct,
        end: ct + d - BREATH * 0.5,
        hold,
      };
      ct += d + hold;
      return cue;
    });
    const speechEnd = ct;
    const after = pg.after ?? 0;
    const isLast = index === pages.length - 1;
    const end = speechEnd + after + (isLast ? pg.tail ?? DEFAULT_END : gap);
    cursor = end;
    return {
      id: pg.id,
      index,
      section: pg.section,
      title: pg.title,
      start,
      speechEnd,
      end,
      cues,
    };
  });

  return { pages: out, duration: cursor, gap, fade, fadeDelay, fadeOut };
}
