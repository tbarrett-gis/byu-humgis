// ---------- generic helpers ----------
function clamp01(v){ return Math.min(Math.max(v, 0), 1); }

// Normalize a raw value to 0..1 "goodness" (1 = healthier).
// domain: [min,max]; invert: true when lower raw value = better.
function goodness(raw, domain, invert){
  if (raw == null || !isFinite(raw)) return null;
  var min = domain[0], max = domain[1];
  var n = (max === min) ? 0.5 : (raw - min) / (max - min);
  n = clamp01(n);
  return invert ? 1 - n : n;
}

function quantileBreaks(values, classes){
  var sorted = values.slice().sort(function(a,b){ return a-b; });
  var b = [];
  for (var i = 1; i < classes; i++){
    var idx = Math.floor((i / classes) * sorted.length);
    b.push(sorted[Math.min(idx, sorted.length - 1)]);
  }
  return b;
}

function meanOf(arr){
  var v = arr.filter(function(x){ return x != null && isFinite(x); });
  if (!v.length) return null;
  return v.reduce(function(a,b){ return a+b; }, 0) / v.length;
}

// ---------- country configurations ----------
// dir: 'inv' = lower raw is better. domain: [0,100] fixed, or 'data' = min-max across features.
// sub: name of sub-composite (sub members share one slot in the final score).
// context: true = mappable but excluded from the composite.
var COUNTRIES = {
  guatemala: {
    label: 'Guatemala',
    service: 'https://services.arcgis.com/FvF9MZKp3JWPrSkg/arcgis/rest/services/Guatemala_Map_NEWVARIABLES/FeatureServer/0',
    nameField: 'adm1_name',
    unitSingular: 'department', unitPlural: 'departments',
    view: [15.7, -90.3, 7],
    indicators: [
      { f:'Chronic_Child_Malnutrition_U5____', label:'Chronic Child Malnutrition U5', unit:'%', dir:'inv', group:'Nutrition & Growth', domain:[0,100] },
      { f:'Child_Stunting_U5____', label:'Child Stunting U5', unit:'%', dir:'inv', group:'Nutrition & Growth', domain:[0,100] },
      { f:'Low_Birth_Weight____', label:'Low Birth Weight', unit:'%', dir:'inv', group:'Nutrition & Growth', domain:[0,100] },
      { f:'Morbidity_and_Incidence_of_Malnutrition_Under_Age_5____', label:'Morbidity & Malnutrition Incidence U5', unit:'%', dir:'inv', group:'Nutrition & Growth', domain:[0,100] },
      { f:'Women_Overweight____', label:'Women Overweight', unit:'%', dir:'inv', group:"Women's Health", domain:[0,100] },
      { f:'Neonatal_Mortality____', label:'Neonatal Mortality', unit:'%', dir:'inv', group:'Mortality', domain:[0,100] },
      { f:'Maternal_Mortality____', label:'Maternal Mortality', unit:'%', dir:'inv', group:'Mortality', domain:[0,100] },
      { f:'Child_Anemia_Prevalence____', label:'Child Anemia Prevalence', unit:'%', dir:'inv', group:'Anemia', domain:[0,100] },
      { f:'Women_Anemia_Prevalence____', label:'Women Anemia Prevalence', unit:'%', dir:'inv', group:'Anemia', domain:[0,100] },
      { f:'Children_Under_5_Receiving_Vitamin_or_Mineral_Supplements____', label:'Children U5 Receiving Vitamin/Mineral Supplements', unit:'%', dir:'std', group:'Nutrition Interventions', domain:[0,100] },
      { f:'Children_with_Diarrhea_Receiving_Continued_Feeding_and_Oral_Rehydration_Solution____', label:'Diarrhea: Continued Feeding + ORS', unit:'%', dir:'std', group:'Nutrition Interventions', domain:[0,100] },
      { f:'Households_with_Drinking_Water____', label:'Households with Drinking Water', unit:'%', dir:'std', group:'Water & Sanitation', domain:[0,100] },
      { f:'Households_with_Clean_Water_and_Sanitation_Services____', label:'Households with Clean Water & Sanitation', unit:'%', dir:'std', group:'Water & Sanitation', domain:[0,100] },
      { f:'Infants_Ever_Breastfed____', label:'Infants Ever Breastfed', unit:'%', dir:'std', group:'Breastfeeding', domain:[0,100], sub:'Breastfeeding' },
      { f:'Breastfeeding_Initiated_Within_One_Hour_of_Birth____', label:'Breastfeeding Initiated Within 1 Hour', unit:'%', dir:'std', group:'Breastfeeding', domain:[0,100], sub:'Breastfeeding' },
      { f:'Women_with_Health_Insurance____', label:'Women with Health Insurance', unit:'%', dir:'std', group:'Health Insurance', domain:[0,100], sub:'Insurance' },
      { f:'Men_with_Health_Insurance____', label:'Men with Health Insurance', unit:'%', dir:'std', group:'Health Insurance', domain:[0,100], sub:'Insurance' },
      { f:'Poverty_Incidence____', label:'Poverty Incidence', unit:'%', dir:'inv', group:'Poverty', domain:[0,100], sub:'Poverty' },
      { f:'Extreme_Poverty_Incidence____', label:'Extreme Poverty Incidence', unit:'%', dir:'inv', group:'Poverty', domain:[0,100], sub:'Poverty' },
      { f:'No_or_Minimal_Education____', label:'No or Minimal Education', unit:'%', dir:'inv', group:'Education', domain:[0,100], sub:'Education' },
      { f:'Primary_Education_Attainment____', label:'Primary Education Attainment', unit:'%', dir:'std', group:'Education', domain:[0,100], sub:'Education' },
      { f:'Secondary_Education_Attainment____', label:'Secondary Education Attainment', unit:'%', dir:'std', group:'Education', domain:[0,100], sub:'Education' },
      { f:'Higher_Education_Attainment____', label:'Higher Education Attainment', unit:'%', dir:'std', group:'Education', domain:[0,100], sub:'Education' },
      { f:'Total_Population__2020_', label:'Total Population (2020)', unit:'', dir:'std', group:'Context (not in composite)', domain:'data', context:true },
      { f:'Indigenous_Population____', label:'Indigenous Population', unit:'%', dir:'std', group:'Context (not in composite)', domain:[0,100], context:true },
      { f:'Monthly_Rainfall__mm_', label:'Monthly Rainfall', unit:' mm', dir:'std', group:'Context (not in composite)', domain:'data', context:true }
    ]
  },
  nigeria: {
    label: 'Nigeria',
    service: 'https://services.arcgis.com/FvF9MZKp3JWPrSkg/arcgis/rest/services/Nigeria_Index_2/FeatureServer/0',
    nameField: 'State',
    unitSingular: 'state', unitPlural: 'states',
    view: [9.1, 8.7, 6],
    indicators: [
      { f:'Severe_Food_Insecurity____', label:'Severe Food Insecurity', unit:'%', dir:'inv', group:'Food & Nutrition', domain:[0,100] },
      { f:'Stuntung_____of_children_under_age_5_who_are_stunted', label:'Child Stunting U5', unit:'%', dir:'inv', group:'Food & Nutrition', domain:[0,100] },
      { f:'Anaemia____', label:'Anaemia', unit:'%', dir:'inv', group:'Food & Nutrition', domain:[0,100] },
      { f:'Vacination_Coverage____', label:'Vaccination Coverage', unit:'%', dir:'std', group:'Child Health', domain:[0,100] },
      { f:'Under_5_Mortality__Deaths_per_1_000_live_births_', label:'Under-5 Mortality', unit:' per 1,000', dir:'inv', group:'Child Health', domain:'data' },
      { f:'Modern_Contraceptive_Use____', label:'Modern Contraceptive Use', unit:'%', dir:'std', group:'Reproductive Health', domain:[0,100] },
      { f:'Teen_Pregnancy____', label:'Teen Pregnancy', unit:'%', dir:'inv', group:'Reproductive Health', domain:[0,100] },
      { f:'Health_Facility_Births____', label:'Health Facility Births', unit:'%', dir:'std', group:'Reproductive Health', domain:[0,100] },
      { f:'Polygyny____', label:'Polygyny', unit:'%', dir:'inv', group:'Reproductive Health', domain:[0,100] },
      { f:'Unmet_Needs____', label:'Unmet Need for Family Planning', unit:'%', dir:'inv', group:'Reproductive Health', domain:[0,100] },
      { f:'Fertility__TFR__Children_per_woman__', label:'Fertility (TFR)', unit:' children/woman', dir:'inv', group:'Reproductive Health', domain:'data' },
      { f:'ITN_Ownership____', label:'ITN Ownership', unit:'%', dir:'std', group:'Environment & Access', domain:[0,100] },
      { f:'Basic_Water_Access____', label:'Basic Water Access', unit:'%', dir:'std', group:'Environment & Access', domain:[0,100] },
      { f:'Secondary_Educaton____', label:'Secondary Education', unit:'%', dir:'std', group:'Education', domain:[0,100] },
      { f:'School_Gross_Attendance_Ratio____', label:'School Gross Attendance Ratio', unit:'%', dir:'std', group:'Education', domain:'data' }
    ]
  }
};

// Region label with graceful fallback — protects against a bad table join
// leaving the primary name field null (e.g. Nigeria State_Boundaries_Joined...).
function regionName(cfg, props){
  var order = [cfg.nameField, 'State', 'adm1_name', 'Region', 'GEO_ID', 'OBJECTID'];
  for (var i = 0; i < order.length; i++){
    var v = props[order[i]];
    if (v != null && String(v).trim() !== '') return String(v);
  }
  return 'Unnamed region';
}

// Resolve 'data' domains from the loaded features; mark missing fields.
function prepareCountry(cfg, features){
  var missing = [];
  cfg.indicators.forEach(function(ind){
    var vals = features.map(function(f){ return f.properties[ind.f]; })
                       .filter(function(v){ return v != null && isFinite(v); });
    if (!vals.length){ ind.missing = true; missing.push(ind.label); return; }
    ind.missing = false;
    ind.dataMin = Math.min.apply(null, vals);
    ind.dataMax = Math.max.apply(null, vals);
    ind.resolvedDomain = (ind.domain === 'data') ? [ind.dataMin, ind.dataMax] : ind.domain;
  });
  return missing;
}

// Composite: equal-weight mean of slots; sub-composite members share one slot.
// Faithful port of the org's Arcade expressions (Guatemala 17 slots, Nigeria 15 slots),
// except 'data' domains are computed from actual data instead of hardcoded guesses.
function compositeScore(cfg, props){
  var slots = {};   // key -> {sum, n}
  var order = [];
  cfg.indicators.forEach(function(ind){
    if (ind.context || ind.missing) return;
    var g = goodness(props[ind.f], ind.resolvedDomain, ind.dir === 'inv');
    if (g == null) return;
    var key = ind.sub || ind.f;
    if (!slots[key]){ slots[key] = { sum: 0, n: 0 }; order.push(key); }
    slots[key].sum += g; slots[key].n += 1;
  });
  if (!order.length) return null;
  var total = 0;
  order.forEach(function(k){ total += slots[k].sum / slots[k].n; });
  return Math.round((total / order.length) * 100 * 10) / 10;
}
