import type { Page } from "playwright-core";

export interface LumaStats {
  stdDev: number;
  lumaSample: Uint8Array;
}

export async function computePngLumaStats(
  page: Page,
  png: Buffer
): Promise<LumaStats> {
  const b64 = png.toString("base64");
  const res = await page.evaluate(async (dataUrl) => {
    const g = globalThis as unknown as {
      Image: new () => { src: string; onload: () => void; onerror: () => void };
      document: { createElement: (t: string) => unknown };
    };
    const img = new g.Image();
    await new Promise<void>((r) => {
      const timer = setTimeout(r, 1500);
      img.onload = () => { clearTimeout(timer); r(); };
      img.onerror = () => { clearTimeout(timer); r(); };
      img.src = dataUrl;
    });
    const canvas = g.document.createElement("canvas") as {
      width: number;
      height: number;
      getContext: (t: string) => {
        drawImage: (i: unknown, x: number, y: number, w: number, h: number) => void;
        getImageData: (x: number, y: number, w: number, h: number) => {
          data: Uint8ClampedArray;
        };
      };
    };
    canvas.width = 64;
    canvas.height = 36;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0, 64, 36);
    const data = ctx.getImageData(0, 0, 64, 36).data;
    const lumas: number[] = [];
    let sum = 0;
    for (let i = 0; i < data.length; i += 4) {
      const y = 0.2126 * data[i]! + 0.7152 * data[i + 1]! + 0.0722 * data[i + 2]!;
      lumas.push(Math.round(y));
      sum += y;
    }
    const mean = sum / lumas.length;
    const variance =
      lumas.reduce((acc, v) => acc + (v - mean) ** 2, 0) / lumas.length;
    return { stdDev: Math.sqrt(variance), lumas };
  }, `data:image/png;base64,${b64}`);

  return { stdDev: res.stdDev, lumaSample: Uint8Array.from(res.lumas) };
}

export function changedPixelRatio(a: Uint8Array, b: Uint8Array): number {
  const n = Math.min(a.length, b.length);
  if (n === 0) return 0;
  let changed = 0;
  for (let i = 0; i < n; i++) {
    if (Math.abs(a[i]! - b[i]!) > 10) changed++;
  }
  return changed / n;
}
