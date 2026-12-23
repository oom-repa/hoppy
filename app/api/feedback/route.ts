import { and, eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { currentUser, isAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { DEMO_EMAIL } from "@/lib/demo-account";
import {
  APP_NAME,
  DEFAULT_FEEDBACK_REPO,
  REF_COOKIE,
  cleanRef,
  issueBody,
  issueTitle,
  parseFeedback,
  type FeedbackRecord,
} from "@/lib/feedback";
import { bookings, cars, feedback } from "@/lib/schema";
import { GITHUB_TIMEOUT_MS, takeFeedbackSlot } from "@/lib/feedback-limit";

/**
 * Zpětná vazba (i od nepřihlášených): uloží se do tabulky `feedback` a založí se issue
 * v soukromém repu FEEDBACK_GITHUB_REPO. Token FEEDBACK_GITHUB_TOKEN zůstává jen na serveru;
 * bez něj se zpětná vazba jen uloží do databáze.
 */
export async function POST(request: Request) {
  const input = parseFeedback(await request.json().catch(() => null));
  if (!input) return Response.json({ ok: false, error: "Napište prosím pár slov." }, { status: 400 });

  const user = await currentUser().catch(() => null);
  const limited = await takeFeedbackSlot(db(), request.headers, user?.id);
  if (limited) return Response.json({ ok: false, error: limited }, { status: 429 });
  const ref = cleanRef((await cookies()).get(REF_COOKIE)?.value);
  const record: FeedbackRecord = {
    ...input,
    ref,
    userEmail: user?.email ?? null,
    role: !user ? null : user.email === DEMO_EMAIL ? "demo účet" : isAdmin(user) ? "admin" : "uživatel",
    appVersion: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? process.env.APP_VERSION ?? "dev",
  };

  // Odpověď na otázku o jistotě se váže k žádosti (nájemce) nebo k autu (vlastník) přihlášeného.
  let bookingId: string | null = null;
  let carId: string | null = null;
  if (user && input.subjectId && input.topic === "booking_trust") {
    const [b] = await db()
      .select({ id: bookings.id })
      .from(bookings)
      .where(and(eq(bookings.id, input.subjectId), eq(bookings.renterId, user.id)));
    bookingId = b?.id ?? null;
  }
  if (user && input.subjectId && input.topic === "car_trust") {
    const [c] = await db()
      .select({ id: cars.id })
      .from(cars)
      .where(and(eq(cars.id, input.subjectId), eq(cars.ownerId, user.id)));
    carId = c?.id ?? null;
  }

  const [saved] = await db()
    .insert(feedback)
    .values({
      kind: record.kind,
      topic: record.topic,
      bookingId,
      carId,
      rating: record.rating,
      options: record.options,
      message: record.message,
      author: record.author,
      ref,
      userId: user?.id ?? null,
      userEmail: record.userEmail,
      role: record.role,
      pageUrl: record.pageUrl,
      appVersion: record.appVersion,
      userAgent: record.userAgent,
      viewport: record.viewport,
      lastError: record.lastError,
    })
    .returning({ id: feedback.id });

  const issueUrl = await createIssue(record);
  if (issueUrl) await db().update(feedback).set({ githubIssueUrl: issueUrl }).where(eq(feedback.id, saved.id));

  return Response.json({ ok: true });
}

async function createIssue(record: FeedbackRecord): Promise<string | null> {
  const token = process.env.FEEDBACK_GITHUB_TOKEN;
  if (!token) return null;
  const repo = process.env.FEEDBACK_GITHUB_REPO || DEFAULT_FEEDBACK_REPO;
  try {
    const res = await fetch(`https://api.github.com/repos/${repo}/issues`, {
      method: "POST",
      signal: AbortSignal.timeout(GITHUB_TIMEOUT_MS),
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": APP_NAME,
      },
      body: JSON.stringify({ title: issueTitle(record), body: issueBody(record), labels: [APP_NAME] }),
    });
    if (!res.ok) {
      console.error("Zpětná vazba: issue se nepodařilo založit", res.status, await res.text());
      return null;
    }
    return ((await res.json()) as { html_url?: string }).html_url ?? null;
  } catch (error) {
    console.error("Zpětná vazba: GitHub nedostupný", error);
    return null;
  }
}
