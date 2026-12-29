import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ENGINE_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../..'
);

/** 把工作区里的引擎目录链接到视频项目里，HTML 直接加载它，不用复制一份。 */
export function linkEngine(projectDir: string): string {
  const linkPath = path.join(path.resolve(projectDir), 'engine');
  try {
    fs.lstatSync(linkPath);
    fs.rmSync(linkPath, { recursive: true, force: true });
  } catch {
    /* 还没有引擎链接 */
  }
  fs.symlinkSync(ENGINE_DIR, linkPath, 'dir');
  return linkPath;
}
