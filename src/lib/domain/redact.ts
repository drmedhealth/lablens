/**
 * Best-effort removal of obvious personal identifiers from report text before
 * it leaves the device. It targets labelled fields (Name, DOB, MRN, ...) and
 * common identifier formats. It is a safety net, not a guarantee: an unlabelled
 * name printed on its own line, for example, can't be recognised.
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
    String.raw`(^|[\s|,;(])(d\.?o\.?b\.?|date\s*of\s*birth|birth\s*date)\s+${DATE_VALUE}`,
    "gim",
  ),
  new RegExp(
    String.raw`(^|[\s|,;(])(mrn|patient\s*id|medical\s*record\s*(?:number|no\.?)?|(?:nhs|health|insurance|member|policy|account|accession|chart)\s*(?:id|no\.?|number))\s+${ID_VALUE}`,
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
