import { createClient } from "genlayer-js";
import { studionet } from "genlayer-js/chains";
const address = "0x69DA8e01B076eaF6f06467F26b6dB437acA29e0c",
  rpc = "https://studio.genlayer.com/api",
  explorer = "https://explorer-studio.genlayer.com/",
  key = "track" + address,
  client = createClient({ chain: studionet });
const el = (id) => document.getElementById(id),
  say = (m) => (el("notice").textContent = m);
const p = window.ethereum || window.okxwallet;
let user = "",
  busy = false;
function update() {
  el("send").disabled = busy || !user || !payload();
  el("wallet").textContent = user
    ? user.slice(0, 6) + "…" + user.slice(-4) + " ×"
    : el("wallet").dataset.title;
}
el("contract").href = explorer + "address/" + address;
el("wallet").onclick = async () => {
  try {
    if (user) {
      user = "";
      update();
      return;
    }
    if (!p) throw Error("Open in a browser with an injected EVM wallet.");
    const [a] = await p.request({ method: "eth_requestAccounts" });
    if (Number(await p.request({ method: "eth_chainId" })) !== 61999) {
      try {
        await p.request({
          method: "wallet_switchEthereumChain",
          params: [{ chainId: "0xf22f" }],
        });
      } catch (e) {
        if (e.code !== 4902) throw e;
        await p.request({
          method: "wallet_addEthereumChain",
          params: [
            {
              chainId: "0xf22f",
              chainName: "GenLayer Studionet",
              rpcUrls: [rpc],
              nativeCurrency: { name: "GEN", symbol: "GEN", decimals: 18 },
            },
          ],
        });
      }
    }
    if (Number(await p.request({ method: "eth_chainId" })) !== 61999)
      throw Error("Switch to Studionet 61999.");
    user = a;
    update();
  } catch (e) {
    say(e.message);
  }
};
for (const event of ["accountsChanged", "chainChanged", "disconnect"])
  p?.on?.(event, () => {
    user = "";
    update();
  });
async function read(owner, label) {
  const raw = await client.readContract({
    address,
    functionName: "lookup",
    args: [owner, label],
    transactionHashVariant: "latest-final",
  });
  if (!raw) throw Error("Record unavailable in finalized state.");
  const v = JSON.parse(raw);
  if (v.owner !== owner.toLowerCase() || v.label !== label)
    throw Error("Identity mismatch");
  return v;
}
function show(v) {
  explain(v);
  el("record").textContent = JSON.stringify(v, null, 2);
  el("result").open = true;
}
el("sample").onclick = async () => {
  try {
    show(
      await read(
        "0x4f05720358643Dfa19B157FeA5743Bbef60A3bd4",
        el("case").value,
      ),
    );
  } catch (e) {
    say(e.message);
  }
};
async function track(t) {
  busy = true;
  update();
  el("tx").href = explorer + "transactions/" + t.hash;
  el("tx").textContent = "Transaction ↗";
  for (let i = 0; i < 100; i++) {
    try {
      const response = await fetch(rpc, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method: "eth_getTransactionByHash",
          params: [t.hash],
        }),
        signal: AbortSignal.timeout(15000),
      });
      const { result: r } = await response.json();
      if (!r) throw Error("No receipt yet");
      say(t.label + " · " + r.status);
      if (
        ["CANCELED", "UNDETERMINED", "REJECTED", "FAILED"].includes(r.status)
      ) {
        break;
      }
      if (r.status === "FINALIZED") {
        const outcome = r.consensus_data?.leader_receipt?.[0]?.execution_result;
        if (
          r.result_name !== "MAJORITY_AGREE" ||
          outcome !== "SUCCESS" ||
          r.leader_only !== false
        ) {
          say(
            "FINALIZED · " + r.result_name + " · " + (outcome || "unverified"),
          );
          break;
        }
        const v = await read(t.owner, t.label);
        if (JSON.stringify(v.input) !== JSON.stringify(t.input))
          throw Error("Input mismatch");
        show(v);
        say("FINALIZED · SUCCESS · MAJORITY_AGREE · Read verified");
        break;
      }
    } catch (e) {
      say(e.message + " · Retrying");
    }
    if (i === 99) {
      say("Still unverified. Refresh to resume.");
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 5000));
  }
  localStorage.removeItem(key);
  busy = false;
  update();
}
el("send").onclick = async () => {
  const input = structuredClone(payload()),
    owner = user,
    label = "r" + crypto.randomUUID().replaceAll("-", "").slice(0, 16);
  if (!input || busy || !owner) return;
  busy = true;
  update();
  say("Checking protocol fee…");
  try {
    const fees = await client.estimateTransactionFees({
      leaderTimeunitsAllocation: 600,
      validatorTimeunitsAllocation: 600,
      rotations: [0],
      appealRounds: 0,
    });
    if (fees.feeValue > 30000000000000000n || owner !== user)
      throw Error("Fee cap or wallet changed");
    say("Confirm in wallet · " + Number(fees.feeValue) / 1e18 + " GEN deposit");
    const provider = {
      request: async (request) => {
        if (request.method === "eth_sendTransaction") {
          if (
            user !== owner ||
            Number(await p.request({ method: "eth_chainId" })) !== 61999
          )
            throw Error("Wallet changed");
          const hash = await p.request(request);
          localStorage.setItem(
            key,
            JSON.stringify({ owner, label, input, hash }),
          );
          return hash;
        }
        return p.request(request);
      },
    };
    const hash = await createClient({
      chain: studionet,
      account: owner,
      provider,
    }).writeContract({
      address,
      functionName: "submit",
      args: [label, JSON.stringify(input)],
      leaderOnly: false,
      value: 0n,
      fees,
    });
    const t = { owner, label, input, hash };
    localStorage.setItem(key, JSON.stringify(t));
    track(t);
  } catch (e) {
    if (localStorage.getItem(key)) {
      track(JSON.parse(localStorage.getItem(key)));
      return;
    }
    say(e.shortMessage || e.message);
    busy = false;
    update();
  }
};
const levels = [
  [[6, 8], [12], 2],
  [[1, 3, 13], [12], 3],
  [[21, 22, 13, 8], [12, 17], 2],
];
let stage = 0,
  board = Array(25).fill("."),
  won = false;
let challenge = null,
  requestId = 0;
function payload() {
  if (el("mode").value === "make") {
    const rule = el("rule").value.trim();
    return rule.length >= 10 ? [stage, rule] : null;
  }
  return won && challenge && challenge.input[0] === stage
    ? [stage, board.join(""), challenge.owner + ":" + challenge.label]
    : null;
}
function reset() {
  board.fill(".");
  draw();
}
function draw() {
  const [lights, walls, goal] = levels[stage],
    visited = new Set(),
    path = ["-4,50"];
  let x = 0,
    y = 2,
    u = 1,
    v = 0;
  for (let turn = 0; turn < 101; turn++) {
    path.push(10 + 20 * x + "," + (10 + 20 * y));
    if (x < 0 || x >= 5 || y < 0 || y >= 5) break;
    const i = y * 5 + x;
    if (walls.includes(i)) break;
    visited.add(i);
    if (board[i] === "/") [u, v] = [-v, -u];
    else if (board[i] !== ".") [u, v] = [v, u];
    x += u;
    y += v;
  }
  const lit = lights.filter((i) => visited.has(i)).length;
  won = x === 5 && y === goal && lit === lights.length;
  el("count").textContent = won
    ? "Circuit complete"
    : lit + " / " + lights.length + " lit";
  el("cost").textContent = board.filter((s) => s !== ".").length + " mirrors";
  el("grid").replaceChildren();
  board.forEach((s, i) => {
    const b = document.createElement("button");
    b.disabled = walls.includes(i) || lights.includes(i);
    b.className = walls.includes(i)
      ? "rock"
      : lights.includes(i)
        ? visited.has(i)
          ? "live"
          : "lamp"
        : "";
    b.textContent = lights.includes(i)
      ? "✧"
      : walls.includes(i)
        ? ""
        : s === "."
          ? "·"
          : s === "/"
            ? "╱"
            : "╲";
    b.ariaLabel = "Cell " + (i + 1) + " " + (b.className || s);
    b.onclick = () => {
      board[i] = s === "." ? "/" : s === "/" ? "\\" : ".";
      draw();
    };
    el("grid").append(b);
  });
  el("beam").setAttribute("points", path.join(" "));
  el("gate").style.top = 10 + goal * 20 + "%";
  update();
}
function explain(v) {
  const verdict = el("verdict");
  verdict.hidden = false;
  const key = v.owner + ":" + v.label;
  verdict.textContent =
    v.proof.status === "OPEN"
      ? "Share this challenge ID · " + key + "\n" + v.input[1]
      : v.proof.status +
        " · " +
        v.proof.route.mirrors +
        " mirrors · " +
        v.proof.route.path.length +
        " cells";
  if (v.proof.status === "OPEN") {
    el("ref").value = key;
    loadGame(key);
  } else loadGame(v.proof.challenge);
}
async function loadGame(ref) {
  const id = ++requestId;
  challenge = null;
  update();
  el("score").textContent = "";
  el("brief").textContent = "Reading finalized challenge…";
  try {
    const [owner, label] = ref.trim().split(":");
    if (!/^0x[0-9a-f]{40}$/i.test(owner) || !label)
      throw Error("Use an address:label ID.");
    const game = await read(owner, label);
    if (id !== requestId) return;
    if (game.proof.status !== "OPEN")
      throw Error("Choose a published challenge.");
    challenge = game;
    stage = game.input[0];
    el("stage").value = String(stage);
    el("brief").textContent = game.input[1];
    el("score").textContent =
      game.proof.entries +
      " entries · " +
      (game.proof.champion
        ? "Best " + game.proof.best + " · " + game.proof.champion
        : "No winner yet");
    el("ref").value = game.owner + ":" + game.label;
    el("mode").value = "play";
    mode();
    reset();
  } catch (e) {
    if (id === requestId) el("brief").textContent = e.message;
  }
}
function mode() {
  const make = el("mode").value === "make";
  el("make").hidden = !make;
  el("join").hidden = make;
  el("send").textContent = make ? "Publish challenge ↗" : "Enter challenge ↗";
  if (!make && challenge && stage !== challenge.input[0]) {
    stage = challenge.input[0];
    el("stage").value = stage;
    reset();
  }
  update();
}
el("mode").onchange = () => {
  if (el("mode").value === "make") ++requestId;
  else if (!challenge || stage !== challenge.input[0]) {
    challenge = null;
    loadGame(
      "0x4f05720358643dfa19b157fea5743bbef60a3bd4:" +
        ["one", "seven", "eight"][stage],
    );
  }
  mode();
};
el("rule").oninput = update;
el("load").onclick = () => loadGame(el("ref").value);
el("reset").onclick = reset;
el("stage").onchange = (e) => {
  stage = Number(e.target.value);
  ++requestId;
  reset();
  if (el("mode").value === "play")
    loadGame(
      "0x4f05720358643dfa19b157fea5743bbef60a3bd4:" +
        ["one", "seven", "eight"][stage],
    );
};
draw();
loadGame("0x4f05720358643dfa19b157fea5743bbef60a3bd4:one");
if (localStorage.getItem(key)) track(JSON.parse(localStorage.getItem(key)));
