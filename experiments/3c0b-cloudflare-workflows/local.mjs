import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Miniflare } from "miniflare";
import ts from "typescript";

function compile(file) {
  const source = readFileSync(new URL(file, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  });
  return { type: "esm", contents: outputText };
}

export function simulator(port = 0, hostedEntry = false) {
  const modules = { "worker.mjs": compile("./worker.mts") };
  if (!hostedEntry) modules["local-http.mjs"] = compile("./local-http.mts");
  return new Miniflare({
    host: "127.0.0.1", port, cf: false, logRequests: false,
    telemetry: { enabled: false },
    workers: [{
      config: {
        name: "synthetic-worker",
        compatibilityDate: "2026-12-01",
        manifest: {
          mainModule: hostedEntry ? "worker.mjs" : "local-http.mjs",
          modulesRoot: process.cwd(),
          modules,
        },
        env: {
          SPIKE: { type: "workflow", name: "synthetic-spike", worker: "synthetic-worker", exportName: "SyntheticWorkflow" },
        },
      },
      dev: {
        rootPath: process.cwd(),
        outboundService: { type: "fetcher", handler: () => new Response(null, { status: 403 }) },
      },
    }],
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const runtime = simulator(8787);
  const url = await runtime.ready;
  console.log("Local synthetic workflow:", url.origin);
  process.once("SIGINT", () => runtime.dispose());
}
