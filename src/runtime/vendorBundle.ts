import fs from "node:fs";
import os from "node:os";
import path from "node:path";

let cachedVendorScripts: string | null = null;

async function buildThreeIife(): Promise<string> {
  const threeMod = path.resolve(
    process.cwd(),
    "node_modules/three/build/three.module.js"
  );
  if (!fs.existsSync(threeMod)) return "";

  const entryTmp = path.join(os.tmpdir(), `three-entry-${process.pid}.ts`);
  fs.writeFileSync(
    entryTmp,
    `import * as THREE from ${JSON.stringify(threeMod)}; (globalThis as { THREE?: unknown }).THREE = THREE;`,
    "utf8"
  );
  try {
    const out = await Bun.build({
      entrypoints: [entryTmp],
      minify: true,
      format: "iife",
    });
    return out.outputs[0] ? await out.outputs[0].text() : "";
  } finally {
    fs.rmSync(entryTmp, { force: true });
  }
}

export async function getVendorScriptsHtml(): Promise<string> {
  if (cachedVendorScripts !== null) {
    return cachedVendorScripts;
  }

  const gsapPath = path.resolve(
    process.cwd(),
    "node_modules/gsap/dist/gsap.min.js"
  );
  const lucidePath = path.resolve(
    process.cwd(),
    "node_modules/lucide/dist/umd/lucide.min.js"
  );

  const gsapJs = fs.existsSync(gsapPath) ? fs.readFileSync(gsapPath, "utf8") : "";
  const lucideJs = fs.existsSync(lucidePath)
    ? fs.readFileSync(lucidePath, "utf8")
    : "";
  const threeJs = await buildThreeIife();

  cachedVendorScripts = [
    threeJs ? `<script id="vendor-three">\n${threeJs}\n</script>` : "",
    gsapJs ? `<script id="vendor-gsap">\n${gsapJs}\n</script>` : "",
    lucideJs ? `<script id="vendor-lucide">\n${lucideJs}\n</script>` : "",
  ]
    .filter(Boolean)
    .join("\n");

  return cachedVendorScripts;
}
