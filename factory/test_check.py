"""Run with: python3 factory/test_check.py"""
from check import judge

GOOD = [("A", "src/vat.js"), ("A", "test/vat.test.js"), ("M", "_bmad-output/sprint-status.yaml")]


def problems(changes, old="node --test", new="node --test"):
    return judge(changes, old, new)[0]


assert problems(GOOD) == []
assert problems([("M", "src/vat.js")]), "code without a test"
assert problems(GOOD + [("D", "test/old.test.js")]), "deleted test"
assert problems([("M", "src/a.py"), ("D", "tests/test_a.py")]), "only a deleted test"
assert problems(GOOD, new="true"), "switched-off test command"
assert problems(GOOD, new=None), "removed test command"
for path in (".github/workflows/build.yml", "factory/check.py", "AGENTS.md"):
    assert problems(GOOD + [("M", path)]), path
assert judge(GOOD, None, "true") == ([], ["The test command was set to: true"])
assert judge(GOOD + [("M", "test/old.test.js")], "x", "x")[1] == ["An existing test was edited: test/old.test.js"]
assert problems([("M", "_bmad-output/x.md")]) == []
assert not judge([("A", "src/latest.js"), ("A", "src/contest.js"), ("A", "a_test.go")], "x", "x")[0]
assert problems([("A", "src/latest.js"), ("A", "src/contest.js")]), "not tests"
print("check.py: ok")
