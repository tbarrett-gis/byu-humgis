/* =============================================================================
   OVERALL HEALTH INDEX: categories, variables and weights

   Categories and variables follow data/source/nigeria_setup.docx. `field` is the
   column name in the spreadsheet. The scoring model is explained in README.md.

   direction  "direct"  = a higher value is better (default)
              "inverse" = a lower value is better
   domain     [0, 100] by default; "data" = use the lowest and highest values
   weight     1 by default, as are the country's categoryWeights
   planned    docx variables marked NA: listed in the sidebar, never scored

   Data questions for review live in src/config/data-flags.ts.
   ============================================================================= */

import type { RawConfig } from '../types';

export const CONFIG: RawConfig = {
  scoring: {
    // A category with fewer variables than this shows "Not Enough Data" and is
    // left out of the overall index. Its variables can still be mapped.
    minIndicatorsPerCategory: 2,
    // "none": the overall score is the plain average of the category scores.
    // "minmax-within-country": stretch it so the lowest state is 0, the highest 100.
    finalNormalization: "none"
  },

  categories: [
    { id: "education", label: "Education & Literacy",
      description: "Educational attainment, school participation and adult literacy." },
    { id: "economic", label: "Economic Security",
      description: "Household wealth and unemployment." },
    { id: "nutrition", label: "Nutrition & Food Security",
      description: "Food insecurity, diet quality, breastfeeding and maternal supplements." },
    { id: "water", label: "Water, Sanitation & Hygiene",
      description: "Drinking water, sanitation and handwashing facilities." },
    { id: "maternal_child", label: "Maternal & Child Care",
      description: "Care before, during and after birth, and childhood vaccines." },
    { id: "healthcare", label: "Healthcare Access",
      description: "Physical and financial access to healthcare." },
    { id: "housing", label: "Housing & Living Conditions",
      description: "Housing quality and affordability, clean cooking and air pollution." },
    { id: "safety", label: "Safety & Protection",
      description: "Exposure to abuse and armed conflict." },
    { id: "climate", label: "Climate & Environmental Risk",
      description: "Exposure to climate and natural hazards, and community preparedness." },
    { id: "social", label: "Social Connection",
      description: "Social connection within communities." },
    { id: "transportation", label: "Transportation Access",
      description: "Transportation to healthcare." }
  ],

  countries: [{
    id: "nigeria",
    label: "Nigeria",
    nameField: "nigeria_region",
    unitSingular: "state",
    unitPlural: "states",
    center: [8.7, 9.1],
    zoom: 5.2,
    categoryWeights: {},

    indicators: [
      { category: "education", field: "edu_attain", label: "Educational Attainment", unit: "%" },
      { category: "education", field: "edu_participation", label: "School Participation", unit: "%" },
      { category: "education", field: "lit_m", label: "Adult Literacy: Men", unit: "%" },
      { category: "education", field: "lit_f", label: "Adult Literacy: Women", unit: "%" },

      { category: "economic", field: "wealth_1", label: "Wealth Group 1 (Poorest)", unit: "%", direction: "inverse" },
      { category: "economic", field: "wealth_2", label: "Wealth Group 2", unit: "%", direction: "inverse" },
      { category: "economic", field: "wealth_3", label: "Wealth Group 3 (Middle)", unit: "%" },
      { category: "economic", field: "wealth_4", label: "Wealth Group 4", unit: "%" },
      { category: "economic", field: "wealth_5", label: "Wealth Group 5 (Wealthiest)", unit: "%" },
      { category: "economic", field: "unemploy_m", label: "Unemployment: Men", unit: "%", direction: "inverse" },
      { category: "economic", field: "unemploy_f", label: "Unemployment: Women", unit: "%", direction: "inverse" },

      { category: "nutrition", field: "nofood_mod", label: "Food Insecurity: Moderate", unit: "%", direction: "inverse" },
      { category: "nutrition", field: "nofood_sev", label: "Food Insecurity: Severe", unit: "%", direction: "inverse" },
      { category: "nutrition", field: "diet_diverse_frequent", label: "Diet Quality", unit: "%" },
      { category: "nutrition", field: "infant_breastfed", label: "Infant Breastfeeding", unit: "%" },
      { category: "nutrition", field: "child_breastfed", label: "Child Breastfeeding", unit: "%" },
      { category: "nutrition", field: "maternal_supplement", label: "Maternal Supplements", unit: "%" },

      { category: "water", field: "water_drink", label: "Drinking Water", unit: "%" },
      { category: "water", field: "sanitation_access", label: "Sanitation Access", unit: "%" },
      { category: "water", field: "basic_handwashing", label: "Handwashing Facilities", unit: "%" },

      { category: "maternal_child", field: "birth_precare", label: "Antenatal Care", unit: "%" },
      { category: "maternal_child", field: "birth_skill", label: "Skilled Birth Care", unit: "%" },
      { category: "maternal_child", field: "maternal_postcare", label: "Early Postnatal Care: Mothers", unit: "%" },
      { category: "maternal_child", field: "child_postcare", label: "Early Postnatal Care: Children", unit: "%" },
      { category: "maternal_child", field: "child_vaccines", label: "Child Vaccines", unit: "%" },

      { category: "healthcare", field: "hospital_30", label: "Healthcare Within 30 Minutes", unit: "%" },
      { category: "healthcare", field: "healthcare_afford", label: "Trouble Affording Healthcare", unit: "%", direction: "inverse" },

      { category: "housing", field: "cooking_clean", label: "Access to Clean Cooking", unit: "%" },
      { category: "safety", field: "violence", label: "Abuse (Reported Violence)", unit: "%", direction: "inverse" },
      { category: "transportation", field: "transport_motor", label: "Motorized Transport to Healthcare", unit: "%" }
    ],

    planned: {
      economic: ["Working Poverty", "Social Protection"],
      nutrition: ["Healthy Diet Affordability"],
      healthcare: ["Infectious Disease Treatment Coverage", "Chronic Disease Treatment Coverage",
                   "Mental Health Treatment Coverage"],
      housing: ["Housing Affordability", "Housing Crowding", "Outdoor Air Pollution Exposure"],
      safety: ["Armed Conflict"],
      climate: ["Extreme Heat", "Drought Exposure", "Earthquake Exposure", "Floods and Hurricanes",
                "Community Preparedness"],
      social: ["Social Connection"]
    },

    // Mapped but never scored.
    context: [
      { field: "LEB_f", label: "Life Expectancy at Birth: Women", unit: " years", domain: "data" },
      { field: "LEB_m", label: "Life Expectancy at Birth: Men", unit: " years", domain: "data" },
      { field: "pop", label: "Population", domain: "data" }
    ]
  }]
};
