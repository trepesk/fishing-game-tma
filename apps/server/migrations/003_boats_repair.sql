-- Сломанное удилище остаётся у игрока и чинится за монеты
ALTER TABLE inventory ADD COLUMN broken BOOLEAN NOT NULL DEFAULT false;

-- Прокат лодки на день
CREATE TABLE boat_rentals (
  player_id BIGINT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  boat_id   TEXT NOT NULL,
  day       DATE NOT NULL,
  PRIMARY KEY (player_id, boat_id, day)
);
