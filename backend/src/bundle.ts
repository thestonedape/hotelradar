import { bundleWorkflowCode } from "@temporalio/worker";
import { writeFile } from "node:fs/promises";
import path from "node:path";

async function main() {
  const { code } = await bundleWorkflowCode({ workflowsPath: require.resolve("./workflows") });
  await writeFile(path.join(__dirname, "workflow-bundle.js"), code);
}

main().catch(error => { console.error(error); process.exitCode = 1; });
