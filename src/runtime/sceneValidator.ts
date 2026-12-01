import { pathToFileURL } from "node:url";
import { launchBrowser } from "../render/browserLauncher.ts";

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

export async function validateSceneHtml(
  htmlPath: string,
  chromePath: string,
  width: number,
  height: number,
  totalDurationSec: number
): Promise<ValidationResult> {
  const errors: string[] = [];
  const browser = await launchBrowser(chromePath);

  try {
    const page = await browser.newPage({
      viewport: { width, height },
      deviceScaleFactor: 1,
    });

    page.on("pageerror", (err) => errors.push(`PageError: ${err.message}`));
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        errors.push(`ConsoleError: ${msg.text()}`);
      }
    });

    const url = `${pathToFileURL(htmlPath).href}?headless=1`;
    await page.goto(url, { waitUntil: "load", timeout: 15000 });

    const hasRenderFn = await page.evaluate(
      () =>
        typeof (globalThis as Record<string, unknown>).renderAtTime ===
        "function"
    );
    if (!hasRenderFn) {
      errors.push("Missing global window.renderAtTime(t, frame, total) function.");
    }

    const checkpoints = [0, totalDurationSec * 0.25, totalDurationSec * 0.6, Math.max(0, totalDurationSec - 0.05)];
    for (const t of checkpoints) {
      try {
        await page.evaluate((ts) => {
          const g = globalThis as Record<string, unknown>;
          const tick = g.__ENGINE_TICK__ as (
            tSec: number,
            frame: number,
            total: number
          ) => void;
          tick(ts, Math.round(ts * 30), 300);
        }, t);
      } catch (err) {
        errors.push(
          `Tick failed at t=${t.toFixed(2)}s: ${
            err instanceof Error ? err.message : String(err)
          }`
        );
      }
    }
  } finally {
    await browser.close();
  }

  return { valid: errors.length === 0, errors };
}
