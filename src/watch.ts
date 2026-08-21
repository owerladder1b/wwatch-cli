export type JournalEntry = {
  at: string;
  wei: bigint;
  delta: bigint | null;
};

export type WatchSummary = {
  samples: number;
  increases: number;
  decreases: number;
  net: bigint;
};

export function formatWei(wei: bigint, decimals = 18): string {
  const negative = wei < 0n;
  const abs = negative ? -wei : wei;
  const base = 10n ** BigInt(decimals);
  const whole = abs / base;
  const fraction = abs % base;
  const digits = fraction.toString().padStart(decimals, "0").replace(/0+$/, "");
  const sign = negative ? "-" : "";
  return digits.length > 0 ? `${sign}${whole}.${digits}` : `${sign}${whole}`;
}

export function formatDelta(delta: bigint | null): string {
  if (delta === null) return "initial";
  if (delta === 0n) return "unchanged";
  const sign = delta > 0n ? "+" : "-";
  const abs = delta < 0n ? -delta : delta;
  return `${sign}${formatWei(abs)}`;
}

export class BalanceJournal {
  readonly entries: JournalEntry[] = [];

  get last(): bigint | null {
    const tail = this.entries[this.entries.length - 1];
    return tail === undefined ? null : tail.wei;
  }

  record(wei: bigint, at: string): JournalEntry {
    const previous = this.last;
    const delta = previous === null ? null : wei - previous;
    const entry: JournalEntry = { at, wei, delta };
    this.entries.push(entry);
    return entry;
  }

  summary(): WatchSummary {
    let increases = 0;
    let decreases = 0;
    for (const entry of this.entries) {
      if (entry.delta === null) continue;
      if (entry.delta > 0n) increases += 1;
      if (entry.delta < 0n) decreases += 1;
    }
    const first = this.entries[0];
    const last = this.entries[this.entries.length - 1];
    const net = first === undefined || last === undefined ? 0n : last.wei - first.wei;
    return { samples: this.entries.length, increases, decreases, net };
  }
}

export function formatLine(address: string, entry: JournalEntry): string {
  return `${entry.at} ${address} ${formatWei(entry.wei)} ETH delta=${formatDelta(entry.delta)}`;
}
