"use client";

import { useEffect, useRef, useState } from "react";
import { KIND_LABELS, TOPICS, TRUST_OPTIONS, type FeedbackTopic, type TrustOption } from "@/lib/feedback";
import { askedThisVisit, installErrorCapture, markAsked, rememberRef, sendFeedback } from "@/lib/feedback-client";

type PanelKind = "bug" | "idea" | "impression";
const AUTHOR_KEY = "hoppy:feedback-author";

const loadAuthor = () => {
  try {
    return localStorage.getItem(AUTHOR_KEY) ?? "";
  } catch {
    return "";
  }
};
const saveAuthor = (author: string) => {
  try {
    localStorage.setItem(AUTHOR_KEY, author);
  } catch {
    // nevadí
  }
};

/** Tlačítko „Zpětná vazba“ na každé stránce (i pro nepřihlášené) a panel s formulářem. */
export function FeedbackButton() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    installErrorCapture();
    rememberRef();
  }, []);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed right-4 bottom-4 z-40 rounded-full bg-teal-800 px-4 py-2 text-sm font-semibold text-white shadow-lg hover:bg-teal-900"
      >
        Zpětná vazba
      </button>
      {open && <FeedbackPanel onClose={() => setOpen(false)} />}
    </>
  );
}

function FeedbackPanel({ onClose }: { onClose: () => void }) {
  const [kind, setKind] = useState<PanelKind>("bug");
  const [message, setMessage] = useState("");
  const [author, setAuthor] = useState(loadAuthor);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const dictation = useDictation((text) => setMessage((m) => (m ? `${m.trimEnd()} ${text}` : text)));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!message.trim()) return;
    setBusy(true);
    setError("");
    try {
      await sendFeedback({ kind, message, author: author.trim() || null });
      saveAuthor(author.trim());
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Odeslání se nepovedlo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-stone-900/40 sm:items-center" onClick={onClose}>
      <form
        role="dialog"
        aria-label="Zpětná vazba"
        onSubmit={submit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md space-y-3 rounded-t-xl bg-white p-5 shadow-xl sm:rounded-xl"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Zpětná vazba</h2>
          <button type="button" aria-label="Zavřít" className="px-2 text-xl text-stone-500" onClick={onClose}>
            ×
          </button>
        </div>

        {sent ? (
          <>
            <p>Díky, zpětná vazba odešla.</p>
            <button type="button" className="btn-primary w-full" onClick={onClose}>
              Zavřít
            </button>
          </>
        ) : (
          <>
            <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Typ">
              {(["bug", "idea", "impression"] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  role="radio"
                  aria-checked={kind === k}
                  onClick={() => setKind(k)}
                  className={`rounded-md border px-3 py-2 text-sm font-medium ${
                    kind === k ? "border-teal-700 bg-teal-50 text-teal-900" : "border-stone-300"
                  }`}
                >
                  {KIND_LABELS[k]}
                </button>
              ))}
            </div>

            <div className="relative">
              <textarea
                className="input min-h-32 pr-12"
                placeholder={
                  kind === "bug" ? "Co nefunguje? Co jste dělali?" : kind === "idea" ? "Co vám chybí?" : "Jak na vás appka působí?"
                }
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                autoFocus
              />
              {dictation.supported && <MicButton dictation={dictation} />}
            </div>

            <label className="label">
              Kdo jste (nepovinné)
              <input
                className="input"
                placeholder="Jméno nebo e-mail"
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                maxLength={120}
              />
            </label>

            {error && <p className="text-sm text-red-600">{error}</p>}
            <button type="submit" className="btn-primary w-full" disabled={busy || !message.trim()}>
              {busy ? "Odesílám…" : "Odeslat"}
            </button>
            <p className="text-center text-xs text-stone-500">
              Přiložíme adresu stránky, verzi appky, účet, prohlížeč a poslední chybu. Nic z toho, co jste do appky vložili.
            </p>
          </>
        )}
      </form>
    </div>
  );
}

/**
 * Jedna otázka ve správnou chvíli: palec nahoru / dolů, u otázky na jistotu rychlé volby
 * (pojištění, kauce, ověření řidiče) a nepovinná věta. Nejvýš jednou za návštěvu, jde zavřít.
 */
export function FeedbackQuestion({ topic, subjectId }: { topic: FeedbackTopic; subjectId?: string }) {
  const [visible, setVisible] = useState(false);
  const [rating, setRating] = useState<1 | -1 | null>(null);
  const [options, setOptions] = useState<TrustOption[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const withOptions = topic !== "search_empty";

  useEffect(() => {
    if (askedThisVisit(topic)) return;
    markAsked(topic);
    setVisible(true); // eslint-disable-line react-hooks/set-state-in-effect -- sessionStorage je jen v prohlížeči
  }, [topic]);

  if (!visible) return null;

  async function send() {
    setBusy(true);
    setError("");
    try {
      await sendFeedback({ kind: "answer", topic, subjectId: subjectId ?? null, rating, options, message, author: loadAuthor() || null });
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Odeslání se nepovedlo.");
    } finally {
      setBusy(false);
    }
  }

  const pill = (active: boolean) =>
    `rounded-full border px-3 py-1 text-sm ${active ? "border-teal-700 bg-teal-50 text-teal-900" : "border-stone-300 bg-white"}`;

  return (
    <div className="card relative space-y-3 border-teal-200 bg-teal-50/40 text-left">
      <button type="button" aria-label="Zavřít" className="absolute top-2 right-3 text-xl text-stone-500" onClick={() => setVisible(false)}>
        ×
      </button>
      {sent ? (
        <p className="text-sm font-medium">Díky za odpověď, pomůže nám.</p>
      ) : (
        <>
          <p className="pr-6 font-medium">{TOPICS[topic].question}</p>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm text-stone-600">
              {withOptions ? "Cítíte se při tom jistě?" : "Hledalo se vám dobře?"}
            </span>
            <button type="button" aria-label="Palec nahoru" aria-pressed={rating === 1} className={pill(rating === 1)} onClick={() => setRating(1)}>
              👍
            </button>
            <button type="button" aria-label="Palec dolů" aria-pressed={rating === -1} className={pill(rating === -1)} onClick={() => setRating(-1)}>
              👎
            </button>
          </div>
          {withOptions && (
            <div className="flex flex-wrap gap-2">
              {(Object.keys(TRUST_OPTIONS) as TrustOption[]).map((o) => (
                <button
                  key={o}
                  type="button"
                  aria-pressed={options.includes(o)}
                  className={pill(options.includes(o))}
                  onClick={() => setOptions((cur) => (cur.includes(o) ? cur.filter((x) => x !== o) : [...cur, o]))}
                >
                  {TRUST_OPTIONS[o]}
                </button>
              ))}
            </div>
          )}
          <div className="flex gap-2">
            <input
              className="input text-sm"
              placeholder={withOptions ? "Chcete něco dodat? (nepovinné)" : "např. dodávka, příští víkend, Praha 5"}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              maxLength={500}
            />
            <button
              type="button"
              className="btn-primary shrink-0"
              disabled={busy || (!rating && options.length === 0 && !message.trim())}
              onClick={send}
            >
              Odeslat
            </button>
          </div>
          {error && <p className="text-sm text-red-600">{error}</p>}
        </>
      )}
    </div>
  );
}

// --- Diktování (Web Speech API, cs-CZ) ---

type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
};
type RecognitionCtor = new () => Recognition;

function recognitionCtor(): RecognitionCtor | undefined {
  if (typeof window === "undefined") return undefined;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
}

function useDictation(onText: (text: string) => void) {
  // Panel se vykresluje jen v prohlížeči (po kliknutí), window je k dispozici.
  const supported = Boolean(recognitionCtor());
  const [listening, setListening] = useState(false);
  const recRef = useRef<Recognition | null>(null);
  const cbRef = useRef(onText);
  useEffect(() => {
    cbRef.current = onText;
  });
  useEffect(() => () => recRef.current?.abort(), []);

  function toggle() {
    if (listening) return recRef.current?.stop();
    const Ctor = recognitionCtor();
    if (!Ctor) return;
    const rec = new Ctor();
    rec.lang = "cs-CZ";
    rec.continuous = true;
    rec.interimResults = false;
    rec.onstart = () => setListening(true);
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    rec.onresult = (ev) => {
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        if (ev.results[i].isFinal) cbRef.current(ev.results[i][0].transcript.trim());
      }
    };
    recRef.current = rec;
    rec.start();
  }

  return { supported, listening, toggle };
}

function MicButton({ dictation }: { dictation: ReturnType<typeof useDictation> }) {
  return (
    <button
      type="button"
      aria-label={dictation.listening ? "Zastavit diktování" : "Diktovat"}
      aria-pressed={dictation.listening}
      onClick={dictation.toggle}
      className={`absolute right-2 bottom-3 rounded-full p-2 ${dictation.listening ? "animate-pulse bg-red-600 text-white" : "text-stone-500 hover:text-stone-900"}`}
    >
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
        <rect x="9" y="3" width="6" height="11" rx="3" />
        <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
      </svg>
    </button>
  );
}
