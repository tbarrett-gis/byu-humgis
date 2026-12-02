# Humanitarian Health Atlas

A map of Nigeria's 36 states and the FCT. Each has an overall 0-100 score based
on category scores. All index data is hosted with the site. The basemap
(OpenFreeMap), terrain (AWS) and font (Google Fonts) need internet access.

## Run it

You need [Node.js](https://nodejs.org) 20.19 or later. In the project folder:

    npm install          # first time, and after package.json changes
    npm run dev

Then open http://localhost:5173. Saved changes show up straight away, usually
without reloading the page. Press Ctrl+C to stop. The dev server is only open to
your own computer.

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the site for development |
| `npm run typecheck` | Checks the TypeScript for mistakes |
| `npm run build` | Checks the TypeScript, then builds the site into `dist/` |
| `npm run preview` | Serves `dist/` at http://localhost:4173 to check it |

## Deploy

The live site is https://birdseye.byu.edu/humgis/. It has two pages:

| Address | Page |
| --- | --- |
| `/humgis/` | Welcome page and tour |
| `/humgis/health-atlas/` | The map, with no intro |

**Upload the contents of `dist/`, never `src/`.** Browsers can't run TypeScript or
JSX, so `src/` only works through `npm run dev`. `npm run build` turns it into
plain HTML, CSS and JavaScript in `dist/`.

1. On the Mac, build the site and zip it:

        npm run build
        cd dist && zip -r ../humgis-site.zip . && cd ..

2. Back up the server's current `humgis` folder (v2), for example to Box.
3. Copy `humgis-site.zip` to the Windows computer, for example through Box.
4. Empty the server's `humgis` folder, then unzip into it. It should contain:

        index.html          welcome page
        health-atlas/       map page (its own index.html)
        assets/             the app's code and styles
        brand/              BYU logo

5. Open both addresses and check that the map loads.

Emptying the folder first matters. Each build gives `assets/` new file names, and old
v2 files left behind would stay public. The server needs no setup: each page is a
real folder with an `index.html`, and every path is relative, so the same `dist/`
also works in another folder or at a domain's root. `humgis-site.zip` is only for
copying, so don't commit it.

## Files

    index.html                  welcome page shell; Vite adds the scripts
    health-atlas/index.html     map page shell (same app)
    package.json                commands and libraries (npm)
    vite.config.ts, tsconfig.json
    public/brand/               official BYU monogram, copied as it is
    src/
      main.tsx                  startup
      App.tsx                   the page, and what it's showing
      types.ts                  shared TypeScript types
      config/
        indicators.ts           categories, variables, directions and weights
        data-flags.ts           notes behind the red and orange "!" buttons
      data/nigeria/             GENERATED (don't edit)
        states.json             boundaries + data
        map-extras.json         country border and state name positions
      lib/
        scoring.ts              scoring and statistics (no page or map code)
        models.ts               loads the config and data, and scores each country
        layers.ts               values, color groups and stats for each layer
        format.ts               number formatting
        route.ts                the two pages, and the site's root folder
        globe.ts                keeps the dot globe and the map's globe in step
      state/atlas.ts            shared page state (useAtlas) and intro stages
      map/
        MapView.tsx             the map component
        state-layers.ts         states, border and names on the map
        basemap.ts              basemap and terrain
        buttons.ts              gear and help buttons under the zoom buttons
        camera.ts               moving the map
        colors.ts               map and bar colors, and transparency
      components/
        Intro.tsx               welcome page and tour
        DotGlobe.tsx            the welcome page's dot globe
        Explainer.tsx           "How to Read the Atlas" pop-up
        Drawer.tsx, Summary.tsx, Categories.tsx, VariableRow.tsx, Context.tsx
        StatsPanel.tsx          right panel: Ranking.tsx and Stats.tsx
        WeightsPanel.tsx        gear panel (models not built yet)
        Header.tsx, Bar.tsx, Flags.tsx, Toggle.tsx
      styles/app.css            styles

Data sources, scripts and docs (not deployed):

    data/source/                spreadsheet, setup document and boundaries
                                (the CSV is only kept to compare with the XLSX)
    scripts/build_data.py       joins the spreadsheet to the boundaries
    scripts/build_map_extras.py rebuilds the border and name positions
    scripts/build_globe_dots.mjs rebuilds the welcome globe's land dots
                                (Natural Earth land, public domain)
    docs/design.md              colors, type, logo and map choices
    CHANGELOG.md                what changed in each version

This is a React + TypeScript site built with Vite. MapLibre GL JS comes from npm.
The scoring code doesn't change its inputs, so other weighting models can build
their own scores from the same data. To add a country, add it to
`src/config/indicators.ts`, add its data files, and list them in `src/lib/models.ts`.

Git ignores these folders, so **they aren't backed up to GitHub**:

    node_modules/               libraries installed by npm install
    dist/                       the built site
    *.zip                       deploy zips
    _temp/                      new files to sort
    _reference/                 background reading
    _trash/                     files to check, then delete
    docs/                       new files only (design.md is already tracked);
                                the SoVI and PCA recipe PDFs stay local and on Box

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

`finalNormalization` in `src/config/indicators.ts` is `"none"`, so the overall score
equals the category average. `"minmax-within-country"` would stretch overall
scores so the lowest state is 0 and the highest is 100.

## Map colors

Colors show how far each state is from the average, in standard deviations (SD).
"Worse" and "better" already allow for variables where lower is better.

| Color group | Distance from average |
| --- | --- |
| Much Worse | more than 1.5 SD worse |
| Worse | 0.5 to 1.5 SD worse |
| Near Average | within 0.5 SD |
| Better | 0.5 to 1.5 SD better |
| Much Better | more than 1.5 SD better |

Unscored maps use "lower" and "higher" instead. Breaks are recalculated for each
country and variable (`sdBreaks` in `src/lib/scoring.ts`), with every state counted
equally. Some maps don't use all five colors.

**Colors compare states within one country.** "Near Average" doesn't always mean
good, and colors can't be compared between countries. They don't show statistical
significance or account for survey error. Colors use the supplied values, while
scores are still limited to 0-100.

## Data flags

Expand a category, then hover over, focus on or tap a "!" button. Red means a
value looks wrong. Orange means something needs to be confirmed or decided. Flags
never change the data or scores. Population's flag is in the Context section.

Add `?flags=off` to the site address to hide every flag when presenting.

## Map notes

- **Welcome page:** navy header and footer, the title and "Take a Tour" on the
  left, and a spinning dot globe on the right with the atlas's countries in BYU
  blue. The globe's countries come from the config, so new countries appear
  automatically. An "Available Now" list of countries is built but hidden: set
  `SHOW_COUNTRIES` in `src/components/Intro.tsx` to show it.
- **Tour:** the footer slides away, the header shrinks into the map's header, the
  text fades, and the drawer slides in while the dot globe moves onto the map's
  globe (measured, so they match exactly). After a short beat, the explainer's
  navy fade covers the page, and the dot globe cross-fades into the real globe
  underneath it (`src/lib/globe.ts` keeps their spin in step). Closing the
  explainer zooms to the country. Timings: `MOVE` and `BEAT` in `src/App.tsx`.
  To skip the intro, link to `health-atlas/`. Settings such as `?flags=off`
  carry over between pages. With reduced motion turned on, the globe doesn't
  spin and the animations become quick fades. Edit the tour text in
  `src/components/Intro.tsx` and `src/components/Explainer.tsx`.
- **Map names:** country, sea and state names are hidden on the whole-globe view
  and fade in as you zoom closer (`LABEL_FADE` in `src/map/basemap.ts`).
- **Categories:** one opens at a time, and opening it maps it. Its variables map
  themselves. Closing it, "Back to the Overall Index" or Escape returns to the
  overall index.
- **Summary box:** always shows what's on the map. Click it or "Rankings and
  Statistics" for the right panel, which follows the map. Closing the open
  category also closes it. On phones it slides up from the bottom.
- **Escape** closes one thing at a time: the explainer, a flag note, the gear
  panel, the statistics panel, the open category, then the selected state.
- **Map buttons:** under the zoom buttons, the gear shows the weighting models
  (only equal weights work so far), and (?) reopens the explainer.
- `fitTo()` uses `easeTo`, not `flyTo`. `flyTo` zooms out far enough to load very
  large basemap tiles. The tour's globe view loads them once.
- Country tabs stay hidden until more than one country is configured.

## Status and next steps

This is a working demo, not a final index. Spencer still needs to review the
flagged data, and equal weighting is temporary.

1. Get Spencer's answers on the flags, the wealth groups, the regression outcome
   and the model documentation.
2. Compare equal weights, SoVI/PCA and regression, and add a model switch.
3. Add user data import, with Supabase if it's needed.

Before launch:

- Confirm reuse rights for the state boundaries, or use an openly licensed set.
- Ask BYU Brand & Creative about using the monogram alone.
- Check the map credit rules. The credits start closed behind the (i) button.
- Decide whether the notes in `src/config/data-flags.ts` can be public. `?flags=off`
  hides the buttons, but the notes are still in the site's JavaScript.
- Publish only the site files, not the whole repo.
- Test on a real phone and in other browsers, and add a favicon.
