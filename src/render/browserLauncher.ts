import { chromium, type Browser } from "playwright-core";

export async function launchBrowser(chromePath: string): Promise<Browser> {
  return chromium.launch({
    executablePath: chromePath,
    headless: true,
    args: [
      "--no-sandbox",
      "--disable-setuid-sandbox",
      "--disable-dev-shm-usage",
      "--disable-gpu-sandbox",
      "--hide-scrollbars",
      "--mute-audio",
    ],
  });
}
