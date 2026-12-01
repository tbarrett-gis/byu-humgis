# Community Health Index — web map

Split out of the single-file `MAIN_health_index_webmap.html` into a normal
static-site layout. No logic was rewritten; the blocks were lifted verbatim.

## Tree

```
health-index-webmap/
├── index.html              markup + asset refs only
├── css/
│   ├── vendor/leaflet.css  Leaflet 1.9.4 stylesheet (vendored, don't edit)
│   └── app.css             your theme + layout
├── js/
│   ├── vendor/leaflet.js   Leaflet 1.9.4 bundle (vendored, don't edit)
│   ├── baked-data.js       /*__BAKED_DATA__*/ placeholder — see below
│   ├── core-logic.js       pure scoring/stats functions, no DOM
│   └── app.js              map wiring, fetch, UI, save handler
├── build.py                re-inlines everything back to one file
└── dist/                   output of build.py
```

Load order in `index.html` is unchanged: leaflet → baked-data → core-logic → app.
All three app scripts still share one global scope, exactly as before, so
`app.js` can call `goodness()`, `clamp01()`, etc. from `core-logic.js`.

## Running it

Serve it. Don't double-click `index.html`.

```
python3 -m http.server 8000
# http://localhost:8000/
```

`file://` will block the browser from reading the external `css/` and `js/`
files in the way the portable-copy feature needs, and most browsers also block
the ArcGIS fetches under that origin.

## The one thing that had to change

The original `PAGE_SRC = document.documentElement.outerHTML` worked only because
everything lived in one file. In a split tree that snapshot would contain
`<link href="css/app.css">` instead of the actual CSS, so the "Save portable
copy" download would have been a broken shell.

`app.js` now clones the pristine DOM at load, `fetch`es each referenced asset,
swaps the `<link>`/`<script src>` nodes for inline `<style>`/`<script>` nodes,
and serializes that. The `id="core-logic"` attribute is carried across. The
button is async now and surfaces an alert if the fetches fail instead of
silently producing a dud file.

Net effect: the downloaded portable copy is byte-equivalent in behavior to what
the original produced.

## Rebuilding the single file

```
python3 build.py                    # -> dist/MAIN_health_index_webmap.html
python3 build.py /path/to/out.html
```

The rebuilt file diffs against the original only at the tag boundaries (where a
`<script>` open tag now sits on its own line) and in the two save-handler
regions described above.
