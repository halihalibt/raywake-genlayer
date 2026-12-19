"""Offline host adapter. Exercises the deployed code and its validator callback."""

import json, sys, unittest
from types import SimpleNamespace as NS
from pathlib import Path


class Return:
    def __init__(self, data):
        self.calldata = data


def execute(leader, validator):
    value = leader()
    assert validator(Return(value))
    assert not validator(Return("{}"))
    assert not validator(None)
    return value


gl = NS(
    Contract=object,
    public=NS(write=lambda f: f, view=lambda f: f),
    vm=NS(Return=Return, run_nondet_unsafe=execute),
    message=NS(sender_address="0xABC"),
)
sys.modules["genlayer"] = NS(gl=gl, TreeMap=dict)
import contract as code


class TestProof(unittest.TestCase):
    def setUp(self):
        self.c = code.Raywake()
        self.c.records = {}
        self.cases = json.loads(Path("examples.json").read_text())

    def test_chain_vectors(self):
        for item in json.loads(Path("evidence.json").read_text())[1:]:
            v = item["latest-final"]
            self.c.submit(v["label"], json.dumps(v["input"]))
            stored = json.loads(self.c.lookup("0xabc", v["label"]))
            self.assertEqual(stored["proof"], v["proof"])
            self.assertEqual(self.c.lookup("0xdef", v["label"]), "")

    def test_replay(self):
        raw = json.dumps(self.cases["one"])
        self.c.submit("a", raw)
        with self.assertRaises(ValueError):
            self.c.submit("a", raw)

    def test_invalid(self):
        for obj in [None, [], {}, [0, "." * 25]]:
            with self.assertRaises(ValueError):
                self.c.submit("x", json.dumps(obj))
        self.assertEqual(self.c.records, {})

    def test_corrupt_result(self):
        from unittest.mock import patch

        with patch.object(gl.vm, "run_nondet_unsafe", return_value="{}"):
            with self.assertRaises(ValueError):
                self.c.submit("a", json.dumps(self.cases["one"]))
        self.assertEqual(self.c.records, {})


if __name__ == "__main__":
    unittest.main()
