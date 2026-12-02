export async function generateContactSheet(
  ffmpegPath: string,
  videoPath: string,
  sheetPath: string,
  totalDurationSec: number,
  sceneCount = 4
): Promise<void> {
  const count = Math.max(2, Math.min(12, sceneCount));
  const cols = count <= 3 ? count : count <= 6 ? 2 : 3;
  const rows = Math.ceil(count / cols);
  const fpsFilter = (count / Math.max(1, totalDurationSec)).toFixed(4);

  const proc = Bun.spawn(
    [
      ffmpegPath,
      "-y",
      "-i",
      videoPath,
      "-vf",
      `fps=${fpsFilter},scale=640:-1,tile=${cols}x${rows}`,
      "-frames:v",
      "1",
      sheetPath,
    ],
    { stdout: "pipe", stderr: "pipe" }
  );
  await proc.exited;
}
