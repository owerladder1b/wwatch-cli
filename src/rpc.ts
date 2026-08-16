import { request } from "node:http";

export type RpcTarget = {
  url: string;
  timeoutMs: number;
};

export type BalanceSample = {
  address: string;
  wei: bigint;
  observedAt: string;
};

export class RpcFailure extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "RpcFailure";
    this.status = status;
  }
}

const HEX_QUANTITY = /^0x[0-9a-fA-F]+$/;
const ADDRESS = /^0x[0-9a-fA-F]{40}$/;

export function parseQuantity(value: unknown): bigint {
  if (typeof value !== "string" || !HEX_QUANTITY.test(value)) {
    throw new RpcFailure(`not a hex quantity: ${String(value)}`, 0);
  }
  return BigInt(value);
}

export function normalizeAddress(value: string): string {
  const trimmed = value.trim();
  if (!ADDRESS.test(trimmed)) {
    throw new RpcFailure(`invalid address: ${value}`, 0);
  }
  return trimmed.toLowerCase();
}

type JsonRpcEnvelope = {
  result?: unknown;
  error?: { code?: number; message?: string };
};

export function readEnvelope(payload: unknown): unknown {
  if (typeof payload !== "object" || payload === null) {
    throw new RpcFailure("empty rpc payload", 0);
  }
  const envelope = payload as JsonRpcEnvelope;
  if (envelope.error) {
    throw new RpcFailure(envelope.error.message ?? "rpc error", envelope.error.code ?? 0);
  }
  if (envelope.result === undefined) {
    throw new RpcFailure("missing rpc result", 0);
  }
  return envelope.result;
}

function postJson(target: RpcTarget, body: string): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const endpoint = new URL(target.url);
    const req = request(
      {
        hostname: endpoint.hostname,
        port: endpoint.port || undefined,
        path: `${endpoint.pathname}${endpoint.search}`,
        method: "POST",
        headers: {
          "content-type": "application/json",
          "content-length": Buffer.byteLength(body),
        },
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on("data", (chunk: Buffer) => chunks.push(chunk));
        res.on("end", () => {
          const status = res.statusCode ?? 0;
          if (status >= 400) {
            reject(new RpcFailure(`http ${status}`, status));
            return;
          }
          try {
            resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")));
          } catch {
            reject(new RpcFailure("invalid json response", status));
          }
        });
      },
    );
    req.setTimeout(target.timeoutMs, () => {
      req.destroy(new RpcFailure("rpc timeout", 0));
    });
    req.on("error", (error) => reject(error));
    req.write(body);
    req.end();
  });
}

export async function fetchBalance(target: RpcTarget, address: string): Promise<BalanceSample> {
  const body = JSON.stringify({
    jsonrpc: "2.0",
    id: 1,
    method: "eth_getBalance",
    params: [address, "latest"],
  });
  const payload = await postJson(target, body);
  return {
    address,
    wei: parseQuantity(readEnvelope(payload)),
    observedAt: new Date().toISOString(),
  };
}
