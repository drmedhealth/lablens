import type { OrganSystem } from "./schemas";

/**
 * Offline reference library of common blood markers.
 *
 * Used to (1) recognise markers regardless of how a lab names them,
 * (2) map markers to organ systems for the 3D body, and (3) provide
 * educational explanations when no AI provider is configured (demo mode).
 *
 * Content is general and educational. It is not a diagnosis.
 */
export interface MarkerReference {
  key: string;
  label: string;
  aliases: readonly string[];
  organ: OrganSystem;
  panel: string;
  whatItMeasures: string;
  causesHigh: readonly string[];
  causesLow: readonly string[];
  lifestyle: readonly string[];
}

export const MARKER_CATALOGUE: readonly MarkerReference[] = [
  /* Liver ------------------------------------------------------------------ */
  {
    key: "alt",
    label: "ALT",
    aliases: ["alt", "sgpt", "alanine aminotransferase", "alanine transaminase"],
    organ: "liver",
    panel: "Liver function",
    whatItMeasures:
      "ALT is an enzyme found mostly in liver cells. When liver cells are irritated or damaged, more ALT leaks into the blood.",
    causesHigh: [
      "Fatty liver (often linked to weight, insulin resistance or alcohol)",
      "Some medicines and supplements, including high-dose paracetamol and statins",
      "Recent intense exercise or muscle injury",
      "Viral hepatitis or other liver inflammation",
    ],
    causesLow: ["Usually not clinically significant", "Can be seen with low vitamin B6"],
    lifestyle: [
      "Alcohol intake",
      "Body weight and abdominal fat",
      "Diet high in refined sugar and fructose",
      "Supplements and over-the-counter medicines",
    ],
  },
  {
    key: "ast",
    label: "AST",
    aliases: ["ast", "sgot", "aspartate aminotransferase", "aspartate transaminase"],
    organ: "liver",
    panel: "Liver function",
    whatItMeasures:
      "AST is an enzyme found in the liver, heart and muscles. Raised levels can reflect stress on any of these tissues.",
    causesHigh: [
      "Fatty liver or other liver inflammation",
      "Strenuous exercise or muscle injury",
      "Alcohol use",
      "Certain medicines",
    ],
    causesLow: ["Usually not clinically significant"],
    lifestyle: ["Alcohol intake", "Recent heavy workouts", "Body weight"],
  },
  {
    key: "alp",
    label: "Alkaline phosphatase",
    aliases: ["alp", "alkaline phosphatase", "alk phos"],
    organ: "liver",
    panel: "Liver function",
    whatItMeasures:
      "ALP is an enzyme from the liver, bile ducts and bones. It helps show how bile is flowing and how active bone growth is.",
    causesHigh: [
      "Bile flow problems such as gallstones",
      "Normal bone growth in teenagers, or healing fractures",
      "Pregnancy",
      "Some medicines",
    ],
    causesLow: ["Low zinc or magnesium", "Malnutrition", "Some rare inherited conditions"],
    lifestyle: ["Diet quality", "Alcohol intake"],
  },
  {
    key: "ggt",
    label: "GGT",
    aliases: ["ggt", "gamma gt", "gamma glutamyl transferase", "gamma-glutamyl transferase"],
    organ: "liver",
    panel: "Liver function",
    whatItMeasures:
      "GGT is a liver enzyme that is sensitive to alcohol and bile duct irritation. It is often read together with ALP.",
    causesHigh: ["Regular alcohol use", "Fatty liver", "Bile duct problems", "Some medicines"],
    causesLow: ["Usually not clinically significant"],
    lifestyle: ["Alcohol intake", "Body weight", "Smoking"],
  },
  {
    key: "bilirubin",
    label: "Total bilirubin",
    aliases: ["bilirubin", "total bilirubin", "bilirubin total", "tbil"],
    organ: "liver",
    panel: "Liver function",
    whatItMeasures:
      "Bilirubin is a yellow pigment made when old red blood cells are broken down. The liver processes it so it can leave the body.",
    causesHigh: [
      "Gilbert syndrome, a common and harmless inherited variant",
      "Fasting or illness",
      "Faster breakdown of red blood cells",
      "Liver or bile duct problems",
    ],
    causesLow: ["Usually not clinically significant"],
    lifestyle: ["Fasting or skipped meals", "Hydration", "Alcohol intake"],
  },
  {
    key: "albumin",
    label: "Albumin",
    aliases: ["albumin", "alb", "serum albumin"],
    organ: "liver",
    panel: "Liver function",
    whatItMeasures:
      "Albumin is the main protein made by the liver. It keeps fluid inside blood vessels and carries hormones and medicines.",
    causesHigh: ["Dehydration"],
    causesLow: [
      "Inflammation or recent illness",
      "Low protein intake",
      "Liver or kidney conditions",
    ],
    lifestyle: ["Protein intake", "Hydration"],
  },

  /* Kidneys ---------------------------------------------------------------- */
  {
    key: "creatinine",
    label: "Creatinine",
    aliases: ["creatinine", "creat", "serum creatinine", "cr"],
    organ: "kidneys",
    panel: "Kidney function",
    whatItMeasures:
      "Creatinine is a waste product from normal muscle activity. Healthy kidneys filter it out, so blood levels reflect kidney filtering.",
    causesHigh: [
      "Dehydration",
      "High muscle mass or recent heavy exercise",
      "High meat or creatine supplement intake",
      "Reduced kidney filtering",
    ],
    causesLow: ["Lower muscle mass", "Pregnancy"],
    lifestyle: ["Hydration", "Creatine supplements", "Protein intake", "Exercise before the test"],
  },
  {
    key: "egfr",
    label: "eGFR",
    aliases: ["egfr", "estimated gfr", "gfr", "estimated glomerular filtration rate"],
    organ: "kidneys",
    panel: "Kidney function",
    whatItMeasures:
      "eGFR estimates how much blood your kidneys filter per minute. It is calculated from creatinine, age and sex.",
    causesHigh: ["Usually not a concern"],
    causesLow: [
      "Dehydration on the day of the test",
      "Natural decline with age",
      "High blood pressure or diabetes affecting the kidneys",
      "Some medicines such as NSAID painkillers",
    ],
    lifestyle: ["Hydration", "Blood pressure", "Blood sugar control", "NSAID painkiller use"],
  },
  {
    key: "bun",
    label: "Urea / BUN",
    aliases: ["bun", "urea", "blood urea nitrogen", "urea nitrogen"],
    organ: "kidneys",
    panel: "Kidney function",
    whatItMeasures:
      "Urea is a waste product from breaking down protein. Kidneys remove it, so it gives a rough view of kidney function and hydration.",
    causesHigh: ["Dehydration", "High protein intake", "Reduced kidney filtering"],
    causesLow: ["Low protein intake", "Overhydration", "Liver conditions"],
    lifestyle: ["Hydration", "Protein intake"],
  },
  {
    key: "potassium",
    label: "Potassium",
    aliases: ["potassium", "k", "k+", "serum potassium"],
    organ: "kidneys",
    panel: "Electrolytes",
    whatItMeasures:
      "Potassium is an electrolyte essential for nerve signals and a steady heartbeat. The kidneys keep it in a tight range.",
    causesHigh: [
      "A sample that was handled roughly or delayed (very common)",
      "Some blood pressure medicines",
      "Reduced kidney function",
    ],
    causesLow: ["Vomiting or diarrhoea", "Diuretic (water) tablets", "Low dietary intake"],
    lifestyle: ["Fruit and vegetable intake", "Salt substitutes", "Hydration"],
  },
  {
    key: "sodium",
    label: "Sodium",
    aliases: ["sodium", "na", "na+", "serum sodium"],
    organ: "kidneys",
    panel: "Electrolytes",
    whatItMeasures:
      "Sodium is the main electrolyte controlling fluid balance in the body and is regulated by the kidneys and hormones.",
    causesHigh: ["Dehydration", "Not drinking enough water"],
    causesLow: ["Drinking very large amounts of water", "Some medicines", "Vomiting or diarrhoea"],
    lifestyle: ["Fluid intake", "Salt intake", "Endurance exercise"],
  },

  /* Heart / lipids --------------------------------------------------------- */
  {
    key: "total_cholesterol",
    label: "Total cholesterol",
    aliases: ["total cholesterol", "cholesterol total", "cholesterol", "tc", "chol"],
    organ: "heart",
    panel: "Lipid panel",
    whatItMeasures:
      "Total cholesterol is the sum of cholesterol carried in your blood. It is best read alongside LDL, HDL and triglycerides.",
    causesHigh: [
      "Diet high in saturated fat",
      "Family history (inherited high cholesterol)",
      "Underactive thyroid",
      "Low physical activity",
    ],
    causesLow: ["Cholesterol-lowering medicines", "Overactive thyroid", "Malnutrition"],
    lifestyle: ["Saturated fat intake", "Fibre intake", "Physical activity", "Body weight"],
  },
  {
    key: "ldl",
    label: "LDL cholesterol",
    aliases: ["ldl", "ldl cholesterol", "ldl c", "ldl-c", "low density lipoprotein"],
    organ: "heart",
    panel: "Lipid panel",
    whatItMeasures:
      "LDL carries cholesterol into artery walls. Over many years, higher LDL is linked to plaque build-up and heart disease risk.",
    causesHigh: [
      "Diet high in saturated and trans fats",
      "Inherited high cholesterol",
      "Underactive thyroid",
      "Low physical activity",
    ],
    causesLow: ["Cholesterol-lowering medicines", "Very low-fat diets"],
    lifestyle: [
      "Saturated fat (fatty meat, butter, pastries)",
      "Soluble fibre (oats, beans)",
      "Regular exercise",
      "Smoking",
    ],
  },
  {
    key: "hdl",
    label: "HDL cholesterol",
    aliases: ["hdl", "hdl cholesterol", "hdl c", "hdl-c", "high density lipoprotein"],
    organ: "heart",
    panel: "Lipid panel",
    whatItMeasures:
      "HDL helps carry cholesterol away from arteries back to the liver. Higher levels are generally considered protective.",
    causesHigh: ["Regular exercise", "Genetics"],
    causesLow: [
      "Low physical activity",
      "Smoking",
      "Excess weight or insulin resistance",
      "Diet high in refined carbohydrates",
    ],
    lifestyle: ["Aerobic exercise", "Not smoking", "Weight management", "Refined carbohydrates"],
  },
  {
    key: "triglycerides",
    label: "Triglycerides",
    aliases: ["triglycerides", "triglyceride", "tg", "trigs"],
    organ: "heart",
    panel: "Lipid panel",
    whatItMeasures:
      "Triglycerides are the main type of fat in the blood, used for energy. Levels rise after meals and with excess sugar or alcohol.",
    causesHigh: [
      "Not fasting before the test",
      "Diet high in sugar and refined carbohydrates",
      "Alcohol",
      "Insulin resistance or diabetes",
    ],
    causesLow: ["Very low-fat diet", "Overactive thyroid"],
    lifestyle: ["Sugar and alcohol intake", "Fasting before the test", "Physical activity"],
  },

  /* Blood (CBC) ------------------------------------------------------------ */
  {
    key: "hemoglobin",
    label: "Haemoglobin",
    aliases: ["hemoglobin", "haemoglobin", "hb", "hgb"],
    organ: "blood",
    panel: "Full blood count",
    whatItMeasures:
      "Haemoglobin is the oxygen-carrying protein inside red blood cells. Low levels are called anaemia.",
    causesHigh: ["Dehydration", "Smoking", "Living at high altitude"],
    causesLow: [
      "Iron deficiency (often from diet or blood loss, including heavy periods)",
      "Low vitamin B12 or folate",
      "Chronic illness or inflammation",
    ],
    lifestyle: ["Iron-rich foods", "Vitamin B12 and folate intake", "Hydration"],
  },
  {
    key: "rbc",
    label: "Red blood cells",
    aliases: ["rbc", "red blood cells", "red blood cell count", "erythrocytes", "red cell count"],
    organ: "blood",
    panel: "Full blood count",
    whatItMeasures: "This counts how many red blood cells, which carry oxygen, are in your blood.",
    causesHigh: ["Dehydration", "Smoking", "High altitude"],
    causesLow: ["Iron, B12 or folate deficiency", "Blood loss", "Chronic illness"],
    lifestyle: ["Diet quality", "Hydration"],
  },
  {
    key: "hematocrit",
    label: "Haematocrit",
    aliases: ["hematocrit", "haematocrit", "hct", "pcv", "packed cell volume"],
    organ: "blood",
    panel: "Full blood count",
    whatItMeasures:
      "Haematocrit is the percentage of your blood volume made up of red blood cells.",
    causesHigh: ["Dehydration", "Smoking"],
    causesLow: ["Anaemia from iron, B12 or folate deficiency", "Blood loss"],
    lifestyle: ["Hydration", "Iron intake"],
  },
  {
    key: "mcv",
    label: "MCV",
    aliases: ["mcv", "mean corpuscular volume", "mean cell volume"],
    organ: "blood",
    panel: "Full blood count",
    whatItMeasures:
      "MCV is the average size of your red blood cells. It helps tell different types of anaemia apart.",
    causesHigh: ["Low vitamin B12 or folate", "Alcohol use", "Some medicines"],
    causesLow: ["Iron deficiency", "Inherited traits such as thalassaemia trait"],
    lifestyle: ["Alcohol intake", "Iron, B12 and folate intake"],
  },
  {
    key: "wbc",
    label: "White blood cells",
    aliases: [
      "wbc",
      "white blood cells",
      "white blood cell count",
      "leukocytes",
      "white cell count",
    ],
    organ: "blood",
    panel: "Full blood count",
    whatItMeasures:
      "White blood cells are part of your immune system. Their count rises and falls with infection, inflammation and stress.",
    causesHigh: [
      "Recent infection",
      "Physical or emotional stress",
      "Smoking",
      "Steroid medicines",
    ],
    causesLow: ["Recent viral infection", "Some medicines", "Low B12 or folate"],
    lifestyle: ["Smoking", "Sleep and stress", "Recent illness"],
  },
  {
    key: "platelets",
    label: "Platelets",
    aliases: ["platelets", "plt", "platelet count", "thrombocytes"],
    organ: "blood",
    panel: "Full blood count",
    whatItMeasures: "Platelets are small cell fragments that help your blood clot.",
    causesHigh: ["Recent infection or inflammation", "Iron deficiency"],
    causesLow: ["Recent viral infection", "Some medicines", "Alcohol use"],
    lifestyle: ["Alcohol intake", "Diet quality"],
  },
  {
    key: "ferritin",
    label: "Ferritin",
    aliases: ["ferritin", "serum ferritin"],
    organ: "blood",
    panel: "Iron studies",
    whatItMeasures:
      "Ferritin reflects how much iron your body has stored. It is the most sensitive test for low iron stores.",
    causesHigh: ["Inflammation or infection", "Liver conditions", "Iron overload conditions"],
    causesLow: [
      "Low iron intake (common with vegetarian or vegan diets)",
      "Heavy periods or other blood loss",
      "Reduced iron absorption",
    ],
    lifestyle: [
      "Iron-rich foods (red meat, legumes, leafy greens)",
      "Vitamin C with iron-rich meals",
      "Tea or coffee with meals reduces absorption",
    ],
  },
  {
    key: "b12",
    label: "Vitamin B12",
    aliases: ["vitamin b12", "b12", "cobalamin", "vit b12"],
    organ: "blood",
    panel: "Vitamins",
    whatItMeasures:
      "Vitamin B12 is needed to make red blood cells and keep nerves healthy. It comes mainly from animal foods.",
    causesHigh: ["Supplements", "Liver conditions"],
    causesLow: [
      "Vegan or vegetarian diet",
      "Reduced absorption",
      "Metformin or acid-reducing medicines",
    ],
    lifestyle: ["Animal products or fortified foods", "Supplements"],
  },

  /* Thyroid ---------------------------------------------------------------- */
  {
    key: "tsh",
    label: "TSH",
    aliases: ["tsh", "thyroid stimulating hormone", "thyrotropin"],
    organ: "thyroid",
    panel: "Thyroid",
    whatItMeasures:
      "TSH is made by the pituitary gland to tell the thyroid how hard to work. It rises when the thyroid is underactive and falls when it is overactive.",
    causesHigh: ["Underactive thyroid", "Recovery from illness", "Some medicines"],
    causesLow: [
      "Overactive thyroid",
      "Too much thyroid medicine",
      "Biotin supplements affecting the test",
    ],
    lifestyle: ["Biotin supplements before testing", "Iodine intake"],
  },
  {
    key: "free_t4",
    label: "Free T4",
    aliases: ["free t4", "ft4", "free thyroxine", "t4 free"],
    organ: "thyroid",
    panel: "Thyroid",
    whatItMeasures: "Free T4 is the main hormone released by the thyroid gland.",
    causesHigh: ["Overactive thyroid", "Thyroid medicine dose"],
    causesLow: ["Underactive thyroid"],
    lifestyle: ["Biotin supplements before testing"],
  },

  /* Metabolic -------------------------------------------------------------- */
  {
    key: "glucose",
    label: "Glucose",
    aliases: [
      "glucose",
      "fasting glucose",
      "blood glucose",
      "glucose fasting",
      "fbg",
      "fasting blood sugar",
    ],
    organ: "metabolic",
    panel: "Metabolic",
    whatItMeasures:
      "Glucose is the sugar in your blood. A fasting level shows how well your body manages blood sugar between meals.",
    causesHigh: [
      "Not fasting before the test",
      "Insulin resistance or prediabetes",
      "Stress or illness",
      "Steroid medicines",
    ],
    causesLow: ["Long fasting", "Intense exercise", "Diabetes medicines"],
    lifestyle: [
      "Refined carbohydrates and sugary drinks",
      "Physical activity",
      "Sleep",
      "Body weight",
    ],
  },
  {
    key: "hba1c",
    label: "HbA1c",
    aliases: [
      "hba1c",
      "a1c",
      "glycated hemoglobin",
      "glycated haemoglobin",
      "hemoglobin a1c",
      "haemoglobin a1c",
    ],
    organ: "metabolic",
    panel: "Metabolic",
    whatItMeasures: "HbA1c reflects your average blood sugar over roughly the last three months.",
    causesHigh: ["Prediabetes or diabetes", "Iron deficiency can falsely raise it"],
    causesLow: ["Recent blood loss or faster red cell turnover"],
    lifestyle: [
      "Sugar and refined carbohydrate intake",
      "Regular exercise",
      "Weight management",
      "Sleep",
    ],
  },
  {
    key: "vitamin_d",
    label: "Vitamin D",
    aliases: [
      "vitamin d",
      "25 oh vitamin d",
      "25-hydroxyvitamin d",
      "25 hydroxy vitamin d",
      "vit d",
      "25ohd",
    ],
    organ: "metabolic",
    panel: "Vitamins",
    whatItMeasures:
      "Vitamin D supports bone health, muscles and the immune system. Most comes from sunlight on the skin.",
    causesHigh: ["High-dose supplements"],
    causesLow: ["Limited sun exposure, especially in winter", "Darker skin", "Low dietary intake"],
    lifestyle: ["Safe sun exposure", "Oily fish, eggs and fortified foods", "Supplements"],
  },
  {
    key: "crp",
    label: "CRP",
    aliases: [
      "crp",
      "c reactive protein",
      "c-reactive protein",
      "hs crp",
      "hscrp",
      "high sensitivity crp",
    ],
    organ: "other",
    panel: "Inflammation",
    whatItMeasures:
      "CRP is a protein made by the liver in response to inflammation anywhere in the body.",
    causesHigh: ["Recent infection or injury", "Chronic inflammation", "Excess weight", "Smoking"],
    causesLow: ["Low levels are normal"],
    lifestyle: ["Smoking", "Body weight", "Sleep", "Recent illness"],
  },
  {
    key: "calcium",
    label: "Calcium",
    aliases: ["calcium", "total calcium", "serum calcium", "ca"],
    organ: "metabolic",
    panel: "Metabolic",
    whatItMeasures:
      "Calcium is a mineral needed for bones, muscles, nerves and the heartbeat. Its level is tightly controlled by hormones and the kidneys.",
    causesHigh: [
      "Overactive parathyroid glands",
      "Too much calcium or vitamin D from supplements",
      "Dehydration",
    ],
    causesLow: [
      "Low vitamin D",
      "Low albumin (a blood protein that carries calcium)",
      "Low magnesium",
    ],
    lifestyle: ["Calcium and vitamin D intake", "Supplements", "Hydration"],
  },
  {
    key: "uric_acid",
    label: "Uric acid",
    aliases: ["uric acid", "urate", "serum urate"],
    organ: "kidneys",
    panel: "Metabolic",
    whatItMeasures:
      "Uric acid is a waste product from breaking down purines found in food and cells. High levels can cause gout.",
    causesHigh: [
      "Diet high in red meat, seafood or sugary drinks",
      "Alcohol (especially beer)",
      "Dehydration",
    ],
    causesLow: ["Usually not clinically significant"],
    lifestyle: ["Alcohol intake", "Sugary drinks", "Hydration", "Red meat and shellfish"],
  },
];

/**
 * Normalises a marker name for matching: lowercase, letters, digits and combining
 * marks only. Unicode-aware, so Cyrillic, CJK, Arabic or Devanagari names keep
 * their identity instead of collapsing to "". A name with no letters or digits at
 * all (e.g. "—") falls back to its trimmed, lowercased raw form, so the key is
 * never empty for a non-empty name.
 */
export function normaliseName(name: string): string {
  const lowered = name.normalize("NFKC").toLowerCase();
  const key = lowered.replace(/[^\p{L}\p{N}\p{M}]/gu, "");
  return key || lowered.trim();
}

const ALIAS_INDEX: ReadonlyMap<string, MarkerReference> = new Map(
  MARKER_CATALOGUE.flatMap((ref) =>
    [ref.key, ref.label, ...ref.aliases].map((alias) => [normaliseName(alias), ref] as const),
  ),
);

/**
 * Finds the catalogue entry for a marker name as printed by a lab, e.g.
 * "Alanine Aminotransferase (ALT/SGPT)" or "Cholesterol, LDL".
 */
export function findMarkerReference(name: string): MarkerReference | null {
  const candidates = new Set<string>();
  const outside = name.replace(/\(.*?\)/g, " ");
  candidates.add(name);
  candidates.add(outside);
  for (const match of name.matchAll(/\(([^)]*)\)/g)) {
    for (const part of (match[1] ?? "").split(/[/,;]/)) candidates.add(part);
  }
  // "Cholesterol, LDL" -> "LDL Cholesterol"
  const commaParts = outside.split(",").map((part) => part.trim());
  if (commaParts.length === 2) candidates.add(`${commaParts[1]} ${commaParts[0]}`);

  for (const candidate of candidates) {
    const hit = ALIAS_INDEX.get(normaliseName(candidate));
    if (hit) return hit;
  }
  return null;
}

export function getMarkerReference(key: string | null): MarkerReference | null {
  if (!key) return null;
  return MARKER_CATALOGUE.find((ref) => ref.key === key) ?? null;
}
