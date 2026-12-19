# { "Depends": "py-genlayer:1jb45aa8ynh2a9c9xn3b7qqh8sm5q93hwfp7jqmwsfhh8jpz09h6" }
from genlayer import *
import json


def pack(x):
    return json.dumps(x, sort_keys=True, separators=(",", ":"))


def require(ok, reason):
    if not ok:
        raise ValueError(reason)


# West entrance at row 2. Each route must visit every beacon before exiting east.
LEVELS = [
    ([6, 8], [12], 2),
    ([1, 3, 13], [12], 3),
    ([21, 22, 13, 8], [12, 17], 2),
]


def check(d):
    require(type(d) is list and len(d) == 2, "level and board")
    n, board = d
    require(type(n) is int and 0 <= n < len(LEVELS), "level")
    require(type(board) is str and len(board) == 25 and set(board) <= set("./\\\\"), "board")
    lamps, walls, goal = LEVELS[n]
    require(all(board[i] == "." for i in lamps + walls), "occupied")


def trace(d, reverse):
    n, board = d
    lamps, walls, goal = LEVELS[n]
    x, y, dx, dy = (4, goal, -1, 0) if reverse else (0, 2, 1, 0)
    path = []
    seen = set()
    while 0 <= x < 5 and 0 <= y < 5:
        state = (x, y, dx, dy)
        require(state not in seen, "loop")
        seen.add(state)
        i = y * 5 + x
        require(i not in walls, "blocked")
        path.append(i)
        if board[i] == "/":
            dx, dy = -dy, -dx
        elif board[i] != ".":
            dx, dy = dy, dx
        x, y = x + dx, y + dy
    require((x, y) == ((-1, 2) if reverse else (5, goal)), "exit")
    require(set(lamps) <= set(path), "dark beacon")
    return dict(path=path[::-1] if reverse else path, mirrors=25-board.count("."))


def solve(d):
    return trace(d, False)


def audit(d):
    try:
        return trace(d, True)
    except ValueError:
        return None


class Raywake(gl.Contract):
    records: TreeMap[str, str]

    def __init__(self):
        pass

    @gl.public.write
    def submit(self, label: str, payload: str) -> None:
        require(label.isascii() and label.isalnum() and len(label) <= 32, "label")
        require(len(payload) <= 2048, "size")
        owner = str(gl.message.sender_address).lower()
        key = owner + ":" + label
        require(not self.records.get(key, ""), "used label")
        data = json.loads(payload)
        check(data)

        def leader():
            return pack(solve(data))

        def validator(result):
            if not isinstance(result, gl.vm.Return):
                return False
            return result.calldata == pack(audit(data))

        proof = gl.vm.run_nondet_unsafe(leader, validator)
        require(proof == pack(solve(data)), "invalid proof")
        self.records[key] = pack(dict(owner=owner, label=label, input=data, proof=json.loads(proof)))

    @gl.public.view
    def lookup(self, owner: str, label: str) -> str:
        return self.records.get(owner.lower() + ":" + label, "")
