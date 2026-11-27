import { ImageResponse } from "next/og";

export const dynamic = "force-static";
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "#0b7285",
      }}
    >
      <div
        style={{
          width: 96,
          height: 96,
          borderRadius: 999,
          border: "14px solid #ffffff",
          display: "flex",
        }}
      />
    </div>,
    size,
  );
}
