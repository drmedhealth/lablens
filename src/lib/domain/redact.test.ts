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

describe("redactPII: pdf.js-style single-spaced text", () => {
  // pdf.js joins text items with single spaces, so columns collapse onto one line.
  const line = "Patient Name: Jane Doe DOB: 04/12/1980 MRN: A-99812 Collected: 2026-03-01 Sex: F";
  const { text } = redactPII(line);

  it("redacts every identifier on the line", () => {
    expect(text).not.toContain("Jane");
    expect(text).not.toContain("Doe");
    expect(text).not.toContain("04/12/1980");
    expect(text).not.toContain("A-99812");
  });

  it("keeps the collection date and other non-identifying fields", () => {
    expect(text).toContain("Collected: 2026-03-01");
    expect(text).toContain("Sex: F");
  });

  it("handles multi-word labels that follow a value", () => {
    const out = redactPII("Name: John Smith Date of Birth: 1 March 1975").text;
    expect(out).not.toContain("John Smith");
    expect(out).not.toContain("1975");
  });
});

describe("redactPII: identifiers without a separator", () => {
  it.each([
    ["DOB 04/12/1980", "04/12/1980"],
    ["Date of Birth 12-Mar-1975", "1975"],
    ["MRN 00451234", "00451234"],
    ["Patient ID 7788123", "7788123"],
    ["NHS Number 943 476 5919", "943 476 5919"],
    ["DOB/Age: 04/12/1980 / 45Y", "04/12/1980"],
  ])("redacts %s", (input, secret) => {
    expect(redactPII(input).text).not.toContain(secret);
  });
});

describe("redactPII: addresses and phone numbers", () => {
  it.each([
    ["Address: 221B Baker Street, London NW1 6XE", "Baker"],
    ["221B Baker Street", "Baker Street"],
    ["1600 Pennsylvania Ave", "Pennsylvania"],
    ["Springfield, IL 62704", "62704"],
    ["London SW1A 1AA", "SW1A 1AA"],
    ["Call 020 7946 0958", "7946"],
    ["Tel +44 20 7946 0958", "7946"],
    ["(555) 123-4567", "123-4567"],
    ["555.123.4567", "123.4567"],
  ])("redacts %s", (input, secret) => {
    expect(redactPII(input).text).not.toContain(secret);
  });

  it("does not touch result rows, ranges or units", () => {
    const rows = [
      "Glucose 95 mg/dL 70-99",
      "Platelets 250 x10^9/L 150 - 400",
      "WBC 6.1 10^3/uL 4.0-11.0",
      "eGFR >60 mL/min/1.73m2",
      "HbA1c 5.4 % 4.0 - 5.6",
      "Vitamin B12 450 pg/mL 200-900",
    ].join("\n");
    expect(redactPII(rows)).toEqual({ text: rows, count: 0 });
  });
});

describe("redactPII: non-English labels", () => {
  it.each([
    ["Nombre: Juan Pérez", "Juan Pérez"],
    ["Paciente: María López", "María López"],
    ["Fecha de nacimiento: 12/04/1980", "12/04/1980"],
    ["Nome: João Silva", "João Silva"],
    ["Data de nascimento: 01/02/1975", "01/02/1975"],
    ["CPF: 123.456.789-09", "123.456.789-09"],
    ["Nom : Dupont", "Dupont"],
    ["Prénom: Marie", "Marie"],
    ["Date de naissance: 03/04/1990", "03/04/1990"],
    ["Geburtsdatum: 05.06.1970", "05.06.1970"],
    ["Vorname: Hans", "Hans"],
    ["Nachname: Müller", "Müller"],
    ["Cognome: Rossi", "Rossi"],
    ["Data di nascita: 07/08/1965", "07/08/1965"],
    ["Codice fiscale: RSSMRA65M07H501Z", "RSSMRA65M07H501Z"],
    ["Pt. Name: Ramesh Kumar", "Ramesh Kumar"],
    ["UHID: MH123456", "MH123456"],
    ["Naam: Sunita Devi", "Sunita Devi"],
    ["नाम: सुनीता देवी", "सुनीता देवी"],
    ["Ref. By: Dr. Sharma", "Sharma"],
  ])("redacts %s", (input, secret) => {
    const { text, count } = redactPII(`${input}\nHemoglobin 13.5 g/dL 12-16`);
    expect(text).not.toContain(secret);
    expect(count).toBeGreaterThan(0);
    expect(text).toContain("Hemoglobin 13.5 g/dL 12-16");
  });

  it("redacts unseparated foreign date-of-birth labels", () => {
    expect(redactPII("geb. 05.06.1970").text).not.toContain("1970");
    expect(redactPII("née le 03/04/1990").text).not.toContain("1990");
  });

  it("keeps the collection date next to a foreign name label", () => {
    const { text } = redactPII("Nombre: Juan Pérez   Fecha de toma: 2026-03-01");
    expect(text).toContain("2026-03-01");
    expect(text).not.toContain("Juan");
  });
});
