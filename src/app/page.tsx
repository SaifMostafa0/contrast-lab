import type { Metadata } from "next";
import { Suspense } from "react";
import { ContrastLab } from "@/components/ContrastLab";
import { Method } from "@/components/Method";
import { decodeState, encodeState, type SearchParamsRecord } from "@/lib/palette";
import { REPO_URL, SITE_NAME } from "@/lib/site";

export async function generateMetadata({ searchParams }: PageProps<"/">): Promise<Metadata> {
  const params = await searchParams;
  if (!params.c) return {};

  // A shared link: name the palette in the title and point the social card at /og for it.
  const state = decodeState(params as SearchParamsRecord);
  const names = state.colors.map((c) => c.name).join(", ");
  const title = `${names} palette`;
  const description = `Tonal scales and WCAG/APCA contrast for ${state.colors
    .map((c) => `${c.name} ${c.hex}`)
    .join(", ")}.`;
  const image = { url: `/og?${encodeState({ ...state, pair: null })}`, width: 1200, height: 630, alt: `${title} in ${SITE_NAME}` };
  return {
    // The layout's title template only applies to child segments, so add the suffix here.
    title: `${title} · ${SITE_NAME}`,
    description,
    openGraph: { title: `${title} · ${SITE_NAME}`, description, images: [image] },
    twitter: { card: "summary_large_image", title: `${title} · ${SITE_NAME}`, description, images: [image.url] },
  };
}

/** Reads the query inside a Suspense boundary so the page shell stays prerenderable. */
async function LabFromParams({ searchParams }: { searchParams: Promise<SearchParamsRecord> }) {
  const state = decodeState(await searchParams);
  return <ContrastLab initialState={state} />;
}

function LabFallback() {
  return (
    <div className="grid min-h-96 place-items-center rounded-xl border border-line bg-surface text-sm text-muted">
      Loading palette…
    </div>
  );
}

export default function Home({ searchParams }: PageProps<"/">) {
  return (
    <>
      <a
        href="#lab"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-accent focus:px-3 focus:py-2 focus:text-accent-ink"
      >
        Skip to the tool
      </a>
      <header className="mx-auto flex max-w-[96rem] flex-wrap items-end justify-between gap-4 px-4 pb-6 pt-8 sm:px-6 lg:px-8">
        <div>
          <p className="flex items-center gap-2 font-mono text-xs uppercase tracking-[0.18em] text-muted">
            <svg aria-hidden="true" viewBox="0 0 24 12" className="h-3 w-6">
              <rect width="7" height="12" rx="1.5" fill="currentColor" opacity="0.35" />
              <rect x="8.5" width="7" height="12" rx="1.5" fill="currentColor" opacity="0.65" />
              <rect x="17" width="7" height="12" rx="1.5" fill="currentColor" />
            </svg>
            Palette workbench
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Contrast Lab</h1>
          <p className="mt-2 max-w-2xl text-base text-muted">
            Turn brand colours into perceptually even OKLCH scales, then check every text and background pairing
            against WCAG 2.2, with APCA alongside.
          </p>
        </div>
        <nav aria-label="Project" className="flex gap-4 text-sm font-medium">
          <a href="#method" className="underline-offset-4 hover:underline">
            How it works
          </a>
          <a href={REPO_URL} className="underline-offset-4 hover:underline">
            Source on GitHub
          </a>
        </nav>
      </header>

      <main id="lab" tabIndex={-1} className="mx-auto max-w-[96rem] px-4 pb-16 sm:px-6 lg:px-8">
        <Suspense fallback={<LabFallback />}>
          <LabFromParams searchParams={searchParams as Promise<SearchParamsRecord>} />
        </Suspense>
        <Method />
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-[96rem] flex-wrap justify-between gap-2 px-4 py-6 text-sm text-muted sm:px-6 lg:px-8">
          <p>
            Built by{" "}
            <a href="https://github.com/SaifMostafa0" className="font-medium text-ink underline underline-offset-4">
              Saif Allah Mostafa
            </a>
            . MIT licensed.
          </p>
          <p>No accounts, no storage: the whole palette lives in the URL.</p>
        </div>
      </footer>
    </>
  );
}
