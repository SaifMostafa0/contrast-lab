export const SITE_NAME = "Contrast Lab";
export const SITE_DESCRIPTION =
  "Build accessible colour palettes in OKLCH and check every pairing against WCAG 2.2 contrast and APCA.";
export const REPO_URL = "https://github.com/SaifMostafa0/contrast-lab";

/** Absolute site origin for metadata: the production domain on Vercel, localhost otherwise. */
export function siteUrl(): URL {
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (host) return new URL(`https://${host}`);
  return new URL(`http://localhost:${process.env.PORT ?? 3000}`);
}
