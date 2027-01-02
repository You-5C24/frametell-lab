import {
  renderProject,
  snapFrame,
} from '@frametell-lab/engine/tools/render.js';
import { verifyDeterminism } from '@frametell-lab/engine/tools/verify.js';

function flagValue(args: string[], flag: string): string | undefined {
  const index = args.indexOf(flag);
  return index >= 0 ? args[index + 1] : undefined;
}

async function runRender(projectDir: string, rest: string[]): Promise<void> {
  const fps = Number(flagValue(rest, '--fps') || 30);
  if (!Number.isFinite(fps) || fps <= 0)
    throw new Error(`Invalid --fps value: ${flagValue(rest, '--fps')}`);
  const style = flagValue(rest, '--style');
  const output = flagValue(rest, '--out') || `${style || 'hello-frame'}.mp4`;

  console.log(
    `Rendering ${projectDir} (style=${style || 'default'}, fps=${fps})...`
  );
  const summary = await renderProject(projectDir, {
    fps,
    style,
    output,
    onProgress: ({ frame, totalFrames, elapsedMs }) => {
      console.log(
        `  frame ${frame}/${totalFrames} (${(elapsedMs / 1000).toFixed(1)}s)`
      );
    },
  });

  console.log(
    `Done: ${summary.outFile} (${summary.duration.toFixed(2)}s, ${
      summary.totalFrames
    } frames, ${(summary.bytes / 1024).toFixed(1)} KB)`
  );
}

async function runSnap(projectDir: string, rest: string[]): Promise<void> {
  const t = Number(flagValue(rest, '--t') ?? 1.5);
  const style = flagValue(rest, '--style');
  const outFile =
    flagValue(rest, '--out') ||
    `${projectDir}/out/snap-${style || 'default'}.png`;
  const saved = await snapFrame(projectDir, { t, outFile, style });
  console.log(
    `Snapshot saved: ${saved} (t=${t}s, style=${style || 'default'})`
  );
}

async function runVerify(projectDir: string, rest: string[]): Promise<void> {
  const style = flagValue(rest, '--style');
  const rawT = flagValue(rest, '--t');
  const t = rawT != null ? Number(rawT) : undefined;
  const result = await verifyDeterminism(projectDir, { style, t });
  console.log(
    `Determinism verify [style=${
      result.style
    }, duration=${result.duration.toFixed(2)}s]:`
  );
  for (const r of result.reports) {
    console.log(
      `  ${r.pageId} @ ${r.timestamp.toFixed(2)}s -> ${(
        r.diffRatio * 100
      ).toFixed(4)}% pixel diff (${r.passed ? 'PASS' : 'FAIL'})`
    );
  }
  if (!result.passed) process.exit(1);
}

async function main(): Promise<void> {
  const [command, projectDir = 'examples/hello-frame', ...rest] =
    process.argv.slice(2);
  if (command === 'render') return runRender(projectDir, rest);
  if (command === 'snap') return runSnap(projectDir, rest);
  if (command === 'verify') return runVerify(projectDir, rest);

  console.log(
    'Usage:\n  frametell render <dir> [--fps 30] [--style warm-story|tech-dark] [--out file.mp4]\n  frametell snap <dir> --t <sec> --out <png> [--style warm-story|tech-dark]\n  frametell verify <dir> [--style warm-story|tech-dark] [--t <sec>]'
  );
  process.exit(command ? 1 : 0);
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
