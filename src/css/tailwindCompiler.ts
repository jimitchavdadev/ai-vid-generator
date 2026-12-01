import { compile } from "@tailwindcss/node";
import { Scanner } from "@tailwindcss/oxide";

let cachedCompiler: Awaited<ReturnType<typeof compile>> | null = null;

async function getCompiler() {
  if (!cachedCompiler) {
    cachedCompiler = await compile(`@import "tailwindcss";`, {
      base: process.cwd(),
      onDependency: () => {},
    });
  }
  return cachedCompiler;
}

export async function compileTailwindFromHtml(
  htmlContent: string,
  extraCss = ""
): Promise<string> {
  const scanner = new Scanner({});
  const candidates = scanner.scanFiles([
    { content: htmlContent, extension: "html" },
  ]);

  const compiler = await getCompiler();
  const baseCss = compiler.build(candidates);

  if (!extraCss.trim()) {
    return baseCss;
  }

  const customCompiler = await compile(
    `@import "tailwindcss";\n${extraCss}`,
    {
      base: process.cwd(),
      onDependency: () => {},
    }
  );
  return customCompiler.build(candidates);
}
