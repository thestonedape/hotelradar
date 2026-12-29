import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import type { AddressInfo } from "node:net";
import { TestWorkflowEnvironment } from "@temporalio/testing";
import { Worker } from "@temporalio/worker";
import { WorkflowFailedError } from "@temporalio/client";
import { ApplicationFailure, CancelledFailure } from "@temporalio/common";
import * as activities from "../src/activities";
import { taskQueue } from "../src/config";
import { createApp } from "../src/server";
import type { SearchInput, Behavior } from "../src/types";
import type { searchHotels } from "../src/workflows";

test("HotelRadar workflow scenarios", { timeout: 120_000 }, async t => {
  const env = await TestWorkflowEnvironment.createTimeSkipping();
  let ready = true;
  const server = createApp(env.client, () => ready).listen(0, "127.0.0.1");
  await new Promise<void>(resolve => server.once("listening", resolve));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  process.env.SUPPLIER_BASE_URL = base;
  const input: SearchInput = { city: "Singapore", checkIn: "2027-01-10", checkOut: "2027-01-12" };

  function start(scenarioA: Behavior = "normal", scenarioB: Behavior = "normal") {
    return env.client.workflow.start<typeof searchHotels>("searchHotels", {
      taskQueue, workflowId: randomUUID(), args: [{ ...input, scenarioA, scenarioB }],
    });
  }
  async function run(a: Behavior, b: Behavior) {
    return (await start(a, b)).result();
  }
  function failsWith(code: string) {
    return (error: unknown) => error instanceof WorkflowFailedError
      && error.cause instanceof ApplicationFailure && error.cause.type === code;
  }

  try {
    const worker = await Worker.create({
      connection: env.nativeConnection, taskQueue,
      workflowBundle: { codePath: require.resolve("../src/workflow-bundle.js") }, activities,
    });
    await worker.runUntil(async () => {
      for (const [name, a, b, supplier, price] of [
        ["A cheaper", "cheap", "normal", "A", 90],
        ["B cheaper", "normal", "normal", "B", 110],
        ["equal rate picks A", "tie", "tie", "A", 110],
        ["A fails", "error", "normal", "B", 110],
        ["one empty", "empty", "normal", "B", 110],
        ["malformed supplier response is ignored", "malformed", "normal", "B", 110],
        ["A fails twice then recovers", "flaky", "empty", "A", 120],
        ["slow A is cancelled", "slow", "normal", "B", 110],
        ["unresponsive A is cancelled", "timeout", "normal", "B", 110],
      ] as const) {
        await t.test(name, async () => {
          const started = Date.now();
          const result = await run(a, b);
          assert.equal(result.supplier, supplier);
          assert.equal(result.price, price);
          assert.equal(result.currency, "USD");
          if (a === "slow" || a === "timeout") assert.ok(Date.now() - started < 7500, "Must not wait for slow supplier");
        });
      }
      await t.test("both fail", async () => {
        await assert.rejects(run("error", "error"), failsWith("SUPPLIERS_UNAVAILABLE"));
      });
      await t.test("both empty", async () => {
        await assert.rejects(run("empty", "empty"), failsWith("NO_HOTELS"));
      });
      await t.test("user cancels mid-way", async () => {
        const handle = await start("slow", "slow");
        await new Promise(resolve => setTimeout(resolve, 400));
        await handle.cancel();
        await assert.rejects(handle.result(), (error: unknown) =>
          error instanceof WorkflowFailedError && error.cause instanceof CancelledFailure);
      });
      function searchApi(body: SearchInput, signal?: AbortSignal) {
        return fetch(`${base}/api/search-hotels`, {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body), signal,
        });
      }
      await t.test("HTTP API waits for worker readiness", async () => {
        ready = false;
        try {
          assert.equal((await fetch(`${base}/health`)).status, 503);
          assert.equal((await searchApi(input)).status, 503);
        } finally {
          ready = true;
        }
        assert.equal((await fetch(`${base}/health`)).status, 200);
      });
      await t.test("HTTP API compares destination-specific normal prices", async () => {
        for (const [city, supplier, price, currency] of [
          ["Singapore", "B", 110, "USD"], ["New Delhi", "A", 7800, "INR"],
          ["Mumbai", "B", 10200, "INR"], ["Paris", "A", 150, "USD"],
        ] as const) {
          const response = await searchApi({ ...input, city });
          assert.equal(response.status, 200);
          const rate = await response.json();
          assert.equal(rate.supplier, supplier);
          assert.equal(rate.price, price);
          assert.equal(rate.currency, currency);
        }
      });
      await t.test("Indian supplier scenarios use rupees", async () => {
        const response = await searchApi({ ...input, city: "New Delhi", scenarioA: "tie", scenarioB: "tie" });
        assert.equal(response.status, 200);
        const rate = await response.json();
        assert.equal(rate.supplier, "A");
        assert.equal(rate.price, 9000);
        assert.equal(rate.currency, "INR");
      });
      await t.test("HTTP API returns useful error statuses", async () => {
        assert.equal((await searchApi({ ...input, checkOut: input.checkIn })).status, 400);
        assert.equal((await searchApi({ ...input, scenarioA: "empty", scenarioB: "empty" })).status, 404);
        assert.equal((await searchApi({ ...input, scenarioA: "error", scenarioB: "error" })).status, 502);
      });
      await t.test("HTTP disconnect cancels the actual workflow", async context => {
        const spy = context.mock.method(env.client.workflow, "start");
        const controller = new AbortController();
        const pending = searchApi({ ...input, scenarioA: "slow", scenarioB: "slow" }, controller.signal);
        for (let i = 0; !spy.mock.calls.length && i < 100; i++) {
          await new Promise(resolve => setTimeout(resolve, 20));
        }
        assert.equal(spy.mock.calls.length, 1);
        const handle = await spy.mock.calls[0].result;
        assert.ok(handle);
        await new Promise(resolve => setTimeout(resolve, 400));
        controller.abort();
        await assert.rejects(pending, { name: "AbortError" });
        await assert.rejects(handle.result(), (error: unknown) =>
          error instanceof WorkflowFailedError && error.cause instanceof CancelledFailure);
      });
    });
  } finally {
    delete process.env.SUPPLIER_BASE_URL;
    server.closeAllConnections();
    await new Promise<void>(resolve => server.close(() => resolve()));
    await env.teardown();
  }
});
