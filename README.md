# Raywake

[Open Raywake](https://halihalibt.github.io/raywake-genlayer/) · [Contract](https://explorer-studio.genlayer.com/address/0x69DA8e01B076eaF6f06467F26b6dB437acA29e0c) · [Source](contract.py) · [Receipts](evidence.json)

One player writes a route condition in plain language. Other wallets compete on a shared mirror board. The fewest mirrors win only if independent GenLayer judgments agree the route meets the published brief. Identical physical paths can receive different rulings under different challenges.

## Play

Select Write a challenge, choose a chamber and describe an observable route condition. Publish the brief, then share the address:label ID from the finalized record. A challenger can load that ID, tap tiles to rotate mirrors and enter after lighting every star and reaching the ring. The leaderboard keeps the first entry at a tied mirror count.

The opening call takes [level, brief], level 0–2 and 10–220 characters. Entries take [level, board, challenge ID]. Use a 25-character row-major string with dots and both diagonal mirrors. The contract rejects occupied tiles, missed beacons, wall hits and incorrect exits. It checks the trace in both directions. Only then do validators independently interpret the fixed brief against the ordered cells, row extrema and mirror count. Exact agreement on PASS, FAIL or REVIEW is required. All resolved entries count. Only PASS can replace a champion. An empty champion and best 26 indicate no qualifying run.

[Example](examples.json) two and six use the same board. The first avoids the top row and passes. The second must reach that row and fails. Example four returned an invalid judgment and was retried under six. A challenge read returns its current standing and can differ from its opening state.

Briefs, boards and entries are public and copyable. No uniqueness of people or optimality is claimed. Subjective briefs, model mistakes and prompt injection remain limitations. Previous [route certificates](https://github.com/halihalibt/raywake-genlayer/tree/411d85ffb84d2114c92617eec8a4fc7bf394d8a7) remain separate from this competition.

## Browser

Run `npm ci`, `npm run build` and `python -m http.server 8080 -d docs`. Use an injected EIP-1193 wallet with test GEN. Pending transactions are saved locally for refresh recovery. Read examples without connecting. The browser evidence used an injected test provider with a separate test signer.

## Calls and verification

Use Stable Studionet 61999 at https://studio.genlayer.com/api. The constructor takes no arguments. Choose a fresh case-sensitive alphanumeric ASCII label of 1–32 characters per wallet and a value from [examples.json](examples.json). With a funded genlayer-js 2.2.0 client and the sender address as owner, submit the input as JSON.

```js
const address = "0x69DA8e01B076eaF6f06467F26b6dB437acA29e0c"
const fees = await client.estimateTransactionFees({
  leaderTimeunitsAllocation: 600, validatorTimeunitsAllocation: 600,
  rotations: [0], appealRounds: 0
})
const hash = await client.writeContract({
  address, functionName: "submit", args: [label, JSON.stringify(input)],
  fees, value: 0n, leaderOnly: false
})
```

The protocol deposit is separate from call value. Wait for FINALIZED with MAJORITY_AGREE and SUCCESS using eth_getTransactionByHash. ACCEPTED is provisional. A failed attempt is listed separately from successful state changes below.

```js
const raw = await client.readContract({
  address, functionName: "lookup", args: [owner, label],
  transactionHashVariant: "latest-final"
})
const record = raw ? JSON.parse(raw) : null
```

Run `python -m unittest -v` from this directory with Python 3.11+. Offline tests substitute the host and use controlled observations. The [live evidence](evidence.json) contains selected receipt fields, votes, deployment source digest and finalized readbacks. All inputs are public.

- [deploy](https://explorer-studio.genlayer.com/transactions/0x434e084388789fa8b066eaa333ad0c6f9d85c2e34763344a066614cd583e95a7) · SUCCESS · Deployment
- [one](https://explorer-studio.genlayer.com/transactions/0x6a419b922cc5b90e752305865a7a1fd28a257497ed737ac3cc683e93d955182b) · SUCCESS · OPEN
- [three](https://explorer-studio.genlayer.com/transactions/0x9c8243a7ee34aab3abfb166f4bde68f2e237dc4228170a8540bf5c24e3211a1f) · SUCCESS · OPEN
- [five](https://explorer-studio.genlayer.com/transactions/0x32ec0eb26e2cb1579d3357583ccff7a874c37b623d0e77d292f3d288267c2d1b) · SUCCESS · OPEN
- [two](https://explorer-studio.genlayer.com/transactions/0x0e16064980ca10b6aad763c39bf81bbd9b68c6fdc32dcaed9f8f1a6b2bed7e00) · SUCCESS · PASS
- [four](https://explorer-studio.genlayer.com/transactions/0xcf51b1fdf17cf9bce97cc4e27951089728ac3be8101692111babf47ec1646850) · ERROR · ValueError: invalid judgment
- [six](https://explorer-studio.genlayer.com/transactions/0xf32a33a53f023d3a88ac281bf58748a820dbd48ffabe5368421099aab22c3f80) · SUCCESS · FAIL
- [rc3f25b51b7324f3a](https://explorer-studio.genlayer.com/transactions/0xbc69407ba6c7425fa4d483a97f081a64cb3b830adc1a874a1c5644cdf3fcbf4e) · SUCCESS · PASS
- [seven](https://explorer-studio.genlayer.com/transactions/0x58dfa41378046ee590b277bf5bc07fdb912f4776700a1d52377982a1b0cd5957) · SUCCESS · OPEN
- [eight](https://explorer-studio.genlayer.com/transactions/0x5f11a69e40fff53472655b727a6457054d12f15b868d4376a4c50a6fecd3fc36) · SUCCESS · OPEN
