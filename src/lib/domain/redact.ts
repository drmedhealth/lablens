/**
 * Best-effort removal of obvious personal identifiers from report text before
 * it leaves the device. It targets labelled fields (Name, DOB, MRN, ...) and
 * common identifier formats. Labels are recognised in English plus common
 * Spanish, Portuguese, French, German, Italian and Hindi (Devanagari and
 * transliterated) variants. It is a safety net, not a guarantee: an unlabelled
 * name printed on its own line, or a label in another language, can't be recognised.
 */
export const REDACTED = "[REDACTED]";

export interface RedactionResult {
  text: string;
  count: number;
}

const LABEL_SEPARATOR = String.raw`\s*[:#\-]\s*`;

const LABELLED_FIELDS = [
  String.raw`patient(?:'s)?\s*name`,
  String.raw`patient\s*id`,
  String.raw`patient`,
  String.raw`full\s*name`,
  String.raw`(?:first|last|middle|given|family|sur)\s*name`,
  String.raw`name`,
  String.raw`d\.?o\.?b\.?`,
  String.raw`date\s*of\s*birth`,
  String.raw`birth\s*date`,
  String.raw`mrn`,
  String.raw`medical\s*record\s*(?:number|no\.?|#)?`,
  String.raw`(?:nhs|health|insurance|member|policy|account|accession|sample|specimen|chart|case|requisition|order)\s*(?:id|no\.?|number|#)`,
  String.raw`ssn|social\s*security\s*(?:number|no\.?)?`,
  String.raw`(?:home\s*|street\s*|postal\s*|mailing\s*)?address`,
  String.raw`phone|tel(?:ephone)?|mobile|cell|fax`,
  String.raw`e-?mail`,
  String.raw`referring\s*(?:physician|doctor)|ordering\s*(?:physician|provider)|physician|doctor|clinician`,
  // Common on Indian reports.
  String.raw`pt\.?\s*name|uhid|abha(?:\s*(?:id|no\.?|number))?|aadhaa?r(?:\s*(?:no\.?|number))?`,
  String.raw`(?:reg(?:istration)?|lab|ip|op|bill|visit)\s*(?:id|no\.?|number|#)`,
  String.raw`ref(?:\.|erred)?\s*by`,
  // Spanish
  String.raw`nombre(?:\s*(?:y\s*apellidos?|del\s*paciente|completo))?|apellidos?|paciente`,
  String.raw`fecha\s*de\s*nacimiento|f\.\s*(?:de\s*)?nac\.?|dni|nie|curp|rut`,
  String.raw`(?:n[ºo°.]*\s*(?:de\s*)?)?historia(?:\s*cl[ií]nica)?|nhc|direcci[oó]n|domicilio|tel[eé]fono|correo(?:\s*electr[oó]nico)?|m[eé]dico(?:\s*solicitante)?`,
  // Portuguese
  String.raw`nome(?:\s*(?:do\s*paciente|completo))?|data\s*de\s*nascimento|cpf|rg|prontu[aá]rio|cart[aã]o\s*sus|endere[cç]o|telefone`,
  // French
  String.raw`nom(?:\s*de\s*naissance)?|pr[eé]nom|patient(?:e)?|date\s*de\s*naissance|n[eé]e?\s*le|nir|n[°o]?\s*(?:de\s*)?(?:s[eé]curit[eé]\s*sociale|dossier)|adresse|t[eé]l[eé]phone|courriel|m[eé]decin(?:\s*prescripteur)?|docteur`,
  // German
  String.raw`vorname|nachname|patient(?:in)?|geburtsdatum|geb\.|versicherten(?:-?nummer|-?nr\.?)|krankenversicherungsnummer|patienten-?(?:id|nr\.?|nummer)|anschrift|telefon|[aä]rzt(?:in)?|einsender`,
  // Italian
  String.raw`cognome|paziente|data\s*di\s*nascita|codice\s*fiscale|tessera\s*sanitaria|indirizzo|medico\s*curante`,
  // Hindi (transliterated and Devanagari)
  String.raw`naam|mareez|mariz|rogi(?:\s*ka\s*naam)?|janm?a?\s*tithi|pita\s*ka\s*naam|नाम|मरीज़?|रोगी|जन्म\s*तिथि|पता|फ़ोन|फोन`,
];
/** Labels like "DOB/Age" or "Name / Sex" still count as the identifier label. */
const LABEL = String.raw`(?:${LABELLED_FIELDS.join("|")})(?:\s*\/\s*(?:age|sex|gender))?`;

/**
 * Value of a labelled field: up to the end of the line, a wide gap (column
 * layout), or the next "Label:" on the same line, so that
 * "Name: Jane Doe Collected: 2024-05-01" keeps the collection date.
 */
const FIELD_VALUE = String.raw`[^\n\r]*?(?=\s{3,}|\t|\s+(?:${LABEL})${LABEL_SEPARATOR}|\s+[A-Za-z][\w'/().-]{0,30}:|$)`;

const LABELLED_PATTERN = new RegExp(
  String.raw`(^|[\s|,;(])(${LABEL})${LABEL_SEPARATOR}(${FIELD_VALUE})`,
  "gim",
);

/* Identifier-shaped values after a label with no separator ("DOB 04/12/1980", "MRN 00451234"). */
const DATE_VALUE = String.raw`(?:\d{1,4}[\/.\-]\d{1,2}[\/.\-]\d{1,4}|\d{1,2}[\s\-][a-z]{3,9}\.?[\s\-]\d{2,4}|[a-z]{3,9}\.?\s+\d{1,2},?\s+\d{4})`;
const ID_VALUE = String.raw`(?:\d{3}[\s-]\d{3}[\s-]\d{4}|(?=[a-z0-9\-]*\d)[a-z0-9][a-z0-9\-]{3,})`;

const UNSEPARATED_PATTERNS: readonly RegExp[] = [
  new RegExp(
    String.raw`(^|[\s|,;(])(d\.?o\.?b\.?|date\s*of\s*birth|birth\s*date|geb\.|geburtsdatum|fecha\s*de\s*nacimiento|date\s*de\s*naissance|n[eé]e?\s*le|data\s*d[ei]\s*nascit(?:a|ment)o?|janm?a?\s*tithi|जन्म\s*तिथि)\s+${DATE_VALUE}`,
    "gim",
  ),
  new RegExp(
    String.raw`(^|[\s|,;(])(mrn|uhid|dni|nie|cpf|nir|aadhaa?r|codice\s*fiscale|patient\s*id|medical\s*record\s*(?:number|no\.?)?|(?:nhs|health|insurance|member|policy|account|accession|chart|reg(?:istration)?|lab)\s*(?:id|no\.?|number))\s+${ID_VALUE}`,
    "gim",
  ),
];

const STANDALONE_PATTERNS: readonly RegExp[] = [
  /[\w.+-]+@[\w-]+\.[\w.-]+/g, // e-mail
  /\b\d{3}-\d{2}-\d{4}\b/g, // US SSN
  // Phone numbers. Separators are required so columns of lab values never match.
  /\+\d{1,3}(?:[\s.-]?\d{2,5}){2,4}\b/g,
  /(?:\(\d{3}\)\s?|\b\d{3}[.-])\d{3}[.-]\d{4}\b/g,
  /\b0\d{2,4}[\s-]\d{3,4}[\s-]\d{3,4}\b/g, // national format with a trunk 0, e.g. 020 7946 0958
  // Street addresses, e.g. "221B Baker Street", "1600 Pennsylvania Ave".
  /\b\d{1,5}[A-Z]?\s+(?:[A-Z][A-Za-z.'-]*\s+){1,4}(?:Street|St|Avenue|Ave|Road|Rd|Lane|Ln|Drive|Boulevard|Blvd|Court|Ct|Way|Place|Pl|Terrace|Close|Crescent|Highway|Hwy)\b\.?/g,
  // US city/state/ZIP, e.g. "Springfield, IL 62704".
  /\b[A-Z][A-Za-z.'-]+(?:\s[A-Z][A-Za-z.'-]+)*,\s*[A-Z]{2}\s+\d{5}(?:-\d{4})?\b/g,
  /\b[A-Z]{1,2}\d[A-Z\d]?\s+\d[A-Z]{2}\b/g, // UK postcode, e.g. "SW1A 1AA"
];

export function redactPII(input: string): RedactionResult {
  let count = 0;

  let text = input.replace(
    LABELLED_PATTERN,
    (match, lead: string, label: string, value: string) => {
      if (value.trim().length === 0) return match;
      count += 1;
      return `${lead}${label}: ${REDACTED}`;
    },
  );

  for (const pattern of UNSEPARATED_PATTERNS) {
    text = text.replace(pattern, (_match, lead: string, label: string) => {
      count += 1;
      return `${lead}${label} ${REDACTED}`;
    });
  }

  for (const pattern of STANDALONE_PATTERNS) {
    text = text.replace(pattern, () => {
      count += 1;
      return REDACTED;
    });
  }

  return { text, count };
}
