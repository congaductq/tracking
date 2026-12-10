import { ImageResponse } from "next/og";
import { AppMark } from "@/components/app-mark";

export const dynamic = "force-static";

export function generateStaticParams() {
  return [{ size: "192" }, { size: "512" }, { size: "maskable" }];
}

export async function GET(_req: Request, ctx: { params: Promise<{ size: string }> }) {
  const { size } = await ctx.params;
  if (size === "maskable") {
    // Maskable icons need the art inside the central 80% safe zone and a full-bleed background.
    return new ImageResponse(<AppMark size={512} padding={0.3} radius={0} />, { width: 512, height: 512 });
  }
  const px = size === "192" ? 192 : 512;
  return new ImageResponse(<AppMark size={px} radius={0} />, { width: px, height: px });
}
