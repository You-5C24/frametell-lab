import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';

const require = createRequire(import.meta.url);

/** 按顺序找 FFmpeg：先看环境变量 FFMPEG_PATH，再找 ffmpeg-static，最后找系统 PATH。 */
export function findFfmpeg(): string {
  if (process.env.FFMPEG_PATH) return process.env.FFMPEG_PATH;
  try {
    const bundled: unknown = require('ffmpeg-static');
    if (typeof bundled === 'string' && fs.existsSync(bundled)) return bundled;
  } catch {
    /* 没装也没关系 */
  }
  if (spawnSync('ffmpeg', ['-version'], { stdio: 'ignore' }).status === 0)
    return 'ffmpeg';
  throw new Error(
    'FFmpeg not found. Install ffmpeg (e.g. brew install ffmpeg) or set FFMPEG_PATH.'
  );
}

export const FFMPEG = findFfmpeg();

const CHROME_PATHS: Record<string, string[]> = {
  darwin: [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
  ],
  linux: [
    '/usr/local/bin/chromium',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ],
  win32: [
    path.join(
      process.env['PROGRAMFILES'] || 'C:\\Program Files',
      'Google/Chrome/Application/chrome.exe'
    ),
    path.join(
      os.homedir(),
      'AppData/Local/Google/Chrome/Application/chrome.exe'
    ),
  ],
};

/** 找本机装的 Chrome 一类浏览器。找不到就返回 undefined，改用 Playwright 自带的 Chromium。 */
export function findChrome(): string | undefined {
  return (
    process.env.CHROME_PATH ||
    (CHROME_PATHS[process.platform] ?? []).find((p) => fs.existsSync(p))
  );
}
