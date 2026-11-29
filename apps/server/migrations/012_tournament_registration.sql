-- Регистрация: турнир ждёт минимум участников (rules.minPlayers).
-- Пока registration = true, starts_at/ends_at это окно регистрации. Набрались: старт сразу, ends_at = now() + rules.durationMin.
-- Не набрались к ends_at: турнир отменяется (cancelled_at), взносы возвращаются.
ALTER TABLE tournaments ADD COLUMN registration BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE tournaments ADD COLUMN cancelled_at TIMESTAMPTZ;

