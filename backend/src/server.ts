import express from "express";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { Client, Connection, WorkflowFailedError, type WorkflowHandle } from "@temporalio/client";
import { ApplicationFailure } from "@temporalio/common";
import type { Worker } from "@temporalio/worker";
import { connectionOptions, namespace, taskQueue } from "./config";
import { supplierEndpoint } from "./suppliers";
import { behaviors, type SearchInput } from "./types";
import type { searchHotels } from "./workflows";

function validDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function validSearch(input: unknown): input is SearchInput {
  if (!input || typeof input !== "object") return false;
  const { city, checkIn, checkOut, scenarioA, scenarioB } = input as Partial<SearchInput>;
  return typeof city === "string" && city.trim().length > 0 && city.trim().length <= 100
    && validDate(checkIn) && validDate(checkOut) && checkIn < checkOut
    && [scenarioA, scenarioB].every(value => value === undefined || behaviors.includes(value));
}

export function createApp(client: Client, isReady = () => true) {
  const app = express();
  app.use(express.json({ limit: "16kb" }));
  app.get("/supplierA/hotels", supplierEndpoint("A"));
  app.get("/supplierB/hotels", supplierEndpoint("B"));
  app.get("/health", (_, res) => {
    const ready = isReady();
    res.status(ready ? 200 : 503).json({ status: ready ? "ok" : "not ready" });
  });

  app.post("/api/search-hotels", async (req, res) => {
    if (!isReady()) {
      res.status(503).json({ error: "Search service is starting. Please try again." });
      return;
    }
    if (!validSearch(req.body)) {
      res.status(400).json({ error: "Enter a city and valid dates (check-out after check-in)." });
      return;
    }

    const { city, checkIn, checkOut, scenarioA, scenarioB } = req.body;
    let handle: WorkflowHandle<typeof searchHotels> | undefined;
    let disconnected = false;
    const cancel = () => {
      if (res.writableEnded) return;
      disconnected = true;
      if (handle) void handle.cancel().catch(error => console.error("Cancel failed", error));
    };
    res.once("close", cancel);
    try {
      handle = await client.workflow.start<typeof searchHotels>("searchHotels", {
        taskQueue,
        workflowId: `hotel-search-${randomUUID()}`,
        workflowExecutionTimeout: "20 seconds",
        args: [{ city: city.trim(), checkIn, checkOut, scenarioA, scenarioB }],
      });
      if (disconnected) {
        await handle.cancel();
        return;
      }
      const rate = await handle.result();
      if (!disconnected) res.json(rate);
    } catch (error) {
      if (disconnected) return;
      const cause = error instanceof WorkflowFailedError ? error.cause : undefined;
      if (cause instanceof ApplicationFailure && cause.type === "NO_HOTELS") {
        res.status(404).json({ error: cause.message });
      } else if (cause instanceof ApplicationFailure && cause.type === "SUPPLIERS_UNAVAILABLE") {
        res.status(502).json({ error: cause.message });
      } else {
        console.error(error);
        res.status(503).json({ error: "Search unavailable. Please try again." });
      }
    } finally {
      res.off("close", cancel);
    }
  });

  // Vite fingerprints assets; cache those files without caching the HTML entry point.
  const frontend = path.resolve(__dirname, __filename.endsWith(".ts") ? "../../frontend/dist" : "../../../frontend/dist");
  app.use("/assets", express.static(path.join(frontend, "assets"), { maxAge: "1y", immutable: true }));
  app.use(express.static(frontend));
  app.get("/results", (_, res) => res.sendFile(path.join(frontend, "index.html")));
  return app;
}

async function main() {
  const connection = await Connection.connect(connectionOptions);
  const client = new Client({ connection, namespace });
  const port = Number(process.env.PORT ?? 3001);
  const combined = process.argv.includes("--with-worker");
  let worker: Worker | undefined;
  const server = createApp(client, () => !combined || worker?.getState() === "RUNNING")
    .listen(port, "0.0.0.0", () => console.log(`HotelRadar listening on ${port}`));
  if (combined) {
    try {
      const { runWorker } = await import("./worker");
      await runWorker(created => { worker = created; });
    } finally {
      server.closeAllConnections();
      server.close();
      await connection.close();
    }
  }
}

if (require.main === module) {
  main().catch(error => { console.error(error); process.exit(1); });
}
