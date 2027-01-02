import { spawn, type ChildProcessByStdio } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import type { Writable } from 'node:stream';
import { STAGE_SIZE } from '../runtime/camera.js';
import { FFMPEG } from './bins.js';
import { openStage } from './stage-host.js';

export interface RenderProgress {
  frame: number;
  totalFrames: number;
  elapsedMs: number;
}
export interface RenderOptions {
  fps?: number;
  output?: string;
  style?: string;
  onProgress?: (p: RenderProgress) => void;
}
export interface RenderSummary {
  outFile: string;
  duration: number;
  fps: number;
  totalFrames: number;
  bytes: number;
}

export interface SnapOptions {
  t: number;
  outFile: string;
  style?: string;
}

interface StageWindow {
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

/** 截第 `t` 秒的一张 1080p PNG。同一个 `t` 截出来总是一样。 */
export async function snapFrame(
  projectDir: string,
  options: SnapOptions
): Promise<string> {
  const stage = await openStage(projectDir, { style: options.style });
  try {
    const t = Math.max(0, Math.min(options.t, stage.duration - 0.01));
    await stage.page.evaluate(
      (sec: number) => (globalThis as StageWindow).ENGINE?.renderAt(sec),
      t
    );
    const outPath = path.resolve(options.outFile);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    await stage.page.screenshot({ path: outPath, type: 'png' });
    return outPath;
  } finally {
    await stage.close();
  }
}

/** 把引擎链接进 `projectDir`，再把 index.html 渲染成 1080p 的 H.264 MP4。 */
export async function renderProject(
  projectDir: string,
  options: RenderOptions = {}
): Promise<RenderSummary> {
  const absDir = path.resolve(projectDir);
  const fps = Math.max(1, Number(options.fps) || 30);
  const outDir = path.join(absDir, 'out');
  fs.mkdirSync(outDir, { recursive: true });
  const outFile = path.join(outDir, options.output || 'video.mp4');

  const stage = await openStage(absDir, { style: options.style });
  try {
    const cdp = await stage.page.context().newCDPSession(stage.page);
    const totalFrames = Math.max(1, Math.round(stage.duration * fps));
    const clip = {
      x: 0,
      y: 0,
      width: STAGE_SIZE.width,
      height: STAGE_SIZE.height,
      scale: 1,
    };
    const ff = spawnEncoder(fps, outFile);
    const closed = new Promise<number | null>((resolve) =>
      ff.on('close', resolve)
    );
    ff.stdin.on('error', () => {});

    const startedAt = Date.now();
    for (let frame = 0; frame < totalFrames && ff.exitCode === null; frame++) {
      await stage.page.evaluate(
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
      duration: stage.duration,
      fps,
      totalFrames,
      bytes: fs.statSync(outFile).size,
    };
  } finally {
    await stage.close();
  }
}
