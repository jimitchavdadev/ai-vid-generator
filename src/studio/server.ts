import fs from "node:fs/promises";
import path from "node:path";
import type { EngineConfig } from "../config.ts";
import { runVideoEngine } from "../pipeline/orchestrator.ts";
import type { VideoOptions } from "../types/brief.ts";
import type { PipelineResult, ProgressEvent } from "../types/pipeline.ts";
import { renderStudioUiHtml } from "./uiHtml.ts";

interface StudioJob {
  id: string;
  status: "running" | "done" | "error";
  events: ProgressEvent[];
  result?: PipelineResult;
  runDirName?: string;
  error?: string;
}

const jobs = new Map<string, StudioJob>();

export function startStudioServer(config: EngineConfig): void {
  const server = Bun.serve({
    port: config.studioPort,
    async fetch(req) {
      const url = new URL(req.url);

      if (req.method === "GET" && url.pathname === "/") {
        return new Response(renderStudioUiHtml(), {
          headers: { "Content-Type": "text/html; charset=utf-8" },
        });
      }

      if (req.method === "POST" && url.pathname === "/api/generate") {
        const body = (await req.json()) as {
          prompt?: string;
          options?: VideoOptions;
        };
        const prompt = body.prompt?.trim();
        if (!prompt) {
          return Response.json({ error: "Prompt is required." }, { status: 400 });
        }

        const id = crypto.randomUUID().slice(0, 8);
        const job: StudioJob = { id, status: "running", events: [] };
        jobs.set(id, job);

        runVideoEngine(config, prompt, body.options ?? {}, (ev) => {
          job.events.push(ev);
        })
          .then((result) => {
            job.status = "done";
            job.result = result;
            job.runDirName = path.basename(result.artifacts.outputDir);
          })
          .catch((err) => {
            job.status = "error";
            job.error = err instanceof Error ? err.message : String(err);
          });

        return Response.json({ jobId: id });
      }

      if (req.method === "GET" && url.pathname.startsWith("/api/jobs/")) {
        const id = url.pathname.replace("/api/jobs/", "");
        const job = jobs.get(id);
        if (!job) {
          return Response.json({ error: "Job not found" }, { status: 404 });
        }
        return Response.json(job);
      }

      if (req.method === "GET" && url.pathname.startsWith("/api/artifacts/")) {
        return serveArtifact(config.outputRootDir, url.pathname);
      }

      return new Response("Not Found", { status: 404 });
    },
  });

  console.log(`AI Motion Video Studio running at http://localhost:${server.port}`);
}

async function serveArtifact(
  outputRootDir: string,
  pathname: string
): Promise<Response> {
  const rel = pathname.replace(/^\/api\/artifacts\//, "");
  const segments = rel.split("/").filter(Boolean);
  if (segments.length !== 2) {
    return new Response("Invalid artifact path", { status: 400 });
  }

  const safePath = path.resolve(outputRootDir, segments[0]!, segments[1]!);
  if (!safePath.startsWith(path.resolve(outputRootDir) + path.sep)) {
    return new Response("Forbidden", { status: 403 });
  }

  try {
    await fs.access(safePath);
    return new Response(Bun.file(safePath));
  } catch {
    return new Response("Not Found", { status: 404 });
  }
}
