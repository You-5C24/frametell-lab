import fs from 'node:fs';
import path from 'node:path';
import { chromium, type Browser, type Page } from 'playwright-core';
import { STAGE_SIZE } from '../runtime/camera.js';
import { findChrome } from './bins.js';
import { linkEngine } from './project.js';

export interface OpenStageOptions {
  readonly style?: string;
}

export interface OpenedStage {
  readonly browser: Browser;
  readonly page: Page;
  readonly duration: number;
  readonly close: () => Promise<void>;
}

interface HostWindow {
  __ready?: Promise<number>;
}

const closeSafely = (browser: Browser) =>
  Promise.race([
    browser.close().catch(() => {}),
    new Promise<void>((r) => setTimeout(r, 3000)),
  ]);

/** 链接好工作区的引擎，在无头 Chromium 里打开 index.html，等 `__ready`。 */
export async function openStage(
  projectDir: string,
  options: OpenStageOptions = {}
): Promise<OpenedStage> {
  const absDir = path.resolve(projectDir);
  const entryHtml = path.join(absDir, 'index.html');
  if (!fs.existsSync(entryHtml))
    throw new Error(`Missing index.html in ${absDir}`);

  linkEngine(absDir);
  const executablePath = findChrome();
  const browser = await chromium.launch({
    ...(executablePath ? { executablePath } : {}),
    args: [
      `--window-size=${STAGE_SIZE.width},${STAGE_SIZE.height}`,
      '--disable-gpu-vsync',
      '--force-color-profile=srgb',
    ],
  });

  try {
    const page = await browser.newPage({
      viewport: STAGE_SIZE,
      deviceScaleFactor: 1,
    });
    page.on('pageerror', (err) => console.error('[pageerror]', err.message));
    const query = options.style
      ? `?style=${encodeURIComponent(options.style)}`
      : '';
    await page.goto(`file://${entryHtml}${query}`, { timeout: 60_000 });

    const duration = Number(
      await page.evaluate(() => (globalThis as HostWindow).__ready)
    );
    if (!Number.isFinite(duration) || duration <= 0) {
      throw new Error(`Invalid timeline duration: ${duration}`);
    }

    return {
      browser,
      page,
      duration,
      close: () => closeSafely(browser),
    };
  } catch (err) {
    await closeSafely(browser);
    throw err;
  }
}
