import fs from "node:fs";
import path from "node:path";

let cachedVendorScripts: string | null = null;

export function getVendorScriptsHtml(): string {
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

  cachedVendorScripts = [
    gsapJs ? `<script id="vendor-gsap">\n${gsapJs}\n</script>` : "",
    lucideJs ? `<script id="vendor-lucide">\n${lucideJs}\n</script>` : "",
  ]
    .filter(Boolean)
    .join("\n");

  return cachedVendorScripts;
}
