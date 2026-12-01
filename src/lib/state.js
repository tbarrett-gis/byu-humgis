/* What the page is showing, and shortcuts to the current country. */

var LAYER_COMPOSITE = 'composite';

/* ----------------------------------------------------------------- state -- */

var SCHEMA = null;              // resolved config: categories, countries, order

var state = {
  country: null,
  layerKey: LAYER_COMPOSITE,    // 'composite' | 'cat:<id>' | 'ind:<field>'
  data: {},                     // countryId -> GeoJSON FeatureCollection
  scores: {},                   // countryId -> [scoreRegion result] by feature id
  selectedId: null,
  openCategories: {},           // categoryId -> bool, accordion memory
  statsOpen: false              // the summary's "more stats" section
};

function cfg(){ return SCHEMA.countries[state.country]; }
function geo(){ return state.data[state.country]; }
function scoresOf(){ return state.scores[state.country]; }
