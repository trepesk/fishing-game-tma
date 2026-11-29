-- Самая крупная зачётная рыба участника: в турнире «самая крупная рыба» таблица показывает её вид
ALTER TABLE tournament_entries ADD COLUMN best_fish_id TEXT;
ALTER TABLE tournament_entries ADD COLUMN best_weight_kg NUMERIC(12,3) NOT NULL DEFAULT 0;
