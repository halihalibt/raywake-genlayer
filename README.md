# Raywake

[Open Raywake](https://halihalibt.github.io/raywake-genlayer/) · [Studionet contract](https://explorer-studio.genlayer.com/address/0x0Ee43b7C170899C2Fe170B0BaB7e9838703d0094) · [Source](contract.py) · [Receipts and readbacks](evidence.json)

Route light through a five-by-five mirror chamber. A player can draw any local path, but a published run must survive two checks on GenLayer. The leader traces from the west entrance. Validators start at the target and reverse their path before comparing every cell and the mirror count. The resulting replay can be checked without trusting a screenshot or a client score.

Choose a chamber. Tap an empty tile to cycle between slash, backslash and empty. Stars and striped blocks are fixed. Visit every star and exit east at the ring, then connect a pilot and record the solution. Every placed mirror counts, even off the beam. To replay an example, read its record and follow the zero-based row-major cell IDs in proof.path.

The input is [level, board] with level 0–2 and 25 row-major characters. A dot means empty. Cycles, wall hits, wrong exits and missed beacons fail. Routes are public and copyable. A record proves route validity, not first discovery or optimality.

## Integration

Deploy with no constructor arguments or use the address above on Stable Studionet, chain 61999, RPC https://studio.genlayer.com/api. The signing address owns a case-sensitive label of 1–32 ASCII letters or digits. Each pair is write-once. Use a fresh label for revisions. Reads are public and return an empty string for missing records.

With a funded Studionet signer on a genlayer-js 2.2.0 client, use a value from [examples.json](examples.json) as input.

```js
const address = "0x0Ee43b7C170899C2Fe170B0BaB7e9838703d0094"
const fees = await client.estimateTransactionFees({
  leaderTimeunitsAllocation: 600, validatorTimeunitsAllocation: 600,
  rotations: [0], appealRounds: 0
})
const hash = await client.writeContract({
  address, functionName: "submit", args: [label, JSON.stringify(input)],
  value: 0n, leaderOnly: false, fees
})
```

Wait for FINALIZED with MAJORITY_AGREE and SUCCESS before consuming the record. ACCEPTED is provisional. The protocol deposit is separate from the zero call value.

```js
const raw = await client.readContract({
  address, functionName: "lookup", args: [owner, label],
  transactionHashVariant: "latest-final"
})
const record = raw ? JSON.parse(raw) : null
```

The proof is deterministic. GenLayer runs a custom leader and validator comparison over the submitted input without an external data feed or model. A failed check creates no record. The network provides shared execution and ordered public storage. The arithmetic can also be reproduced offline.

## Browser

Run `npm ci`, `npm run build` and `python -m http.server 8080 -d docs`. Connect an injected EIP-1193 wallet with test GEN. A pending transaction is tracked in local storage on this device. Refresh to resume polling. Disconnecting clears the local wallet selection only. The public examples can be read without signing.

## Verification

Run `python -m unittest -v` with Python 3.11+ from this directory. The offline host adapter exercises the real callback, forged outputs, replay protection and invalid input. The evidence file contains selected RPC fields, including the actual votes, source SHA-256 and finalized records. Inspect each transaction using the links below or query eth_getTransactionByHash.

- [deploy](https://explorer-studio.genlayer.com/transactions/0x1d3f2f93c1129b7b4eda3e3ff18f0781c10461ec10b0d46a24eed1584d6de609) · FINALIZED / SUCCESS / MAJORITY_AGREE
- [one](https://explorer-studio.genlayer.com/transactions/0x0894db0babd01e392bfc6b6a1b7d5ed197ae0c0d21192c11f83d63c53714bbdb) · FINALIZED / SUCCESS / MAJORITY_AGREE
- [two](https://explorer-studio.genlayer.com/transactions/0x8078f6c838d2a24b0cb8172b29971d803de86a78461f156b88ed3c7357f3190a) · FINALIZED / SUCCESS / MAJORITY_AGREE
- [three](https://explorer-studio.genlayer.com/transactions/0xf68dad084bca9a30ebc95236d19d2441f03c691ff10ace64cd6a769c6313d79b) · FINALIZED / SUCCESS / MAJORITY_AGREE
- [r983863b8bd344bc6](https://explorer-studio.genlayer.com/transactions/0x94910e78fe86985c92bd954f9c541a3cc4bf057fe7ca46952be0a665c95f9dda) · FINALIZED / SUCCESS / MAJORITY_AGREE
