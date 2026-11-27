import { describe, expect, it } from "vitest";

import { REDACTED, redactPII } from "./redact";

const SAMPLE = `Northwind Diagnostics
Patient Name: Jane Q. Doe        Sex: F
DOB: 04/12/1980
MRN: 00451234
Phone: (555) 123-4567   Email: jane.doe@example.com
SSN 123-45-6789
Ordering Physician: Dr. Alan Smith

Test           Result   Range
Platelets      250      150 400
ALT            68       7-56
Sodium         140      135 - 145`;

describe("redactPII", () => {
  const { text, count } = redactPII(SAMPLE);

  it("removes labelled identifiers", () => {
    expect(text).not.toContain("Jane Q. Doe");
    expect(text).not.toContain("04/12/1980");
    expect(text).not.toContain("00451234");
    expect(text).not.toContain("Alan Smith");
  });

  it("removes contact details and SSNs", () => {
    expect(text).not.toContain("jane.doe@example.com");
    expect(text).not.toContain("123-4567");
    expect(text).not.toContain("123-45-6789");
    expect(count).toBeGreaterThanOrEqual(6);
    expect(text).toContain(REDACTED);
  });

  it("keeps lab values and ranges intact", () => {
    expect(text).toContain("Platelets      250      150 400");
    expect(text).toContain("ALT            68       7-56");
    expect(text).toContain("Sodium         140      135 - 145");
    expect(text).toContain("Sex: F");
  });

  it("leaves text without identifiers unchanged", () => {
    expect(redactPII("ALT 68 U/L")).toEqual({ text: "ALT 68 U/L", count: 0 });
  });
});
