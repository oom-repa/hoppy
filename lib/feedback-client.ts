"use client";

import { REF_COOKIE, cleanRef, type FeedbackInput } from "./feedback";

// Prohlížečová část zpětné vazby: sběr kontextu (stránka, prohlížeč, okno, poslední chyba) a odeslání na server.
// Obsah, který uživatel do appky vložil (auta, zprávy, fotky), se nepřikládá.

let lastError: string | null = null;
let installed = false;

/** Zachytává poslední chybu z konzole; volá se jednou z tlačítka zpětné vazby. */
export function installErrorCapture() {
  if (installed || typeof window === "undefined") return;
  installed = true;
  const original = console.error;
  console.error = (...args: unknown[]) => {
    lastError = args.map((a) => (a instanceof Error ? a.message : String(a))).join(" ").slice(0, 1000);
    original(...args);
  };
  window.addEventListener("error", (e) => {
    lastError = String(e.message || e.error).slice(0, 1000);
  });
  window.addEventListener("unhandledrejection", (e) => {
    const r = e.reason;
    lastError = (r instanceof Error ? r.message : String(r)).slice(0, 1000);
  });
}

/** `?od=jmeno` z odkazu uloží do cookie, server ho přidá ke všemu, co člověk pošle. */
export function rememberRef() {
  const ref = cleanRef(new URLSearchParams(window.location.search).get("od"));
  if (ref) document.cookie = `${REF_COOKIE}=${encodeURIComponent(ref)}; path=/; max-age=31536000; samesite=lax`;
}

type Payload = Pick<FeedbackInput, "kind" | "message" | "author"> & Partial<Pick<FeedbackInput, "topic" | "subjectId" | "rating" | "options">>;

export async function sendFeedback(payload: Payload): Promise<void> {
  const res = await fetch("/api/feedback", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ...payload,
      pageUrl: window.location.pathname + window.location.search,
      userAgent: navigator.userAgent,
      viewport: `${window.innerWidth}×${window.innerHeight}`,
      lastError,
    }),
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new Error(data?.error ?? "Odeslání se nepovedlo.");
  }
}

/** Otázky ve správnou chvíli: nejvýš jednou za návštěvu (sessionStorage). */
export function askedThisVisit(key: string): boolean {
  try {
    return sessionStorage.getItem(`hoppy:asked:${key}`) === "1";
  } catch {
    return false;
  }
}

export function markAsked(key: string) {
  try {
    sessionStorage.setItem(`hoppy:asked:${key}`, "1");
  } catch {
    // soukromý režim apod.
  }
}
