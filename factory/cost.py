#!/usr/bin/env python3
"""Prints what the last build cost, from OpenCode's own event log. Counts helper sessions too."""
import glob
import json

last = {}
run = max(glob.glob(".bmad-loop/runs/*/"))
for path in glob.glob(run + "logs/*.sse.jsonl"):
    for line in open(path, encoding="utf-8"):
        event = json.loads(line)
        if event.get("type") == "session.updated":
            info = event["properties"]["info"]
            last[info["id"]] = info
tokens = [s["tokens"] for s in last.values()]
print(f"Cost: ${sum(s['cost'] for s in last.values()):.3f} at off-peak prices, {len(last)} sessions, "
      f"{sum(t['input'] for t in tokens):,} new input, {sum(t['output'] + t['reasoning'] for t in tokens):,} output, "
      f"{sum(t['cache']['read'] for t in tokens):,} cached input tokens")
