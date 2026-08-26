#!/usr/bin/env node
import { pathToFileURL } from "node:url";

import { fetchBalance, normalizeAddress } from "./rpc.ts";
import { BalanceJournal, formatDelta, formatLine } from "./watch.ts";

export type CliOptions = {
  address: string;
  rpc: string;
  intervalMs: number;
  count: number;
  json: boolean;
};

export const USAGE = "usage: wwatch <address> [--rpc URL] [--interval MS] [--count N] [--json]";

export class UsageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UsageError";
  }
}

function toPositiveInt(value: string, flag: string): number {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new UsageError(`${flag} expects a positive integer`);
  }
  return parsed;
}

export function parseArgs(argv: string[]): CliOptions {
  const options: CliOptions = {
    address: "",
    rpc: "http://localhost:8545",
    intervalMs: 5000,
    count: 3,
    json: false,
  };
  const positional: string[] = [];
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (token === "--json") {
      options.json = true;
    } else if (token === "--rpc" || token === "--interval" || token === "--count") {
      const value = argv[index + 1];
      if (value === undefined) {
        throw new UsageError(`missing value for ${token}`);
      }
      index += 1;
      if (token === "--rpc") options.rpc = value;
      if (token === "--interval") options.intervalMs = toPositiveInt(value, token);
      if (token === "--count") options.count = toPositiveInt(value, token);
    } else if (token.startsWith("--")) {
      throw new UsageError(`unknown flag ${token}`);
    } else {
      positional.push(token);
    }
  }
  if (positional.length !== 1) {
    throw new UsageError("expected exactly one address");
  }
  try {
    options.address = normalizeAddress(positional[0]);
  } catch {
    throw new UsageError(`invalid address ${positional[0]}`);
  }
  return options;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function main(argv: string[]): Promise<number> {
  let options: CliOptions;
  try {
    options = parseArgs(argv);
  } catch (error) {
    if (error instanceof UsageError) {
      console.error(`wwatch: ${error.message}`);
      console.error(USAGE);
      return 2;
    }
    throw error;
  }
  const journal = new BalanceJournal();
  for (let tick = 0; tick < options.count; tick += 1) {
    if (tick > 0) {
      await sleep(options.intervalMs);
    }
    try {
      const sample = await fetchBalance({ url: options.rpc, timeoutMs: 4000 }, options.address);
      const entry = journal.record(sample.wei, sample.observedAt);
      if (options.json) {
        const delta = entry.delta === null ? null : entry.delta.toString();
        console.log(JSON.stringify({ at: entry.at, wei: entry.wei.toString(), delta }));
      } else {
        console.log(formatLine(sample.address, entry));
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.error(`wwatch: rpc failure: ${message}`);
      return 3;
    }
  }
  if (!options.json) {
    const summary = journal.summary();
    console.log(
      `samples=${summary.samples} up=${summary.increases} down=${summary.decreases} net=${formatDelta(summary.net)}`,
    );
  }
  return 0;
}

const entrypoint = process.argv[1];
if (entrypoint !== undefined && import.meta.url === pathToFileURL(entrypoint).href) {
  main(process.argv.slice(2)).then((code) => {
    process.exitCode = code;
  });
}
