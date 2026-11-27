import { ImageResponse } from "next/og";

import { SITE } from "@/lib/config/site";

export const dynamic = "force-static";
export const alt = SITE.title;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const ORGANS = [
  { label: "Liver", color: "#fbbf24" },
  { label: "Kidneys", color: "#7cb5ff" },
  { label: "Heart", color: "#fbbf24" },
  { label: "Blood", color: "#ff8a80" },
  { label: "Thyroid", color: "#2dd4cf" },
];

export default function OpenGraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: 72,
        backgroundColor: "#070b14",
        color: "#e8eef8",
        fontFamily: "sans-serif",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
        <div
          style={{
            width: 72,
            height: 72,
            borderRadius: 20,
            backgroundColor: "#2dd4cf",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "#04201f",
            fontSize: 40,
            fontWeight: 700,
          }}
        >
          L
        </div>
        <div style={{ display: "flex", fontSize: 44, fontWeight: 700 }}>
          Lab<span style={{ color: "#2dd4cf" }}>Lens</span>
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        <div style={{ fontSize: 68, fontWeight: 700, lineHeight: 1.08, maxWidth: 980 }}>
          Understand your blood test in plain language.
        </div>
        <div style={{ fontSize: 30, color: "#a9b5c9" }}>
          Open source · Local-first · Bring your own AI key
        </div>
      </div>
      <div style={{ display: "flex", gap: 16 }}>
        {ORGANS.map((o) => (
          <div
            key={o.label}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              padding: "10px 18px",
              borderRadius: 999,
              border: "2px solid rgba(148,163,184,0.3)",
              fontSize: 24,
            }}
          >
            <div style={{ width: 14, height: 14, borderRadius: 999, backgroundColor: o.color }} />
            {o.label}
          </div>
        ))}
      </div>
    </div>,
    size,
  );
}
