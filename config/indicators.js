/* =============================================================================
   COMMUNITY HEALTH INDEX — INDICATOR & WEIGHTING SCHEMA

   EDIT THIS FILE to change what the site measures or how it scores. Everything
   below the assignment line is plain JSON — same rules, same syntax, no code.
   The `_comment` block at the top documents the scoring model in full.

   Why it is a .js file and not a .json file: a browser will not `fetch()` a
   local file from a page opened with a double-click (the file:// origin blocks
   it), but it will happily load a <script>. Shipping the schema as a script tag
   means index.html works identically whether it is served by a web server or
   opened straight off disk. This is the only file that needs the wrapper — the
   country data comes from ArcGIS Online over https, which sends permissive CORS
   headers and works from either origin.

   Do not rename the global; js/app.js reads window.CHI_CONFIG.
   ============================================================================= */

window.CHI_CONFIG = {
  "schemaVersion": "1.0",
  "_comment": [
    "COMMUNITY HEALTH INDEX — INDICATOR & WEIGHTING SCHEMA",
    "",
    "This file is the single source of truth for what the site measures and how",
    "it scores. Nothing here requires touching JavaScript. Adding a country,",
    "renaming a category, re-pointing a feature service, or re-weighting the",
    "index is a change to this file alone.",
    "",
    "SCORING MODEL (a direct port of the org's ArcGIS Arcade expressions, with",
    "one deliberate change noted at the end):",
    "",
    "  1. NORMALIZE. Each indicator's raw value becomes a 0-1 'goodness' score by",
    "     min-max normalization over its `domain`. If `direction` is 'inverse',",
    "     the result is flipped (1 - n) so that 1 always means healthier.",
    "        domain: [0, 100]  -> fixed range, used for every percentage field.",
    "        domain: \"data\"    -> min/max computed across the loaded features.",
    "                              Use only for rates and counts with no natural",
    "                              0-100 range (mortality per 1,000, TFR, etc.).",
    "",
    "  2. SLOTS. Indicators sharing a `subComposite` id are averaged together and",
    "     occupy ONE slot, so a category with four education variables does not",
    "     outvote a category with one. Every other indicator is its own slot.",
    "",
    "  3. CATEGORY SCORE. Weighted mean of that category's slots, x100.",
    "",
    "  4. COMPOSITE SCORE. Weighted mean of the CATEGORY scores.",
    "",
    "  CHANGE FROM THE ARCADE VERSION: Arcade averaged all 17 slots in one flat",
    "  pool, so 'Nutrition' (4 slots) carried four times the weight of",
    "  'Women's Health' (1 slot). Averaging categories instead gives each policy",
    "  area equal voice, which is what the Healthy Places Index model requires.",
    "  Set every categoryWeight to the category's slot count to reproduce the old",
    "  flat numbers exactly.",
    "",
    "WEIGHTS. `weight` on an indicator and `categoryWeights` on a country both",
    "default to 1. They are the intended knob for future methodology work: no",
    "code changes, just numbers here. A weight of 0 excludes without deleting.",
    "",
    "MISSING DATA. An indicator whose field is absent from the service, or null",
    "for a given region, is dropped from its category's mean. A category with no",
    "usable indicators is reported as 'insufficient data' and dropped from the",
    "composite. Because the composite is a mean of the categories that ARE",
    "present, scores from countries covering different categories are NOT",
    "strictly comparable — the UI states the category count alongside the score.",
    "",
    "CONTEXT INDICATORS are mappable and charted, but never scored. They",
    "describe a place (population, rainfall, indigenous share) rather than",
    "ranking its health, so folding them into an index would be meaningless."
  ],
  "scoring": {
    "finalNormalization": "minmax-within-country",
    "_options": [
      "none",
      "minmax-within-country"
    ],
    "_note": "Applied once, to the composite only, after all regions are scored. 'minmax-within-country' stretches each country's composites so its lowest region sits at 0 and its highest at 100, spending the whole color ramp on the range that actually exists. The pre-rescale value is preserved and shown as the raw score. Category scores are NOT rescaled, so the breakdown still answers 'how is this place doing' and not only 'how does it compare'. Consequence: a 0 means 'lowest here', not 'no health', and composites become strictly within-country. Set to 'none' to report raw weighted means instead."
  },
  "categories": [
    {
      "id": "nutrition",
      "label": "Nutrition & Food Security",
      "short": "Nutrition",
      "description": "Chronic and acute undernutrition, micronutrient deficiency, and reliable access to enough food."
    },
    {
      "id": "maternal",
      "label": "Maternal & Reproductive Health",
      "short": "Maternal",
      "description": "Survival, autonomy, and health of women through pregnancy and their reproductive years."
    },
    {
      "id": "child",
      "label": "Child Health & Survival",
      "short": "Child health",
      "description": "Whether infants and children under five survive, and the birth outcomes and care that decide it."
    },
    {
      "id": "access",
      "label": "Health Access & Coverage",
      "short": "Access",
      "description": "Reach of the health system: coverage, financial protection, and preventive services actually received."
    },
    {
      "id": "wash",
      "label": "Water, Sanitation & Environment",
      "short": "WASH",
      "description": "Safe drinking water, sanitation services, and environmental exposures in the household."
    },
    {
      "id": "education",
      "label": "Education",
      "short": "Education",
      "description": "Schooling attained and attended — the strongest non-medical predictor of health outcomes."
    },
    {
      "id": "economic",
      "label": "Economic Security",
      "short": "Economic",
      "description": "Poverty and material deprivation, which gate access to every other determinant here."
    }
  ],
  "countries": [
    {
      "id": "guatemala",
      "label": "Guatemala",
      "enabled": true,
      "service": "https://services.arcgis.com/FvF9MZKp3JWPrSkg/arcgis/rest/services/Guatemala_Map_NEWVARIABLES/FeatureServer/0",
      "nameField": "adm1_name",
      "unitSingular": "department",
      "unitPlural": "departments",
      "center": [
        -90.3,
        15.7
      ],
      "zoom": 6.4,
      "categoryWeights": {},
      "indicators": [
        {
          "field": "Chronic_Child_Malnutrition_U5____",
          "label": "Chronic Child Malnutrition U5",
          "unit": "%",
          "direction": "inverse",
          "category": "nutrition",
          "domain": [
            0,
            100
          ]
        },
        {
          "field": "Child_Stunting_U5____",
          "label": "Child Stunting U5",
          "unit": "%",
          "direction": "inverse",
          "category": "nutrition",
          "domain": [
            0,
            100
          ]
        },
        {
          "field": "Morbidity_and_Incidence_of_Malnutrition_Under_Age_5____",
          "label": "Morbidity & Malnutrition Incidence U5",
          "unit": "%",
          "direction": "inverse",
          "category": "nutrition",
          "domain": [
            0,
            100
          ]
        },
        {
          "field": "Child_Anemia_Prevalence____",
          "label": "Child Anemia Prevalence",
          "unit": "%",
          "direction": "inverse",
          "category": "nutrition",
          "domain": [
            0,
            100
          ]
        },
        {
          "field": "Women_Overweight____",
          "label": "Women Overweight",
          "unit": "%",
          "direction": "inverse",
          "category": "nutrition",
          "domain": [
            0,
            100
          ],
          "note": "Treated as a nutrition-status indicator. Overweight prevalence is a weak proxy on its own and is a candidate for review."
        },
        {
          "field": "Maternal_Mortality____",
          "label": "Maternal Mortality",
          "unit": "%",
          "direction": "inverse",
          "category": "maternal",
          "domain": [
            0,
            100
          ]
        },
        {
          "field": "Women_Anemia_Prevalence____",
          "label": "Women Anemia Prevalence",
          "unit": "%",
          "direction": "inverse",
          "category": "maternal",
          "domain": [
            0,
            100
          ]
        },
        {
          "field": "Neonatal_Mortality____",
          "label": "Neonatal Mortality",
          "unit": "%",
          "direction": "inverse",
          "category": "child",
          "domain": [
            0,
            100
          ]
        },
        {
          "field": "Low_Birth_Weight____",
          "label": "Low Birth Weight",
          "unit": "%",
          "direction": "inverse",
          "category": "child",
          "domain": [
            0,
            100
          ]
        },
        {
          "field": "Children_Under_5_Receiving_Vitamin_or_Mineral_Supplements____",
          "label": "Children U5 Receiving Vitamin/Mineral Supplements",
          "unit": "%",
          "direction": "direct",
          "category": "child",
          "domain": [
            0,
            100
          ]
        },
        {
          "field": "Children_with_Diarrhea_Receiving_Continued_Feeding_and_Oral_Rehydration_Solution____",
          "label": "Diarrhea: Continued Feeding + ORS",
          "unit": "%",
          "direction": "direct",
          "category": "child",
          "domain": [
            0,
            100
          ]
        },
        {
          "field": "Infants_Ever_Breastfed____",
          "label": "Infants Ever Breastfed",
          "unit": "%",
          "direction": "direct",
          "category": "child",
          "domain": [
            0,
            100
          ],
          "subComposite": "breastfeeding"
        },
        {
          "field": "Breastfeeding_Initiated_Within_One_Hour_of_Birth____",
          "label": "Breastfeeding Initiated Within 1 Hour",
          "unit": "%",
          "direction": "direct",
          "category": "child",
          "domain": [
            0,
            100
          ],
          "subComposite": "breastfeeding"
        },
        {
          "field": "Women_with_Health_Insurance____",
          "label": "Women with Health Insurance",
          "unit": "%",
          "direction": "direct",
          "category": "access",
          "domain": [
            0,
            100
          ],
          "subComposite": "insurance"
        },
        {
          "field": "Men_with_Health_Insurance____",
          "label": "Men with Health Insurance",
          "unit": "%",
          "direction": "direct",
          "category": "access",
          "domain": [
            0,
            100
          ],
          "subComposite": "insurance"
        },
        {
          "field": "Households_with_Drinking_Water____",
          "label": "Households with Drinking Water",
          "unit": "%",
          "direction": "direct",
          "category": "wash",
          "domain": [
            0,
            100
          ]
        },
        {
          "field": "Households_with_Clean_Water_and_Sanitation_Services____",
          "label": "Households with Clean Water & Sanitation",
          "unit": "%",
          "direction": "direct",
          "category": "wash",
          "domain": [
            0,
            100
          ]
        },
        {
          "field": "No_or_Minimal_Education____",
          "label": "No or Minimal Education",
          "unit": "%",
          "direction": "inverse",
          "category": "education",
          "domain": [
            0,
            100
          ],
          "subComposite": "attainment"
        },
        {
          "field": "Primary_Education_Attainment____",
          "label": "Primary Education Attainment",
          "unit": "%",
          "direction": "direct",
          "category": "education",
          "domain": [
            0,
            100
          ],
          "subComposite": "attainment"
        },
        {
          "field": "Secondary_Education_Attainment____",
          "label": "Secondary Education Attainment",
          "unit": "%",
          "direction": "direct",
          "category": "education",
          "domain": [
            0,
            100
          ],
          "subComposite": "attainment"
        },
        {
          "field": "Higher_Education_Attainment____",
          "label": "Higher Education Attainment",
          "unit": "%",
          "direction": "direct",
          "category": "education",
          "domain": [
            0,
            100
          ],
          "subComposite": "attainment"
        },
        {
          "field": "Poverty_Incidence____",
          "label": "Poverty Incidence",
          "unit": "%",
          "direction": "inverse",
          "category": "economic",
          "domain": [
            0,
            100
          ],
          "subComposite": "poverty"
        },
        {
          "field": "Extreme_Poverty_Incidence____",
          "label": "Extreme Poverty Incidence",
          "unit": "%",
          "direction": "inverse",
          "category": "economic",
          "domain": [
            0,
            100
          ],
          "subComposite": "poverty"
        }
      ],
      "context": [
        {
          "field": "Total_Population__2020_",
          "label": "Total Population (2020)",
          "unit": "",
          "domain": "data",
          "direction": "direct"
        },
        {
          "field": "Indigenous_Population____",
          "label": "Indigenous Population",
          "unit": "%",
          "domain": [
            0,
            100
          ],
          "direction": "direct"
        },
        {
          "field": "Monthly_Rainfall__mm_",
          "label": "Monthly Rainfall",
          "unit": " mm",
          "domain": "data",
          "direction": "direct"
        }
      ]
    },
    {
      "id": "nigeria",
      "label": "Nigeria",
      "enabled": true,
      "service": "https://services.arcgis.com/FvF9MZKp3JWPrSkg/arcgis/rest/services/Nigeria_Index_2/FeatureServer/0",
      "nameField": "State",
      "unitSingular": "state",
      "unitPlural": "states",
      "center": [
        8.7,
        9.1
      ],
      "zoom": 5.2,
      "categoryWeights": {},
      "indicators": [
        {
          "field": "Severe_Food_Insecurity____",
          "label": "Severe Food Insecurity",
          "unit": "%",
          "direction": "inverse",
          "category": "nutrition",
          "domain": [
            0,
            100
          ]
        },
        {
          "field": "Stuntung_____of_children_under_age_5_who_are_stunted",
          "label": "Child Stunting U5",
          "unit": "%",
          "direction": "inverse",
          "category": "nutrition",
          "domain": [
            0,
            100
          ],
          "note": "Field name is misspelled in the published service ('Stuntung'). Rename on the next republish and update this field."
        },
        {
          "field": "Anaemia____",
          "label": "Anaemia",
          "unit": "%",
          "direction": "inverse",
          "category": "nutrition",
          "domain": [
            0,
            100
          ]
        },
        {
          "field": "Modern_Contraceptive_Use____",
          "label": "Modern Contraceptive Use",
          "unit": "%",
          "direction": "direct",
          "category": "maternal",
          "domain": [
            0,
            100
          ]
        },
        {
          "field": "Unmet_Needs____",
          "label": "Unmet Need for Family Planning",
          "unit": "%",
          "direction": "inverse",
          "category": "maternal",
          "domain": [
            0,
            100
          ]
        },
        {
          "field": "Teen_Pregnancy____",
          "label": "Teen Pregnancy",
          "unit": "%",
          "direction": "inverse",
          "category": "maternal",
          "domain": [
            0,
            100
          ]
        },
        {
          "field": "Under_5_Mortality__Deaths_per_1_000_live_births_",
          "label": "Under-5 Mortality",
          "unit": " per 1,000",
          "direction": "inverse",
          "category": "child",
          "domain": "data"
        },
        {
          "field": "Vacination_Coverage____",
          "label": "Vaccination Coverage",
          "unit": "%",
          "direction": "direct",
          "category": "access",
          "domain": [
            0,
            100
          ],
          "note": "Field name is misspelled in the published service ('Vacination')."
        },
        {
          "field": "Health_Facility_Births____",
          "label": "Health Facility Births",
          "unit": "%",
          "direction": "direct",
          "category": "access",
          "domain": [
            0,
            100
          ]
        },
        {
          "field": "Basic_Water_Access____",
          "label": "Basic Water Access",
          "unit": "%",
          "direction": "direct",
          "category": "wash",
          "domain": [
            0,
            100
          ]
        },
        {
          "field": "ITN_Ownership____",
          "label": "Insecticide-Treated Net Ownership",
          "unit": "%",
          "direction": "direct",
          "category": "wash",
          "domain": [
            0,
            100
          ]
        },
        {
          "field": "Secondary_Educaton____",
          "label": "Secondary Education",
          "unit": "%",
          "direction": "direct",
          "category": "education",
          "domain": [
            0,
            100
          ],
          "subComposite": "attainment",
          "note": "Field name is misspelled in the published service ('Educaton')."
        },
        {
          "field": "School_Gross_Attendance_Ratio____",
          "label": "School Gross Attendance Ratio",
          "unit": "%",
          "direction": "direct",
          "category": "education",
          "domain": "data",
          "subComposite": "attainment"
        }
      ],
      "context": [
        {
          "field": "Fertility__TFR__Children_per_woman__",
          "label": "Fertility (TFR)",
          "unit": " children/woman",
          "direction": "direct",
          "domain": "data",
          "note": "Context only. Whether a higher or lower TFR is \"better\" is a normative judgement, so it is mapped but never scored."
        },
        {
          "field": "Polygyny____",
          "label": "Polygyny",
          "unit": "%",
          "direction": "direct",
          "domain": [
            0,
            100
          ],
          "note": "Context only. Describes household structure, not a health outcome — mapping it is useful, scoring it is not."
        }
      ]
    }
  ]
};
