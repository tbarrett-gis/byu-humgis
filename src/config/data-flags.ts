/* =============================================================================
   DATA REVIEW FLAGS: the round "!" buttons beside variables

   level "error"      = red: a value looks wrong
   level "suggestion" = orange: something to confirm or decide

   `fields` lists the spreadsheet columns that show the flag. Flags never change
   a value or a score. Delete an entry once it is resolved. To hide every flag
   when presenting, add ?flags=off to the site address.
   ============================================================================= */

import type { DataFlag } from '../types';

/** Flags for each country, by country id. */
export const FLAGS: Record<string, DataFlag[]> = {
  nigeria: [
    /* ---- red ---- */
    { level: "error", fields: ["child_breastfed"], title: "Ekiti is negative (-35.1%)",
      detail: "A percentage can't be below 0. DHS tables put small-sample estimates in parentheses, and Excel can read (35.1) as -35.1, so the real value may be 35.1. Please check the source, and whether other parentheses were lost. Shown as supplied; scored as 0 because scores can't go below 0. It also shifts this map's average and color groups." },
    { level: "error", fields: ["edu_participation"], title: "FCT (12.9%) and Sokoto (1.6%) look too low",
      detail: "FCT's adult literacy is 95.3% for men and 87.7% for women. Please check both values against the source." },
    { level: "error", fields: ["healthcare_afford"], title: "Ondo (13.1%) may be wrong",
      detail: "Ondo is also unusually low in two columns not shown on the site: treatment_pressure (14.3; state median 72.1) and medtaken_pressure (12.3). Three low values in nearby columns could be a copying error. Please check all three." },
    { level: "error", fields: ["pop"], title: "State populations look mismatched",
      detail: "Lagos is 5.6 million, while Ogun is 15.3 million and Plateau is 15.5 million. Some values may be in the wrong rows. Please check the whole column. Population isn't scored." },

    /* ---- orange ---- */
    { level: "suggestion", fields: ["wealth_1", "wealth_2", "wealth_3", "wealth_4", "wealth_5"],
      title: "Combine the five wealth groups?",
      detail: "The five shares always add up to about 100%, so they aren't independent, and together they make up 5 of the 7 Economic Security variables. Suggestion for the GIS team: combine them into one 0-100 score (everyone in the poorest group = 0, everyone in the wealthiest = 100), weighted equally with male and female unemployment. For now they are scored separately: lower is better for groups 1-2, and higher is better for groups 3-5. Group 3 could go either way." },
    { level: "suggestion", fields: ["healthcare_afford"], title: "Confirm that lower is better",
      detail: "This appears to be the share of women who have trouble getting money for treatment, so lower is scored as better. The DHS 2023-24 summary reports this problem for 47% of women nationally. It also says Anambra has the most women with any access problem (81%), and Anambra is highest here too (77.1%). The state-level DHS table hasn't been checked, so please confirm the column definition." },
    { level: "suggestion", fields: ["transport_motor"], title: "Confirm the definition and direction",
      detail: "This is assumed to be the share using motorized transport to reach healthcare, with higher being better. A high value could also mean facilities are too far to walk to. Not currently scored, because the category has only one variable." },
    { level: "suggestion", fields: ["transport_motor"], title: "The CSV and XLSX don't match",
      detail: "The site uses the XLSX. The CSV differs in 8 columns, mostly from rounding: sanitation_access, hospital_30, transport_motor, healthcare_afford, treatment_pressure, medtaken_pressure, cooking_clean and violence. Please confirm the XLSX is the right version." },
    { level: "suggestion", fields: ["child_breastfed"], title: "Confirm the definition and direction",
      detail: "The setup document lists this under Exclusive Breastfeeding but doesn't give an age range. Higher is scored as better. Wealthier states tend to have lower values, so please confirm both." },
    { level: "suggestion", fields: ["violence"], title: "Low values may reflect under-reporting",
      detail: "This doesn't measure armed conflict. Borno (13.5%) and Zamfara (9.7%) would look safer than Lagos (20.2%). Not currently scored, because the category has only one variable." },
    { level: "suggestion", fields: ["water_drink"], title: "Ebonyi (17.6%) is unusually low",
      detail: "The state median is 66.1%. It may be correct, but please check the source." },
    { level: "suggestion", fields: ["maternal_supplement"], title: "Kebbi (20.6%) is unusually low",
      detail: "The state median is 75.7%. It may be correct, but please check the source." },
    { level: "suggestion", fields: ["unemploy_f"], title: "Bauchi (71.1%) and Kebbi (70.5%) are unusually high",
      detail: "The state median is 32.4%. They may be correct, but please check the source." }
  ]
};
