# Data Model: Filters

- `round.filter_json` (TEXT, null): `{"years": [[from, to], ...], "ratings": ["G", ...]}`. An empty list means any. Null
  means unfiltered, which includes every round before this release and every daily.
- `PlayableMovie.rating`: the US rating, now in the Worker's catalog too.
- In the browser: `ntwic.v1.filters`, `{"decades": [...], "ratings": [...]}`. Options that no longer exist are dropped.
