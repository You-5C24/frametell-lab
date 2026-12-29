import { renderProject } from '@frametell-lab/engine/tools/render.js';

function flagValue(args: string[], flag: string): string | undefined {
  const index = args.indexOf(flag);
  return index >= 0 ? args[index + 1] : undefined;
}

async function main(): Promise<void> {
  const [command, projectDir = 'examples/hello-frame', ...rest] =
    process.argv.slice(2);
  if (command !== 'render') {
    console.log(
      'Usage: frametell render <project-dir> [--fps 30] [--out video.mp4]'
    );
    process.exit(command ? 1 : 0);
  }

  const fps = Number(flagValue(rest, '--fps') || 30);
  if (!Number.isFinite(fps) || fps <= 0)
    throw new Error(`Invalid --fps value: ${flagValue(rest, '--fps')}`);
  const output = flagValue(rest, '--out') || 'hello-frame.mp4';

  console.log(`Rendering ${projectDir} at ${fps} fps...`);
  const summary = await renderProject(projectDir, {
    fps,
    output,
    onProgress: ({ frame, totalFrames, elapsedMs }) => {
      console.log(
        `  frame ${frame}/${totalFrames} (${(elapsedMs / 1000).toFixed(1)}s)`
      );
    },
  });

  console.log(
    `Done: ${summary.outFile} (${summary.duration}s, ${
      summary.totalFrames
    } frames, ${(summary.bytes / 1024).toFixed(1)} KB)`
  );
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
