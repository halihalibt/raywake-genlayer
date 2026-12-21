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

        self.c.heads = {}
        self.c.tips = {}
        self.answer = []
        self.raw = b""
        gl.nondet = NS(
            exec_prompt=lambda *a, **k: {"labels": self.answer},
            web=NS(get=lambda url: NS(body=self.raw)),
        )
        gl.message.sender_address = "0x4f05720358643dfa19b157fea5743bbef60a3bd4"

    def submit(self, name):
        self.c.submit(name, json.dumps(self.cases[name]))
        return json.loads(self.c.lookup(gl.message.sender_address, name))["proof"]

    def test_bad_input(self):
        with self.assertRaises(ValueError):
            self.c.submit("x", "null")
        self.assertFalse(self.c.records)

    def test_rank(self):
        self.submit("one")
        self.answer = ["FAIL"]
        self.submit("two")
        self.answer = ["PASS"]
        self.cases["other"] = self.cases["two"]
        self.submit("other")
        gl.message.sender_address = "0xdef"
        self.submit("other")
        game = json.loads(self.c.records[self.cases["two"][2]])["proof"]
        self.assertEqual(game["entries"], 3)
        self.assertEqual(game["champion"], self.cases["two"][2][:-3] + "other")
        self.assertEqual(game["best"], 4)

    def test_invalid_path(self):
        self.submit("one")
        self.cases["two"][1] = "." * 25
        with self.assertRaises(ValueError):
            self.submit("two")

    def test_replay(self):
        self.submit("one")
        with self.assertRaises(ValueError):
            self.submit("one")

    def test_judge(self):
        self.submit("one")
        self.answer = ["bogus"]
        with self.assertRaises(ValueError):
            self.submit("two")
