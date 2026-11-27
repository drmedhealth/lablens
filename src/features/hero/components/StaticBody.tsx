import type { BodyOrgan, OrganActivity } from "@/lib/domain/organs";

function fill(activity: OrganActivity): string {
  if (activity.severity === "none") return "var(--fg-subtle)";
  if (activity.severity === "severe") return "var(--status-severe)";
  return activity.direction === "low" ? "var(--status-low)" : "var(--status-high)";
}

/** Flat SVG fallback used when 3D is off, WebGL is unavailable, or the scene fails. */
export function StaticBody({ activity }: { activity: Record<BodyOrgan, OrganActivity> }) {
  return (
    <svg
      viewBox="0 0 200 320"
      className="mx-auto h-full max-h-full w-auto p-6"
      aria-hidden
      focusable="false"
    >
      <g fill="var(--accent-soft)" stroke="var(--accent)" strokeWidth="1.5">
        <circle cx="100" cy="38" r="24" />
        <rect x="62" y="66" width="76" height="112" rx="32" />
        <rect x="34" y="72" width="18" height="100" rx="9" transform="rotate(8 43 72)" />
        <rect x="148" y="72" width="18" height="100" rx="9" transform="rotate(-8 157 72)" />
        <rect x="70" y="172" width="24" height="132" rx="12" />
        <rect x="106" y="172" width="24" height="132" rx="12" />
      </g>
      <rect x="92" y="60" width="16" height="7" rx="3.5" fill={fill(activity.thyroid)} />
      <path
        d="M102 92c8-10 22-2 14 10l-14 14-14-14c-8-12 6-20 14-10Z"
        fill={fill(activity.heart)}
      />
      <ellipse cx="84" cy="128" rx="22" ry="11" fill={fill(activity.liver)} />
      <rect x="104" y="138" width="24" height="7" rx="3.5" fill={fill(activity.metabolic)} />
      <ellipse cx="78" cy="152" rx="6" ry="10" fill={fill(activity.kidneys)} />
      <ellipse cx="122" cy="152" rx="6" ry="10" fill={fill(activity.kidneys)} />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <circle key={i} cx={58 + i * 17} cy={196 + (i % 2) * 8} r="4" fill={fill(activity.blood)} />
      ))}
    </svg>
  );
}
