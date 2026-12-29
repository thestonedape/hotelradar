import { NativeConnection, Worker } from "@temporalio/worker";
import path from "node:path";
import * as activities from "./activities";
import { connectionOptions, namespace, taskQueue } from "./config";

export async function runWorker(onCreated?: (worker: Worker) => void) {
  const connection = await NativeConnection.connect(connectionOptions);
  try {
    const worker = await Worker.create({
      connection, namespace, taskQueue,
      ...(__filename.endsWith(".ts")
        ? { workflowsPath: require.resolve("./workflows") }
        : { workflowBundle: { codePath: path.join(__dirname, "workflow-bundle.js") } }),
      activities,
    });
    onCreated?.(worker);
    await worker.run();
  } finally {
    await connection.close();
  }
}

if (require.main === module) {
  runWorker().catch(error => { console.error(error); process.exitCode = 1; });
}
