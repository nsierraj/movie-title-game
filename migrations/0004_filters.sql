-- Filters: specs/005-filters/data-model.md. Null means unfiltered, as every earlier round was.
ALTER TABLE round ADD COLUMN filter_json TEXT;
