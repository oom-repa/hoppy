// Zpětná vazba: typy, validace a text issue. Čistý modul (bez Next/DB), testy v tests/feedback.test.ts.

export const APP_NAME = "hoppy";
export const DEFAULT_FEEDBACK_REPO = "oom-repa/zpetna-vazba";
/** Cookie s `?od=jmeno` z odkazu pro konkrétního člověka. */
export const REF_COOKIE = "hoppy_od";

export const KIND_LABELS = { bug: "Chyba", idea: "Nápad", impression: "Dojem", answer: "Odpověď na otázku" } as const;
export type FeedbackKind = keyof typeof KIND_LABELS;

/** Otázky, které appka klade ve správnou chvíli (jednou za návštěvu). */
export const TOPICS = {
  booking_trust: {
    label: "Po odeslání žádosti o půjčení",
    question: "Co by vám dodalo jistotu (pojištění, kauce, ověření řidiče)?",
  },
  car_trust: {
    label: "Po vložení auta",
    question: "Co by vám dodalo jistotu (pojištění, kauce, ověření řidiče)?",
  },
  search_empty: {
    label: "Hledání bez výsledku",
    question: "Jaké auto, kdy a kde hledáte?",
  },
} as const;
export type FeedbackTopic = keyof typeof TOPICS;

/** Rychlé volby u otázky na jistotu. */
export const TRUST_OPTIONS = { insurance: "Pojištění", deposit: "Kauce", driver_check: "Ověření řidiče" } as const;
export type TrustOption = keyof typeof TRUST_OPTIONS;

/** Co posílá prohlížeč. Účet, roli a verzi doplní server. */
export type FeedbackInput = {
  kind: FeedbackKind;
  topic: FeedbackTopic | null;
  /** id rezervace nebo auta, ke kterému se odpověď váže */
  subjectId: string | null;
  rating: 1 | -1 | null;
  options: TrustOption[];
  message: string | null;
  author: string | null;
  pageUrl: string | null;
  userAgent: string | null;
  viewport: string | null;
  lastError: string | null;
};

export type FeedbackRecord = FeedbackInput & {
  ref: string | null;
  userEmail: string | null;
  role: string | null;
  appVersion: string | null;
};

const has = <T extends object>(o: T, k: unknown): k is keyof T => typeof k === "string" && Object.hasOwn(o, k);
const str = (v: unknown, max: number) => {
  const s = typeof v === "string" ? v.trim().slice(0, max) : "";
  return s || null;
};
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Validace vstupu z prohlížeče; vrací null, když data nedávají smysl. */
export function parseFeedback(raw: unknown): FeedbackInput | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (!has(KIND_LABELS, r.kind)) return null;
  const topic = has(TOPICS, r.topic) ? r.topic : null;
  if (r.kind === "answer" && !topic) return null;
  const subjectId = typeof r.subjectId === "string" && UUID.test(r.subjectId) ? r.subjectId : null;
  const rating = r.rating === 1 || r.rating === -1 ? r.rating : null;
  const options = Array.isArray(r.options) ? [...new Set(r.options.filter((o): o is TrustOption => has(TRUST_OPTIONS, o)))] : [];
  const input: FeedbackInput = {
    kind: r.kind,
    topic,
    subjectId,
    rating,
    options,
    message: str(r.message, 5000),
    author: str(r.author, 120),
    pageUrl: str(r.pageUrl, 500),
    userAgent: str(r.userAgent, 500),
    viewport: str(r.viewport, 40),
    lastError: str(r.lastError, 1000),
  };
  // Prázdné hlášení nemá smysl: panel chce text, otázka aspoň palec, volbu nebo větu.
  if (input.kind !== "answer" && !input.message) return null;
  if (input.kind === "answer" && !input.message && !input.rating && input.options.length === 0) return null;
  return input;
}

/** Normalizace `?od=` (krátké jméno, jen bezpečné znaky). */
export function cleanRef(value: string | null | undefined): string | null {
  const v = (value ?? "").trim().slice(0, 60).replace(/[^\p{L}\p{N} ._-]/gu, "");
  return v || null;
}

export function issueTitle(f: FeedbackInput): string {
  const kind = KIND_LABELS[f.kind];
  if (f.kind === "answer" && f.topic) {
    const thumb = f.rating === 1 ? "👍 " : f.rating === -1 ? "👎 " : "";
    const what = f.message?.split("\n")[0].trim() || f.options.map((o) => TRUST_OPTIONS[o]).join(", ");
    return `[${kind}] ${thumb}${TOPICS[f.topic].label}${what ? `: ${what}` : ""}`.slice(0, 200);
  }
  const first = (f.message ?? "").split("\n")[0].trim();
  return `[${kind}] ${first.length > 80 ? first.slice(0, 77) + "…" : first || "(bez textu)"}`;
}

export function issueBody(f: FeedbackRecord): string {
  const lines: string[] = [];
  if (f.kind === "answer" && f.topic) {
    lines.push(`**Otázka:** ${TOPICS[f.topic].question}`);
    if (f.rating) lines.push(`**Palec:** ${f.rating === 1 ? "👍 nahoru" : "👎 dolů"}`);
    if (f.options.length) lines.push(`**Volby:** ${f.options.map((o) => TRUST_OPTIONS[o]).join(", ")}`);
  }
  if (f.message) lines.push("", f.message);
  lines.push("", "---", "| | |", "|---|---|");
  const row = (k: string, v: string | number | null | undefined) => {
    if (v !== null && v !== undefined && v !== "") lines.push(`| ${k} | ${String(v).replace(/\|/g, "\\|").replace(/\n/g, " ")} |`);
  };
  row("Typ", KIND_LABELS[f.kind]);
  row("Kdy", f.topic ? TOPICS[f.topic].label : null);
  row("Rezervace / auto", f.subjectId);
  row("Kdo jste", f.author);
  row("Odkaz od", f.ref);
  row("Účet", f.userEmail ?? "nepřihlášený");
  row("Role", f.role);
  row("Stránka", f.pageUrl);
  row("Verze", f.appVersion);
  row("Prohlížeč", f.userAgent);
  row("Okno", f.viewport);
  row("Poslední chyba", f.lastError);
  return lines.join("\n");
}
