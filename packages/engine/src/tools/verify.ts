import type { TimedPage } from '../shared/timing.js';
import { openStage } from './stage-host.js';

export interface VerifyOptions {
  readonly style?: string;
  readonly t?: number;
}

export interface PageDeterminismReport {
  readonly pageId: string;
  readonly timestamp: number;
  readonly diffRatio: number;
  readonly passed: boolean;
}

export interface VerifySummary {
  readonly style: string;
  readonly duration: number;
  readonly reports: readonly PageDeterminismReport[];
  readonly passed: boolean;
}

interface StageWindow {
  ENGINE?: {
    readonly style: { id: string };
    readonly layout: { pages: readonly TimedPage[] } | null;
    renderAt: (t: number) => void;
  };
}

const MAX_PIXEL_DIFF_RATIO = 0.0005;

/**
 * 检查同一时刻是不是总画成一样：每个时刻从两个相反的方向各跳过去一次，
 * 从头跳过去（`0 -> t`）和从结尾往回跳（`end -> t`），对比两次的画面。
 */
export async function verifyDeterminism(
  projectDir: string,
  options: VerifyOptions = {}
): Promise<VerifySummary> {
  const stage = await openStage(projectDir, { style: options.style });
  try {
    const meta = await stage.page.evaluate(() => {
      const eng = (globalThis as StageWindow).ENGINE;
      return {
        styleId: eng?.style.id ?? 'unknown',
        pages:
          eng?.layout?.pages.map((p) => ({
            id: p.id,
            start: p.start,
            end: p.end,
          })) ?? [],
      };
    });

    const targets =
      options.t != null
        ? [
            {
              pageId: 'custom',
              t: Math.max(0, Math.min(options.t, stage.duration - 0.1)),
              warmupEnd: stage.duration - 0.05,
            },
          ]
        : meta.pages.map((p) => ({
            pageId: p.id,
            t: Number(((p.start + p.end) / 2).toFixed(2)),
            warmupEnd: p.end - 0.08,
          }));

    const reports: PageDeterminismReport[] = [];
    for (const target of targets) {
      const renderAndCapture = async (warmupT: number): Promise<Buffer> => {
        await stage.page.evaluate(
          ({ from, at }) => {
            const eng = (globalThis as StageWindow).ENGINE;
            eng?.renderAt(from);
            eng?.renderAt(at);
          },
          { from: warmupT, at: target.t }
        );
        return stage.page.screenshot({ type: 'png' });
      };

      const coldPng = await renderAndCapture(0);
      const warmPng = await renderAndCapture(target.warmupEnd);

      const diffRatio = coldPng.equals(warmPng)
        ? 0
        : await stage.page.evaluate(
            async (pair: { b64A: string; b64B: string }) => {
              interface BrowserBitmap {
                readonly width: number;
                readonly height: number;
              }
              interface BrowserCtx {
                drawImage(img: BrowserBitmap, x: number, y: number): void;
                getImageData(
                  x: number,
                  y: number,
                  w: number,
                  h: number
                ): { data: Uint8ClampedArray };
              }
              interface BrowserGlobals {
                fetch(url: string): Promise<{ blob(): Promise<unknown> }>;
                createImageBitmap(blob: unknown): Promise<BrowserBitmap>;
                OffscreenCanvas: new (w: number, h: number) => {
                  getContext(id: '2d'): BrowserCtx | null;
                };
              }
              const g = globalThis as unknown as BrowserGlobals;
              const toImageData = async (b64: string) => {
                const blob = await (
                  await g.fetch(`data:image/png;base64,${b64}`)
                ).blob();
                const bmp = await g.createImageBitmap(blob);
                const canvas = new g.OffscreenCanvas(bmp.width, bmp.height);
                const ctx = canvas.getContext('2d');
                if (!ctx)
                  throw new Error(
                    'Failed to create OffscreenCanvas 2d context'
                  );
                ctx.drawImage(bmp, 0, 0);
                return ctx.getImageData(0, 0, bmp.width, bmp.height).data;
              };
              const [da, db] = await Promise.all([
                toImageData(pair.b64A),
                toImageData(pair.b64B),
              ]);
              let changed = 0;
              for (let i = 0; i < da.length; i += 4) {
                const delta =
                  Math.abs(da[i] - db[i]) +
                  Math.abs(da[i + 1] - db[i + 1]) +
                  Math.abs(da[i + 2] - db[i + 2]);
                if (delta > 48) changed += 1;
              }
              return changed / (da.length / 4);
            },
            {
              b64A: coldPng.toString('base64'),
              b64B: warmPng.toString('base64'),
            }
          );

      reports.push({
        pageId: target.pageId,
        timestamp: target.t,
        diffRatio,
        passed: diffRatio <= MAX_PIXEL_DIFF_RATIO,
      });
    }

    return {
      style: meta.styleId,
      duration: stage.duration,
      reports,
      passed: reports.every((r) => r.passed),
    };
  } finally {
    await stage.close();
  }
}
