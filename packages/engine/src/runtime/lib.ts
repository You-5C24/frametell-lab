import type { PaletteToken } from '../styles/index.js';
import { createHtml, type PageBuilder } from './builder.js';
import { clamp } from './camera.js';

export interface PipelineNodeOpts {
  readonly step: string;
  readonly title: string;
  readonly caption: string;
  readonly tone?: PaletteToken;
  readonly at?: number;
}

export interface MetricCardOpts {
  readonly label: string;
  readonly value: string;
  readonly caption: string;
  readonly tone?: PaletteToken;
  readonly at?: number;
}

export interface ProgressBarOpts {
  readonly label: string;
  readonly tone?: PaletteToken;
  readonly at?: number;
  readonly ratio: (lt: number) => number;
}

export interface LibHelpers {
  pipelineNode: (
    x: number,
    y: number,
    w: number,
    h: number,
    opts: PipelineNodeOpts
  ) => void;
  metricCard: (
    x: number,
    y: number,
    w: number,
    h: number,
    opts: MetricCardOpts
  ) => void;
  progressBar: (x: number, y: number, w: number, opts: ProgressBarOpts) => void;
}

/** 把几个常用的图示组件（流程节点、数据卡片、进度条等）加到 PageBuilder 上，换哪个样式包都能用。 */
export function createLibHelpers(P: PageBuilder): LibHelpers {
  return {
    pipelineNode(x, y, w, h, opts) {
      const tone = opts.tone ?? 'blue';
      const at = opts.at ?? 0;
      P.box(x, y, w, h, { fill: 'paper', stroke: tone, r: 22, sw: 2.5, at });

      const badge = createHtml('span', 'lib-pill', opts.step, P.html);
      badge.style.left = `${x + 28}px`;
      badge.style.top = `${y + 26}px`;
      badge.style.background = P.color(`${tone}F`);
      badge.style.color = P.color(tone);
      badge.style.fontFamily = P.style.fontMono;
      P.act({
        at,
        dur: 0.35,
        apply: (k) => {
          badge.style.opacity = k.toFixed(3);
        },
      });

      P.text(opts.title, {
        x: x + 28,
        y: y + 84,
        w: w - 56,
        size: 38,
        weight: 700,
        color: 'ink',
        at: at + 0.08,
      });
      P.text(opts.caption, {
        x: x + 28,
        y: y + 146,
        w: w - 56,
        size: 27,
        weight: 500,
        color: 'soft',
        lh: 1.45,
        at: at + 0.14,
      });
    },

    metricCard(x, y, w, h, opts) {
      const tone = opts.tone ?? 'green';
      const at = opts.at ?? 0;
      P.box(x, y, w, h, { fill: 'paper', stroke: tone, r: 22, sw: 2.5, at });
      P.text(opts.label, {
        x: x + 30,
        y: y + 28,
        w: w - 60,
        size: 24,
        weight: 700,
        color: 'muted',
        mono: true,
        at: at + 0.06,
      });
      P.text(opts.value, {
        x: x + 30,
        y: y + 74,
        w: w - 60,
        size: 54,
        weight: 700,
        color: tone,
        mono: true,
        at: at + 0.12,
      });
      P.text(opts.caption, {
        x: x + 30,
        y: y + 162,
        w: w - 60,
        size: 26,
        color: 'soft',
        lh: 1.4,
        at: at + 0.18,
      });
    },

    progressBar(x, y, w, opts) {
      const tone = opts.tone ?? 'accent';
      const at = opts.at ?? 0;
      P.text(opts.label, {
        x,
        y: y - 42,
        w: w * 0.7,
        size: 24,
        mono: true,
        color: 'muted',
        at,
      });
      const pctEl = P.text('0%', {
        x: x + w - 140,
        y: y - 42,
        w: 140,
        align: 'right',
        size: 24,
        mono: true,
        color: 'soft',
        at,
      });

      const track = createHtml('div', 'lib-track', undefined, P.html);
      track.style.left = `${x}px`;
      track.style.top = `${y}px`;
      track.style.width = `${w}px`;
      track.style.background = P.color('faint');

      const fill = createHtml('div', 'lib-track-fill', undefined, track);
      fill.style.background = P.color(tone);

      P.tick((lt) => {
        const visible = lt >= at ? 1 : 0;
        track.style.opacity = String(visible);
        const r = clamp(opts.ratio(lt), 0, 1);
        fill.style.width = `${(r * 100).toFixed(2)}%`;
        pctEl.textContent = `${Math.round(r * 100)}%`;
      });
    },
  };
}
