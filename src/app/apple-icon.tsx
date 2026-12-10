import { ImageResponse } from "next/og";
import { AppMark } from "@/components/app-mark";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

// iOS rounds the corners itself, so the art is full-bleed.
export default function AppleIcon() {
  return new ImageResponse(<AppMark size={180} radius={0} />, size);
}
