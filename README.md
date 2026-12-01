# Humanitarian Health Atlas

A map of Nigeria's 36 states and the FCT. Each has an overall 0-100 score based
on category scores. All index data is hosted with the site. The basemap
(OpenFreeMap), terrain (AWS) and font (Google Fonts) need internet access.

## Run it

    cd path/to/this/folder          # the folder containing index.html
    python3 -m http.server 8000 --bind 127.0.0.1

Then open http://localhost:8000. Run the `cd` line first: the server shares
whichever folder it starts in. `--bind 127.0.0.1` keeps it private to your
computer.

There is no build step for the site. To deploy, upload `index.html`, `public/`
and `src/`, keeping the same folders.

## Files

The site (everything that gets deployed):

    index.html                  loads the scripts in order
    public/
      brand/                    official BYU monograms
      data/nigeria/             GENERATED (don't edit)
        states.js               boundaries + data
        map-extras.js           country border and state name positions
      vendor/maplibre/          MapLibre GL JS 5.6.1 (don't edit)
    src/
      main.js                   startup
      config/
        indicators.js           categories, variables, directions and weights
        data-flags.js           notes behind the red and orange "!" buttons
      lib/
        scoring.js              scoring and statistics functions
        layers.js               values, color groups and stats for each layer
        state.js                what the page is showing
        format.js               text and number formatting
      map/
        map.js                  state layers, hover and click, camera
        basemap.js              basemap and terrain
        colors.js               map and bar colors, and transparency
      components/
        header.js               country tabs
        drawer.js               puts the drawer together
        summary.js              summary bar, legend and statistics
        categories.js           categories, variables and context
        bars.js                 color bars and layer buttons
        flags.js                data flags
        controls.js             clicks and keyboard
      styles/app.css            styles

Data sources, scripts and docs (not deployed):

    data/source/                spreadsheet, setup document and boundaries
                                (the CSV is only kept to compare with the XLSX)
    scripts/build_data.py       joins the spreadsheet to the boundaries
    scripts/build_map_extras.py rebuilds the border and name positions
    docs/design.md              colors, type, logo and map choices
    CHANGELOG.md                what changed in each version

The folders are ready for React, but this is still a plain JavaScript site. The
scripts share one global scope, so **keep their order in `index.html`**, and add
a script tag for any new file. In React, imports will replace the script tags,
npm will replace `public/vendor/`, and the generated data can become JSON.

Git ignores these folders, so **they aren't backed up to GitHub**:

    _temp/                      new files to sort
    _reference/                 background reading (the SoVI guide)
    _trash/                     files to check, then delete

## Update the data

    pip install openpyxl       # first time only
    cp new_file.xlsx data/source/
    python3 scripts/build_data.py data/source/new_file.xlsx

Then change the default filename in `scripts/build_data.py`. Values are copied
**unchanged**. The build stops if state names don't match, a state is repeated or
a cell contains text instead of a number. Use the XLSX, not the CSV: the CSV
differs in 8 columns, mostly from rounding.

If the boundaries change, rebuild the country border and name positions too:

    pip install shapely        # first time only
    python3 scripts/build_map_extras.py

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

`finalNormalization` in `src/config/indicators.js` is `"none"`, so the overall score
equals the category average. `"minmax-within-country"` would stretch overall
scores so the lowest state is 0 and the highest is 100.

## Map colors

Colors show how far each state is from the average, in standard deviations (SD).
"Worse" and "better" already allow for variables where lower is better.

| Color group | Distance from average |
| --- | --- |
| Much worse | more than 1.5 SD worse |
| Worse | 0.5 to 1.5 SD worse |
| Near average | within 0.5 SD |
| Better | 0.5 to 1.5 SD better |
| Much better | more than 1.5 SD better |

Unscored maps use "lower" and "higher" instead. Breaks are recalculated for each
country and variable (`sdBreaks` in `src/lib/scoring.js`), with every state counted
equally. Some maps don't use all five colors.

**Colors compare states within one country.** "Near average" doesn't always mean
good, and colors can't be compared between countries. They don't show statistical
significance or account for survey error. Colors use the supplied values, while
scores are still limited to 0-100.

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
- The summary at the top of the drawer is also the map legend. It always shows
  what's on the map. Click it for color groups and statistics.
- Country tabs stay hidden until more than one country is configured.

## Status and next steps

This is a working demo, not a final index. Spencer still needs to review the
flagged data, and equal weighting is temporary.

1. Get Spencer's answers on the flags, the wealth groups, the regression outcome
   and the model documentation.
2. Move the site to React + TypeScript.
3. Compare equal weights, SoVI/PCA and regression, and add a model switch.
4. Add user data import, with Supabase if it's needed.

Before launch:

- Confirm reuse rights for the state boundaries, or use an openly licensed set.
- Ask BYU Brand & Creative about using the monogram alone.
- Check the map credit rules. The credits start closed behind the (i) button.
- Decide whether the notes in `src/config/data-flags.js` can be public. `?flags=off`
  hides the buttons, but the notes can still be read in that file.
- Publish only the site files, not the whole repo.
- Test on a real phone and in other browsers, and add a favicon.
