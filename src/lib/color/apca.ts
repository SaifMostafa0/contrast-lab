import type { Rgb } from "./types";

/*
 * APCA (Accessible Perceptual Contrast Algorithm), version 0.0.98G-4g, the method under
 * consideration for WCAG 3. It is a draft: WCAG 2.x remains the conformance standard.
 * Constants from https://github.com/Myndex/apca-w3 (APCA-W3 0.0.98G-4g, sRGB).
 *
 * Unlike the WCAG 2 ratio, APCA is polarity-aware: the result is positive for dark text on a
 * light background and negative for light text on a dark background.
 */

const MAIN_TRC = 2.4;
const R_CO = 0.2126729;
const G_CO = 0.7151522;
const B_CO = 0.072175;

const NORM_BG = 0.56;
const NORM_TXT = 0.57;
const REV_TXT = 0.62;
const REV_BG = 0.65;

const BLK_THRS = 0.022;
const BLK_CLMP = 1.414;
const SCALE_BOW = 1.14;
const SCALE_WOB = 1.14;
const LO_BOW_OFFSET = 0.027;
const LO_WOB_OFFSET = 0.027;
const DELTA_Y_MIN = 0.0005;
const LO_CLIP = 0.1;

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

/** APCA's screen luminance estimate. Deliberately a simple power curve, not the sRGB piecewise one. */
export function apcaLuminance(rgb: Rgb): number {
  return (
    R_CO * clamp01(rgb.r) ** MAIN_TRC +
    G_CO * clamp01(rgb.g) ** MAIN_TRC +
    B_CO * clamp01(rgb.b) ** MAIN_TRC
  );
}

function softClampBlack(y: number): number {
  return y > BLK_THRS ? y : y + (BLK_THRS - y) ** BLK_CLMP;
}

/** Lightness contrast (Lc), roughly in [-108, 106]. Argument order matters: text first. */
export function apcaContrast(text: Rgb, background: Rgb): number {
  const yTxt = softClampBlack(apcaLuminance(text));
  const yBg = softClampBlack(apcaLuminance(background));

  if (Math.abs(yBg - yTxt) < DELTA_Y_MIN) return 0;

  let out: number;
  if (yBg > yTxt) {
    // Normal polarity: dark text on a light background.
    const sapc = (yBg ** NORM_BG - yTxt ** NORM_TXT) * SCALE_BOW;
    out = sapc < LO_CLIP ? 0 : sapc - LO_BOW_OFFSET;
  } else {
    // Reverse polarity: light text on a dark background.
    const sapc = (yBg ** REV_BG - yTxt ** REV_TXT) * SCALE_WOB;
    out = sapc > -LO_CLIP ? 0 : sapc + LO_WOB_OFFSET;
  }
  return out * 100;
}

/**
 * A coarse reading of |Lc| using the simplified "Bronze" level guidance published with APCA.
 * Only a guide: real APCA conformance depends on font size and weight.
 */
export function apcaGuidance(lc: number): string {
  const abs = Math.abs(lc);
  if (abs >= 90) return "Preferred for body text";
  if (abs >= 75) return "Minimum for body text";
  if (abs >= 60) return "Minimum for other content text";
  if (abs >= 45) return "Large or bold text, headlines";
  if (abs >= 30) return "Minimum for non-text elements, placeholders";
  if (abs >= 15) return "Barely perceptible; not for text";
  return "Effectively invisible";
}
