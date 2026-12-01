# Overall Health Index: web map (v3)

A map of Nigeria's 36 states and the FCT. Each has an overall 0-100 score based
on category scores. All index data is hosted with the site. Only the basemap
(OpenFreeMap) needs internet access.

## Run it

    cd path/to/this/folder          # the folder containing index.html
    python3 -m http.server 8000 --bind 127.0.0.1

Then open http://localhost:8000. Run the `cd` line first: the server shares
whichever folder it starts in. `--bind 127.0.0.1` keeps it private to your
computer.

There is no build step for the site. To deploy, upload `index.html`, `css/`,
`js/`, `config/` and `data/nigeria.js`.

## Files

    index.html
    config/indicators.js      categories, variables, directions and weights
    config/data-flags.js      notes behind the red and orange "!" buttons
    data/nigeria.js           GENERATED: boundaries + data, loaded by the site
    data/source/              spreadsheet, setup document and boundaries
    scripts/build_data.py     joins the spreadsheet to the boundaries
    js/core-logic.js          scoring (no interface code)
    js/app.js                 map, sidebar and flags
    css/app.css               styles
    js/vendor, css/vendor     MapLibre GL JS 5.6.1 (don't edit)

## Update the data

    pip install openpyxl       # first time only
    cp new_file.xlsx data/source/
    python3 scripts/build_data.py data/source/new_file.xlsx

Then change the default filename in `scripts/build_data.py`. Values are copied
**unchanged**. The build stops if state names don't match, a state is repeated or
a cell contains text instead of a number. Use the XLSX, not the CSV: the CSV
differs in 8 columns, mostly from rounding.

The boundary file contains only state names and shapes. The shapes were copied
once from the v2 map layer. No AGOL data values are used, and the site never
contacts AGOL.

## Scoring

1. Each variable becomes a 0-100 score. Percentages are used as they are, or as
   100 minus the value when lower is better. Results are limited to 0-100.
2. A **category score** is the equal-weight average of its variables.
3. A category with fewer than two variables shows "Not Enough Data", has no
   score and is left out of the overall score. Its variables can still be mapped.
4. The **overall score** is the equal-weight average of the scored categories
   (currently 6 of 11, using 27 variables).

Equal weighting is temporary and isn't a scientific weighting method. Life
expectancy and population can be mapped but aren't scored. "Average across 37
states" is a simple average, not weighted by population.

`finalNormalization` in `config/indicators.js` is `"none"`, so the overall score
equals the category average. `"minmax-within-country"` would stretch overall
scores so the lowest state is 0 and the highest is 100.

Map colors divide the states into five groups of roughly equal size for whichever
variable is shown, so the same color can mean different values on different maps.

## Data flags

Expand a category, then hover over, focus on or tap a "!" button. Red means a
value looks wrong. Orange means something needs to be confirmed or decided. Flags
never change the data or scores. Population's flag is in the Context section.

Add `?flags=off` to the site address to hide every flag when presenting.

## Map notes

- The overall index is shown by default. Click a category's "Show this category
  on the map" button or any variable to map it. Click a state for its scores, and
  press Escape to go back.
- `fitTo()` uses `easeTo`, not `flyTo`. `flyTo` zooms out far enough to load very
  large basemap tiles.
- Blue/orange is for scored variables and brown is for unscored context. The
  colors are set in both `js/app.js` (`RAMP_*`) and `css/app.css` (`--c*`, `--x*`).
- Country tabs stay hidden until more than one country is configured.
