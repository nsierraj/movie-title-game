# Contract: API changes

- `POST /v1/session` adds `movieCounts: Record<decade, Partial<Record<rating, number>>>`.
- `POST /v1/rounds` accepts `filter?: { decades: string[], ratings: string[] }`. An empty list means any.
  `400 bad-request`: unknown option or wrong shape. `400 too-few-movies`: fewer than `filters.minMovies` match.
- `Results` adds `filtered: boolean`. When true, `personalBest` and `board` are null.
- `QuestionView` is unchanged.
