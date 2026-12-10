-- Zpětná vazba z appky (components/feedback.tsx → app/api/feedback). Zároveň se posílá jako issue
-- do soukromého repa (FEEDBACK_GITHUB_REPO), sem se uloží odkaz na něj.
-- kind: bug | idea | impression (panel) nebo answer (otázka ve správnou chvíli).
CREATE TABLE feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL CHECK (kind IN ('bug', 'idea', 'impression', 'answer')),
  topic text,                -- u odpovědi: booking_trust | car_trust | search_empty
  booking_id uuid REFERENCES bookings (id) ON DELETE SET NULL, -- odpověď po odeslání žádosti
  car_id uuid REFERENCES cars (id) ON DELETE SET NULL,         -- odpověď po vložení auta
  rating smallint CHECK (rating IN (1, -1)), -- palec nahoru / dolů
  options jsonb NOT NULL DEFAULT '[]',       -- rychlé volby: insurance | deposit | driver_check
  message text,
  author text,               -- nepovinné „Kdo jste“ (demo účet je sdílený)
  ref text,                  -- ?od=jmeno z odkazu (cookie)
  user_id text,
  user_email text,
  role text,
  page_url text,
  app_version text,
  user_agent text,
  viewport text,
  last_error text,
  github_issue_url text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX feedback_created_at ON feedback (created_at DESC);
CREATE INDEX feedback_booking ON feedback (booking_id) WHERE booking_id IS NOT NULL;
CREATE INDEX feedback_car ON feedback (car_id) WHERE car_id IS NOT NULL;
