import { spawn, type ChildProcessByStdio } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import type { Writable } from 'node:stream';
import { chromium, type Browser } from 'playwright-core';
import { FFMPEG, findChrome } from './bins.js';
import { linkEngine } from './project.js';

const STAGE = { width: 1920, height: 1080 } as const;

export interface RenderProgress {
  frame: number;
  totalFrames: number;
  elapsedMs: number;
}
export interface RenderOptions {
  fps?: number;
  output?: string;
  onProgress?: (p: RenderProgress) => void;
}
export interface RenderSummary {
  outFile: string;
  duration: number;
  fps: number;
  totalFrames: number;
  bytes: number;
}

interface StageWindow {
  __ready?: Promise<number>;
  ENGINE?: { renderAt: (t: number) => void };
}

function spawnEncoder(
  fps: number,
  outFile: string
): ChildProcessByStdio<Writable, null, null> {
  const args = [
    '-y',
    '-loglevel',
    'error',
    '-f',
    'image2pipe',
    '-framerate',
    String(fps),
    '-c:v',
    'mjpeg',
    '-i',
    '-',
    '-c:v',
    'libx264',
    '-preset',
    'veryfast',
    '-crf',
    '16',
    '-pix_fmt',
    'yuv420p',
    '-r',
    String(fps),
    '-f',
    'mp4',
    outFile,
  ];
  return spawn(FFMPEG, args, { stdio: ['pipe', 'inherit', 'inherit'] });
}

const closeSafely = (browser: Browser) =>
  Promise.race([
    browser.close().catch(() => {}),
    new Promise<void>((r) => setTimeout(r, 3000)),
  ]);

async function writeFrame(
  ff: ChildProcessByStdio<Writable, null, null>,
  jpeg: Buffer,
  closed: Promise<number | null>
) {
  if (!ff.stdin.write(jpeg))
    await Promise.race([
      new Promise<void>((r) => ff.stdin.once('drain', r)),
      closed,
    ]);
}

/** 把引擎链接进 `projectDir`，再把 index.html 渲染成 1080p 的 H.264 MP4。 */
export async function renderProject(
  projectDir: string,
  options: RenderOptions = {}
): Promise<RenderSummary> {
  const absDir = path.resolve(projectDir);
  const entryHtml = path.join(absDir, 'index.html');
  if (!fs.existsSync(entryHtml))
    throw new Error(`Missing index.html in ${absDir}`);

  linkEngine(absDir);
  const fps = Math.max(1, Number(options.fps) || 30);
  const outDir = path.join(absDir, 'out');
  fs.mkdirSync(outDir, { recursive: true });
  const outFile = path.join(outDir, options.output || 'video.mp4');

  const executablePath = findChrome();
  const browser = await chromium.launch({
    ...(executablePath ? { executablePath } : {}),
    args: [
      `--window-size=${STAGE.width},${STAGE.height}`,
      '--disable-gpu-vsync',
      '--force-color-profile=srgb',
    ],
  });

  try {
    const page = await browser.newPage({
      viewport: STAGE,
      deviceScaleFactor: 1,
    });
    page.on('pageerror', (err) => console.error('[pageerror]', err.message));
    await page.goto(`file://${entryHtml}`, { timeout: 60_000 });

    const duration = Number(
      await page.evaluate(() => (globalThis as StageWindow).__ready)
    );
    if (!Number.isFinite(duration) || duration <= 0)
      throw new Error(`Invalid scene duration: ${duration}`);

    const cdp = await page.context().newCDPSession(page);
    const totalFrames = Math.max(1, Math.round(duration * fps));
    const clip = {
      x: 0,
      y: 0,
      width: STAGE.width,
      height: STAGE.height,
      scale: 1,
    };
    const ff = spawnEncoder(fps, outFile);
    const closed = new Promise<number | null>((resolve) =>
      ff.on('close', resolve)
    );
    ff.stdin.on('error', () => {});

    const startedAt = Date.now();
    for (let frame = 0; frame < totalFrames && ff.exitCode === null; frame++) {
      await page.evaluate(
        (t: number) => (globalThis as StageWindow).ENGINE?.renderAt(t),
        frame / fps
      );
      const { data } = await cdp.send('Page.captureScreenshot', {
        format: 'jpeg',
        quality: 92,
        optimizeForSpeed: true,
        clip,
      });
      await writeFrame(ff, Buffer.from(data, 'base64'), closed);
      if ((frame + 1) % fps === 0 || frame + 1 === totalFrames) {
        options.onProgress?.({
          frame: frame + 1,
          totalFrames,
          elapsedMs: Date.now() - startedAt,
        });
      }
    }

    ff.stdin.end();
    const exitCode = await closed;
    if (exitCode !== 0) throw new Error(`ffmpeg exited with code ${exitCode}`);
    return {
      outFile,
      duration,
      fps,
      totalFrames,
      bytes: fs.statSync(outFile).size,
    };
  } finally {
    await closeSafely(browser);
  }
}
