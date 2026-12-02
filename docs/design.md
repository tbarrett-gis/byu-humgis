# Design guide

Adapted for this site from the BYU branding and typography notes. It isn't
official BYU guidance, and it doesn't mean BYU has approved the design. Check
[brand.byu.edu](https://brand.byu.edu) before launch.

## Style

- IBM Plex Sans, from Google Fonts. Weights: 400, 500 and 600. Ringside Narrow
  is only for official logo files, and we don't need a license to use those.
- Title Case for titles, headings, labels and buttons (Chicago style: short
  words like "a", "of", "to" and "than" stay lowercase). Full sentences use
  sentence case. Few text colors, and one or two kinds of emphasis at a time.
- Square corners everywhere except the round "!" data flags.
- Compact: 14px main text and nothing under 12px. **This is smaller than BYU's
  suggested 16px or more for online body text**, chosen so the drawer fits more
  data. Use 16px on pages meant for reading.
- Text needs at least 4.5:1 contrast with its background. Everything must be
  usable by keyboard, with a visible focus outline.

| Color | Value | Used for |
| --- | --- | --- |
| BYU navy | `#002E5D` | Header, headings, selected state, open categories |
| BYU blue | `#0047BA` | Links, buttons, focus outlines, active items |
| Tint | `#EDF4FB` | Open, active and hovered items |
| Text | `#24303C`, `#53606D` | Main and secondary text |
| Light gray | `#F6F6F8` | Hovered variables |
| Edges | `#C3CAD2`, `#E3E6EA` | Boxes, dividers |

## Logo

The white BYU monogram is at the top right and links to byu.edu. The site title
is at the top left and links to the main page. Use the official file in
`public/brand/` and don't change it. The site only needs the white monogram on
navy; get the navy one from brand.byu.edu if a light background ever needs it. BYU's
[monogram rules](https://brand.byu.edu/monogram) say it must be at least 56px
wide, with clear space around it equal to the width of the "B". They don't say
whether a project site may use the monogram alone, so **ask BYU Brand & Creative
before launch**.

## Map

- **Source:** OpenFreeMap vector tiles (OpenStreetMap data), limited to water,
  rivers, country borders and a few names. State names come from our own data.
  All names are hidden on the whole-globe view, where they'd be cramped, and fade
  in as you zoom closer (`LABEL_FADE` in `src/map/basemap.ts`).
- **Terrain:** open elevation tiles hosted on AWS. Keep the credits in
  `src/map/basemap.ts`.
- **Terrain over the states:** the states are 75% opaque (`FILL_OPACITY`), with
  black-only shadows drawn over them. MapLibre has no Multiply blend mode for
  these layers, but this looks similar. For stronger or softer terrain, change
  `hillshade-exaggeration` in `src/map/basemap.ts`.
- **Colors:** `RAMP_INDEX` (orange to blue) is for scores and `RAMP_CONTEXT`
  (brown) is for unscored data. Both are in `src/map/colors.ts`. Recheck color-blind
  safety after changing colors or opacity.
- **Summary:** one box holds the score, main bar and legend for whatever is on
  the map. It stays visible while the drawer scrolls. Its labeled button opens the
  statistics panel on the right, so the stats don't push the categories down.
- **Ranking chart:** bars grow left or right from the average, in SDs, in the
  state's map color. Faint lines mark the color-group edges. Rows are square.
- **Welcome page:** a BYU-style landing page. Navy header and footer, a white
  hero with left-aligned navy text and one main action, and a dot globe on the
  right: navy land dots, with the atlas's countries in BYU blue. No photos, no
  Church branding, and no claims the data can't support. The motion is slow and
  calm, and people who turn on reduced motion get a still globe and quick fades.
- **Tour:** the welcome page turns into the map page in one move, then the
  explainer's navy fade (55%, blurred) covers the cross-fade from the dot globe
  to the real globe, so the swap is never seen.
- **Color groups:** based on standard deviations but given plain names, because
  our readers are healthcare staff. See "Map colors" in the README.
- **Bars:** they run from worst to best state, so when lower is better, the max
  is on the left. Wider colors cover more values, not more states. Bars have
  different scales, so don't compare marker positions between them.
- **Satellite:** not used, because its colors would compete with the data.
