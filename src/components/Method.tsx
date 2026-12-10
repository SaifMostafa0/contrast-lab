import type { ReactNode } from "react";

const linkClass = "font-medium text-accent underline underline-offset-4";

function Item({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h3 className="text-sm font-semibold">{title}</h3>
      <p className="mt-1.5 text-sm leading-relaxed text-muted">{children}</p>
    </div>
  );
}

export function Method() {
  return (
    <section id="method" aria-labelledby="method-heading" className="mt-12 scroll-mt-6 border-t border-line pt-8">
      <h2 id="method-heading" className="text-xl font-semibold tracking-tight">
        How it works
      </h2>
      <div className="mt-5 grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
        <Item title="Even steps in OKLab">
          Scales are built in{" "}
          <a className={linkClass} href="https://bottosson.github.io/posts/oklab/">
            OKLab/OKLCH
          </a>{" "}
          (Björn Ottosson), where equal changes in L look like equal changes in lightness. Steps run from L 0.98 to
          0.22 in equal increments at the brand hue; your exact colour replaces the nearest step.
        </Item>
        <Item title="Gamut mapping">
          Vivid hues cannot keep their chroma at every lightness inside sRGB. Out-of-gamut steps are brought back
          with the{" "}
          <a className={linkClass} href="https://www.w3.org/TR/css-color-4/#css-gamut-mapping">
            CSS Color 4 algorithm
          </a>
          , which lowers chroma while holding lightness and hue, and are marked with a corner notch.
        </Item>
        <Item title="WCAG 2.2 contrast ratio">
          The pass/fail verdicts use the{" "}
          <a className={linkClass} href="https://www.w3.org/TR/WCAG22/#dfn-contrast-ratio">
            WCAG 2.2 contrast ratio
          </a>{" "}
          of{" "}
          <a className={linkClass} href="https://www.w3.org/TR/WCAG22/#dfn-relative-luminance">
            relative luminance
          </a>
          : 4.5:1 for AA body text, 3:1 for large text, 7:1 for AAA (
          <a className={linkClass} href="https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html">
            SC 1.4.3
          </a>
          ,{" "}
          <a className={linkClass} href="https://www.w3.org/WAI/WCAG22/Understanding/contrast-enhanced.html">
            SC 1.4.6
          </a>
          ). Ratios are truncated, never rounded up.
        </Item>
        <Item title="APCA, as a second opinion">
          <a className={linkClass} href="https://github.com/Myndex/apca-w3">
            APCA
          </a>{" "}
          (0.0.98G-4g) is the contrast method being developed for WCAG 3. It accounts for polarity and is often a
          better predictor for dark themes, but it is still a draft, so it is shown as Lc next to the WCAG verdict,
          not instead of it.
        </Item>
        <Item title="Colour-vision simulation">
          Protanopia, deuteranopia and tritanopia use the{" "}
          <a className={linkClass} href="https://www.inf.ufrgs.br/~oliveira/pubs_files/CVD_Simulation/CVD_Simulation.html">
            Machado, Oliveira &amp; Fernandes (2009)
          </a>{" "}
          matrices at full severity, applied in linear RGB. Achromatopsia shows each colour&apos;s luminance as grey.
        </Item>
        <Item title="Fix it">
          For a failing pair, the lab searches OKLCH lightness in both directions for the smallest change to either
          colour that reaches 4.5:1, checks the rounded 8-bit result, and also points to the nearest step in your
          scale that already passes.
        </Item>
      </div>
    </section>
  );
}
