# Contract: API changes

- `POST /v1/missed` `{ deviceId }` returns `{ movies: MissedMovie[] }`: every movie whose latest answer by this device
  was wrong, latest miss first. `MissedMovie` is `{ movieId, titles: { original, mexico, spain: string | null } }`.
- `Results` adds `missed: MissedMovie[]`: the movies missed in that round, in the order asked.
- `QuestionView` and the session's `me` are unchanged.
