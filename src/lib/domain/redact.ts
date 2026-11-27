/**
 * Best-effort removal of obvious personal identifiers from report text before
 * it leaves the device. It targets labelled fields (Name, DOB, MRN, ...) and
 * common identifier formats. It is a safety net, not a guarantee.
 */
export const REDACTED = "[REDACTED]";

export interface RedactionResult {
  text: string;
  count: number;
}

const LABEL_SEPARATOR = String.raw`\s*[:#\-]\s*`;
/** Value of a labelled field: up to the end of the line or a wide gap (column layout). */
const FIELD_VALUE = String.raw`[^\n\r]*?(?=\s{3,}|\t|$)`;

const LABELLED_FIELDS = [
  String.raw`patient(?:'s)?\s*name`,
  String.raw`patient`,
  String.raw`name`,
  String.raw`full\s*name`,
  String.raw`d\.?o\.?b\.?`,
  String.raw`date\s*of\s*birth`,
  String.raw`birth\s*date`,
  String.raw`mrn`,
  String.raw`medical\s*record\s*(?:number|no\.?)`,
  String.raw`patient\s*id`,
  String.raw`(?:nhs|health|insurance|member|policy|account|accession|sample|specimen)\s*(?:id|no\.?|number|#)`,
  String.raw`ssn`,
  String.raw`address`,
  String.raw`phone|tel(?:ephone)?|mobile`,
  String.raw`e-?mail`,
  String.raw`referring\s*(?:physician|doctor)|ordering\s*(?:physician|provider)|physician|doctor`,
];

const LABELLED_PATTERN = new RegExp(
  String.raw`(^|[\s|,;])((?:${LABELLED_FIELDS.join("|")}))${LABEL_SEPARATOR}(${FIELD_VALUE})`,
  "gim",
);

const STANDALONE_PATTERNS: readonly RegExp[] = [
  /[\w.+-]+@[\w-]+\.[\w.-]+/g, // e-mail
  /\b\d{3}-\d{2}-\d{4}\b/g, // US SSN
  // Phone numbers. Separators are required so columns of lab values never match.
  /\+\d{1,3}(?:[\s.-]?\d{2,5}){2,4}\b/g,
  /(?:\(\d{3}\)\s?|\b\d{3}[.-])\d{3}[.-]\d{4}\b/g,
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

  for (const pattern of STANDALONE_PATTERNS) {
    text = text.replace(pattern, () => {
      count += 1;
      return REDACTED;
    });
  }

  return { text, count };
}
