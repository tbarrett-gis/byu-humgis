# Community Health Index — web map

A humanitarian GIS index. Each admin-1 region (department / state) gets a
0–100 Community Health Index score built from published indicators, plus a
score for each of seven policy categories that feed it.

Vanilla JS, no build step, no dependencies to install. `python3 -m http.server`
and you're running.

## Tree

```
health-index-webmap/
├── index.html                     markup + asset refs only
├── config/
│   └── indicators.json            ← THE SCHEMA. Categories, indicators, weights.
├── css/
│   ├── vendor/maplibre-gl.css     MapLibre GL JS 5.6.1 (vendored, don't edit)
│   └── app.css                    theme + layout
├── js/
│   ├── vendor/maplibre-gl.js      MapLibre GL JS 5.6.1 (vendored, don't edit)
│   ├── baked-data.js              /*__BAKED_DATA__*/ placeholder — see below
│   ├── core-logic.js              pure config resolution + scoring, no DOM
│   └── app.js                     map wiring, sidebar, export
├── build.py                       re-inlines everything to one file
└── dist/                          output of build.py
```

Load order: maplibre-gl → baked-data → core-logic → app. All three app scripts
share one global scope.

## Running it

```
python3 -m http.server 8000
# http://localhost:8000/
```

Serve it — don't double-click `index.html`. Under `file://` the browser blocks
the `config/` fetch and the ArcGIS requests.

If startup ever stalls, the page names the stage it is stuck on (`config`,
`map`, or `data`) and logs `[CHI]` lines to the console.

## Editing the index — `config/indicators.json`

**Almost every change you want to make is a change to this file, not to JS.**
It carries its own documentation in the `_comment` block at the top. In short:

- **`categories`** — the seven policy areas, shared by every country. This is
  the fixed spine that makes countries comparable.
- **`countries[].indicators`** — each maps one service field into one category,
  with a `direction` (`direct` / `inverse`), a `domain`, and an optional
  `subComposite` id.
- **`countries[].context`** — mappable but never scored (population, rainfall).
- **`weight`** and **`categoryWeights`** — both default to 1. This is the knob
  for future methodology work; a weight of `0` excludes without deleting.
- **`enabled: false`** — stage a country in the schema without shipping it.

Adding a country next semester is: append one object to `countries`, map its
fields into the existing seven categories, reload. No code.

## Scoring

Ported from the org's ArcGIS Arcade expressions:

1. Min-max normalize each indicator to 0–1 "goodness" over its `domain`,
   flipped when lower is better.
2. Indicators sharing a `subComposite` average together and occupy **one slot**,
   so four education variables don't outvote one mortality variable.
3. **Category score** = weighted mean of that category's slots, ×100.
4. **Composite** = weighted mean of the *category* scores.
5. **Final rescale** (`scoring.finalNormalization` in the config). With
   `minmax-within-country`, each country's composites are stretched so its
   lowest region sits at 0 and its highest at 100. Set to `none` to report raw
   weighted means instead.

### About that final rescale

It runs **once, on the composite only**, after every region in a country is
scored — min-max needs the whole population before it can place anyone. The
pre-rescale value is kept as `compositeRaw` and shown in the sidebar as the
"raw score".

*What it buys:* the full ramp and the full bar width are spent on the range that
actually exists. Guatemala's raw composites span 46–70; without this they render
as a narrow smear in the middle of the scale.

*What it costs:* every country now has exactly one region at 0 and one at 100 by
construction. **These are positions, not verdicts** — a 0 means "lowest here",
not "no health". Composites also become strictly within-country: Guatemala's 100
and Nigeria's 100 are unrelated numbers. Rank order and percentiles are
unaffected, since a min-max rescale is monotonic. The sidebar states the raw
range and labels the bar ends "Lowest/Highest in <country>" so none of this is
hidden.

**Category scores are deliberately not rescaled.** They stay on the raw 0–100
goodness scale so the breakdown still answers "how is this place doing" rather
than only "how does it compare to its neighbours".

**Deliberate change from Arcade:** Arcade averaged all 17 slots in one flat
pool, so Nutrition (4 slots) carried four times the weight of Women's Health
(1 slot). Averaging categories instead gives each policy area equal voice —
which is what a categorized index requires. To reproduce the old flat numbers
exactly, set each `categoryWeight` to that category's slot count.

**Missing categories are kept, never dropped.** All seven categories render for
every country, always. One with no published data shows a hatched bar and a
`null` value rather than disappearing, so the shared spine stays visible and the
gap is a stated fact instead of an absence the reader has to notice. Filling it
in later is a data change, not a restructuring.

**Caveat:** the composite is a mean of the categories a country actually has
data for. Guatemala scores 7 of 7; Nigeria scores 6 (no Economic Security data
is published). Scores across countries with different category coverage are
therefore not strictly comparable — the sidebar states the category count.

## Basemap

MapLibre GL JS in **globe projection**, on
[OpenFreeMap](https://openfreemap.org/) `positron` — full-planet OSM **vector**
tiles, no API key, no signup. The choropleth is inserted beneath the style's
first symbol layer, so place names and borders draw on top of the fills.

Vector, not raster, on purpose: a raster tile is a fixed-resolution image, so
its labels go soft on a high-DPI screen and there is no @2x variant of Esri's
canvas to fix that. Vector tiles re-render text at device resolution.

`esri-light-gray` is kept in `BASEMAPS` as a fallback with no OpenFreeMap
dependency — raster, so softer labels, and its lavender ocean is neutralised
with `raster-saturation: -1`. Switch by changing `BASEMAP` in `js/app.js`.

### Load speed

The slowness was never "vector tiles are slow" — it was one band of zooms.
Measured from Asia, September 2026:

| zoom | tile size | | zoom | tile size |
|---|---|---|---|---|
| z2 | 1.3 MB | | z5 | 185 KB |
| z3 | 1.1 MB | | z6 | 148 KB |
| z4 | 540 KB | | z8 | 55 KB |

Only the world view is expensive; every zoom this map actually uses is cheap.
So the fix was to stop the camera ever passing through z2–4:

- **`fitTo()` uses `easeTo`, not `fitBounds`/`flyTo`.** MapLibre's flight curve
  zooms *out* to frame both endpoints before zooming back in, so flying Guatemala
  to Nigeria went through the world view and pulled 1.3 MB planet tiles the whole
  way. `easeTo` interpolates zoom linearly between current and target, so a
  z6 → z5 move never leaves the 5–6 band. Same flyover, a fraction of the data.
- **The first view is a country, not the planet** — initial center and zoom come
  from the first enabled country in the config.
- **`fadeDuration: 0`** — tiles pop in rather than cross-fading, which reads as
  lag on a slow link.

The vendored MapLibre bundle is already the minified production build (939 KB on
disk, 243 KB gzipped). It was never the bottleneck.

## Interaction model

Two actions, each doing one thing:

- **Click a region on the map** → select it. The sidebar switches from the
  country overview to that region's scores, and the map dims every *other*
  region to a fifth of its opacity while the selected one keeps its full fill.

  This replaced a dark outline on the selected polygon. Neighbouring provinces
  are drawn in arbitrary order, so parts of that outline were painted over by
  whichever polygon came next and it rendered half-drawn. Removing emphasis from
  everything else means nothing is drawn on top of anything, so draw order stops
  mattering.

  **Escape** leaves a selected region, as does the back button at the top of the
  sidebar — which is styled as a solid control rather than a text link, and
  carries the shortcut on its face, because after zooming into a province the way
  back out is the first thing people look for and the last thing they find.
- **Click anything in the sidebar** (the index block, a category, an indicator,
  a context variable) → map it. The active one is marked "on map", and the
  legend carries a "back to the index" link.

The old header dropdown is gone; it was a third path to the same result.

## Colors — two ramps, on purpose

The site shows two different *kinds* of number and paints them differently.

**`RAMP_INDEX`** — diverging orange → blue, for the composite, categories and
scored indicators. It encodes a value judgement: one end unhealthy, the other
healthy. Orange/blue is the one hue pair that stays distinguishable under
deuteranopia, protanopia *and* tritanopia; the genre-standard green → blue does
not.

**`RAMP_CONTEXT`** — sequential single-hue wood brown, for context variables
(population, rainfall, TFR, polygyny). These encode magnitude only. Population
is not "good" at one end and "bad" at the other, so painting it on the health
ramp would assert something false. Single-hue ramps are inherently CVD-safe,
and the browns sit far enough from the index ramp's orange to stay legible
beside it in the sidebar. The map, legend and
sidebar bars all switch to this ramp together when a context variable is mapped,
and the legend carries a "context" tag.

Both ramps live in two places that must stay in sync: `RAMP_INDEX` /
`RAMP_CONTEXT` in `js/app.js`, and `--c1`…`--c5` / `--x1`…`--x5` in
`css/app.css`.

## Portable copy

"Save portable copy" inlines every stylesheet and script, then bakes both the
config and the fetched GeoJSON into `window.__BAKED_CONFIG__` /
`window.__BAKED__`. The result is one file that opens with a double-click and
needs no network except for basemap tiles.

`python3 build.py` does the same minus the GeoJSON — config baked, data still
fetched live.
