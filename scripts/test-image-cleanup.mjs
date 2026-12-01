import { runIntegration } from "./lib/integration-runner.mjs";

await runIntegration({
  name: "image-cleanup", folder: "Patch Image Cleanup Tests",
  script: new URL("./image-cleanup-integration.js", import.meta.url),
});
