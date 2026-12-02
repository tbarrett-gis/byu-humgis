#!/usr/bin/env python3
"""Join a country's spreadsheet to its state boundaries.

    python3 scripts/build_data.py [path/to/new.xlsx]

Writes src/data/nigeria/states.json. Values are copied through UNCHANGED: no corrections,
no imputation. Suspect values are documented in src/config/data-flags.ts instead.
The build stops if states, columns or cells do not line up.
"""
import json
import pathlib
import sys

import openpyxl

ROOT = pathlib.Path(__file__).resolve().parent.parent
SOURCE = ROOT / "data/source"
KEY = "nigeria_region"


def read_rows(path):
    sheet = openpyxl.load_workbook(path, data_only=True).worksheets[0]
    header, *body = sheet.iter_rows(values_only=True)
    if len(set(header)) != len(header) or KEY not in header:
        sys.exit(f"Bad header row: need unique column names including {KEY!r}.")
    rows = {}
    for values in body:
        row = dict(zip(header, values))
        name = row[KEY]
        if name is None:
            continue
        if name in rows:
            sys.exit(f"Duplicate state: {name}")
        for column, value in row.items():
            if column != KEY and value is not None and not isinstance(value, (int, float)):
                sys.exit(f"{name} / {column}: expected a number, found {value!r}")
        rows[name] = row
    return rows


def main():
    xlsx = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else SOURCE / "nigeria_11162026.xlsx"
    rows = read_rows(xlsx)
    shapes = json.loads((SOURCE / "nigeria_boundaries.geojson").read_text())

    names = [f["properties"]["name"] for f in shapes["features"]]
    if set(names) != set(rows) or len(names) != len(rows):
        sys.exit("State names do not match.\n"
                 f"  no data for: {sorted(set(names) - set(rows))}\n"
                 f"  no shape for: {sorted(set(rows) - set(names))}")

    for feature in shapes["features"]:
        feature["properties"] = rows[feature["properties"]["name"]]

    out = ROOT / "src/data/nigeria/states.json"
    payload = json.dumps(shapes, separators=(",", ":"), allow_nan=False)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(payload + "\n")
    print(f"{out.relative_to(ROOT)}: {len(rows)} states from {xlsx.name}, {out.stat().st_size:,} bytes")


if __name__ == "__main__":
    main()
