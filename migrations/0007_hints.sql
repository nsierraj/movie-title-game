-- Hints: specs/011-hints/plan.md. Additive.
-- Positions in choices_json that a hint removed, as a JSON array; NULL without a hint.
ALTER TABLE round_question ADD COLUMN hint_json TEXT;
