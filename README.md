# wwatch-cli

Polls a JSON-RPC endpoint for a single address balance and reports every delta
between samples. One process, one address, no persistence, and no dependencies
beyond the Node standard library.

## Quick start

```sh
node --experimental-strip-types src/cli.ts 0x1111111111111111111111111111111111111111 --rpc http://localhost:8545
```

The repository is small enough to clone and run directly:

```sh
git clone https://github.com/owerladder1b/wwatch-cli
cd wwatch-cli
node --experimental-strip-types src/cli.ts 0x1111111111111111111111111111111111111111 --count 2 --interval 1000
```

## Flags

| Flag | Default | Meaning |
| --- | --- | --- |
| `<address>` | required | 20-byte hex address, case insensitive |
| `--rpc <url>` | `http://localhost:8545` | endpoint used for `eth_getBalance` |
| `--interval <ms>` | `5000` | delay between samples |
| `--count <n>` | `3` | samples taken before exit |
| `--json` | off | one JSON object per sample instead of text |

Exit codes: `0` clean run, `2` bad invocation, `3` RPC failure. The address is
normalized to lowercase before the first request.

## Sample output

```text
$ node --experimental-strip-types src/cli.ts 0x1111... --count 3 --interval 1000
2024-05-02T09:00:00.000Z 0x1111... 1.5 ETH delta=initial
2024-05-02T09:00:01.000Z 0x1111... 1.25 ETH delta=-0.25
2024-05-02T09:00:02.000Z 0x1111... 1.75 ETH delta=+0.5
samples=3 up=1 down=1 net=+0.25
```

The journal keeps every sample in memory. With `--json` each line carries `at`,
`wei`, and `delta` as decimal strings, and the closing summary is omitted.

## Tests

```sh
node --experimental-strip-types --test tests/
```

Coverage focuses on hex quantity parsing, address normalization, envelope error
handling, and delta bookkeeping; no test opens a socket.
