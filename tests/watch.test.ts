import test from "node:test";
import assert from "node:assert/strict";

import { BalanceJournal, formatDelta, formatWei } from "../src/watch.ts";
import { normalizeAddress, parseQuantity, readEnvelope, RpcFailure } from "../src/rpc.ts";

test("formatWei renders whole ether", () => {
  assert.equal(formatWei(1_000_000_000_000_000_000n), "1");
});

test("formatWei keeps fractional digits", () => {
  assert.equal(formatWei(1_500_000_000_000_000_000n), "1.5");
});

test("formatWei handles negative values", () => {
  assert.equal(formatWei(-250_000_000_000_000_000n), "-0.25");
});

test("formatDelta marks the first sample", () => {
  assert.equal(formatDelta(null), "initial");
  assert.equal(formatDelta(0n), "unchanged");
  assert.equal(formatDelta(1_000_000_000_000_000_000n), "+1");
  assert.equal(formatDelta(-1_000_000_000_000_000_000n), "-1");
});

test("journal records deltas between samples", () => {
  const journal = new BalanceJournal();
  journal.record(10n, "2024-01-01T00:00:00.000Z");
  journal.record(4n, "2024-01-01T00:00:05.000Z");
  journal.record(9n, "2024-01-01T00:00:10.000Z");
  assert.equal(journal.entries.length, 3);
  assert.equal(journal.entries[1].delta, -6n);
  const summary = journal.summary();
  assert.equal(summary.increases, 1);
  assert.equal(summary.decreases, 1);
  assert.equal(summary.net, -1n);
});

test("empty journal reports zero samples", () => {
  const journal = new BalanceJournal();
  const summary = journal.summary();
  assert.equal(summary.samples, 0);
  assert.equal(summary.increases, 0);
  assert.equal(summary.decreases, 0);
  assert.equal(summary.net, 0n);
});

test("repeated balance records an unchanged delta", () => {
  const journal = new BalanceJournal();
  journal.record(5n, "2024-01-01T00:00:00.000Z");
  const second = journal.record(5n, "2024-01-01T00:00:05.000Z");
  assert.equal(second.delta, 0n);
  assert.equal(formatDelta(second.delta), "unchanged");
});

test("parseQuantity accepts hex quantities", () => {
  assert.equal(parseQuantity("0x10"), 16n);
  assert.throws(() => parseQuantity("16"), RpcFailure);
});

test("readEnvelope surfaces rpc errors", () => {
  assert.equal(readEnvelope({ result: "0x1" }), "0x1");
  assert.throws(() => readEnvelope({ error: { code: -32000, message: "boom" } }), /boom/);
});

test("normalizeAddress lowercases and rejects junk", () => {
  assert.equal(
    normalizeAddress("0xABCDEF0123456789ABCDEF0123456789ABCDEF01"),
    "0xabcdef0123456789abcdef0123456789abcdef01",
  );
  assert.throws(() => normalizeAddress("0x123"), RpcFailure);
});
