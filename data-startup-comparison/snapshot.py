"""Freeze one daily Mux Data CSV into two bounded histograms."""
import csv
import gzip
import json
import math
import os
import sys


def sample():
    yield "player_name,player_version,video_startup_time,video_title\n"
    for i in range(50_000):
        ms = 400 + (i * 137) % 1000
        yield f'Web,1.0,{ms},"Intro, part one"\n'
        yield f'Web,1.1,{ms + 200},"Intro, part one"\n'


def snapshot(lines, player, before, after):
    if before == after or not all((player, before, after)):
        raise ValueError
    groups = {v: {"version": v, "missing": 0, "counts": [0] * 12001} for v in (before, after)}
    rows = csv.reader(lines, strict=True)
    header = next(rows)
    fields = ("player_name", "player_version", "video_startup_time")
    if any(header.count(k) != 1 for k in fields):
        raise ValueError
    name, version, timing = map(header.index, fields)
    for row in rows:
        if len(row) != len(header):
            raise ValueError
        if row[name] != player or row[version] not in groups:
            continue
        group = groups[row[version]]
        if not row[timing]:
            group["missing"] += 1
            continue
        ms = float(row[timing])
        if not 0 <= ms <= 600_000:
            raise ValueError
        group["counts"][math.ceil(ms / 50)] += 1

    for group in groups.values():
        if not 100 <= sum(group["counts"]) <= 100_000:
            raise SystemExit("Each version needs 100 to 100,000 measured views.")
    data = json.dumps({"player": player, "groups": list(groups.values())}, separators=(",", ":"))
    if len(data.encode()) > 256 * 1024:
        raise SystemExit("Snapshot exceeds 256 KiB.")
    return data


if __name__ == "__main__":
    os.umask(0o077)
    try:
        if sys.argv[1:] == ["--sample"]:
            data = snapshot(sample(), "Web", "1.0", "1.1")
        elif len(sys.argv) == 5:
            path, *labels = sys.argv[1:]
            reader = gzip.open if path.endswith(".gz") else open
            with reader(path, "rt", encoding="utf-8-sig", newline="") as rows:
                data = snapshot(rows, *labels)
        else:
            raise SystemExit("Pass --sample or FILE PLAYER OLD_VERSION NEW_VERSION")
        with open("snapshot.json", "x", encoding="utf-8") as out:
            out.write(data)
    except FileExistsError:
        raise SystemExit("Keep the existing snapshot. Use a fresh folder for another report.")
    except (csv.Error, ValueError, OSError, EOFError, StopIteration):
        raise SystemExit("Check the file, CSV headers and timing range (0 to 600000 ms).")
