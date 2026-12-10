"use client";

import { useEffect, useState, type ReactNode } from "react";

export function CopyButton({
  text,
  label,
  className = "",
  children,
}: {
  /** The text, or a function that produces it at click time (e.g. to read window.location). */
  text: string | (() => string);
  /** Accessible description of what is copied, e.g. "CSS variables". */
  label: string;
  className?: string;
  /** Visible idle label; defaults to "Copy". */
  children?: ReactNode;
}) {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");

  useEffect(() => {
    if (status === "idle") return;
    const id = window.setTimeout(() => setStatus("idle"), 2000);
    return () => window.clearTimeout(id);
  }, [status]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(typeof text === "function" ? text() : text);
      setStatus("copied");
    } catch {
      setStatus("failed");
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={copy}
        className={`inline-flex h-9 items-center gap-1.5 rounded-md border border-line-strong bg-surface px-3 text-sm font-medium hover:bg-sunken ${className}`}
      >
        <svg aria-hidden="true" viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.5">
          {status === "copied" ? (
            <path d="M3 8.5l3 3 7-7" strokeLinecap="round" strokeLinejoin="round" />
          ) : (
            <>
              <rect x="5" y="5" width="8.5" height="8.5" rx="1.5" />
              <path d="M10.5 5V3.5A1.5 1.5 0 0 0 9 2H3.5A1.5 1.5 0 0 0 2 3.5V9a1.5 1.5 0 0 0 1.5 1.5H5" />
            </>
          )}
        </svg>
        {status === "copied" ? "Copied" : status === "failed" ? "Copy failed" : (children ?? "Copy")}
        <span className="sr-only"> {label}</span>
      </button>
      <span role="status" className="sr-only">
        {status === "copied" ? `${label} copied to clipboard` : status === "failed" ? "Copy failed" : ""}
      </span>
    </>
  );
}
