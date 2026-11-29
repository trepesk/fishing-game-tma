-- Задания: прогресс по заданиям-счётчикам (улов, продажа, прикормка...) и отметка о полученной награде.
-- Прогресс не обрезается целью: сервер сам берёт меньшее из прогресса и цели.
CREATE TABLE IF NOT EXISTS quest_progress (
  player_id  BIGINT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  quest_id   TEXT NOT NULL,
  progress   DOUBLE PRECISION NOT NULL DEFAULT 0,
  claimed_at TIMESTAMPTZ,
  PRIMARY KEY (player_id, quest_id)
);
