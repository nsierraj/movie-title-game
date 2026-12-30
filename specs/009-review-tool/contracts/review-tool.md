# Contract: review tool

`npm run review [-- --catalog <file>] [--config <file>] [--base <file>] [--port <n>] [--no-open]`

The options are for tests. Port 4180 by default, or the next one free.

| Request | Reply |
|---|---|
| `GET /api/catalog` | `{ version, records, config, base }`, or `{ problem }` when the file can't be used. `base` is what `origin/main` has, or null |
| `POST /api/save` with `{ version, record }` | The same as above after saving. 409 `stale`: the file changed. 400 `invalid` with `issues` |

- Every request needs this server's own `Host`; `POST` also needs its own `Origin` and JSON. Anything else gets 403.
- `record` replaces the movie with the same `id`. An unknown `id` is refused, so nothing can be added.
- Saved as `approved` only without errors from the release check about that movie. Any status needs a valid format.
