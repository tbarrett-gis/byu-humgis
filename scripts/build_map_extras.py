#!/usr/bin/env python3
"""Build Nigeria's outer border and one label point per state.

Writes src/data/nigeria/map-extras.json.

    python3 scripts/build_map_extras.py     (needs: pip install shapely)

Only rerun this if data/source/nigeria_boundaries.geojson changes.
"""
import json
import pathlib

from shapely.geometry import MultiPolygon, Polygon, mapping, shape
from shapely.ops import polylabel, unary_union

ROOT = pathlib.Path(__file__).resolve().parent.parent
GAP = 0.004  # degrees (about 450 m): closes hairline gaps between states


def parts(geometry):
    return list(geometry.geoms) if isinstance(geometry, MultiPolygon) else [geometry]


features = json.loads((ROOT / "data/source/nigeria_boundaries.geojson").read_text())["features"]
states = [(f["properties"]["name"], shape(f["geometry"]).buffer(0)) for f in features]

country = unary_union([s.buffer(GAP, join_style="mitre") for _, s in states]).buffer(-GAP, join_style="mitre")
outline = MultiPolygon([Polygon(p.exterior) for p in parts(country)]).boundary.simplify(0.001)

labels = []
for name, state in states:
    point = polylabel(max(parts(state), key=lambda p: p.area), 0.01)
    labels.append({"type": "Feature", "properties": {"name": name},
                   "geometry": {"type": "Point", "coordinates": [round(point.x, 4), round(point.y, 4)]}})

payload = {
    "outline": {"type": "Feature", "properties": {}, "geometry": mapping(outline)},
    "labels": {"type": "FeatureCollection", "features": labels},
}
text = json.dumps(payload, separators=(",", ":"))
out = ROOT / "src/data/nigeria/map-extras.json"
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text(text + "\n")
print(f"{out.name}: {len(parts(country))} outline part(s), {len(labels)} labels, {out.stat().st_size:,} bytes")
