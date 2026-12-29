# Contract: API changes

- `POST /v1/recovery` `{ deviceId, replace?: string }` returns `{ code }`, making one if there is none. With `replace` equal to
  the current code, a new one takes its place; any other value changes nothing. `409 no-progress`: no finished round yet.
- `POST /v1/recovery/use` `{ deviceId, code, confirm?: true }` returns one of:
  - `{ deviceId }`: the player to go on as. The browser stores it and starts a session.
  - `{ replaces: { level, badges, nickname, hasCode } }`: this device has progress. Send again with `confirm`.
  - `404 code-wrong`, `409 code-same`, `429 code-tries`.
- A device "has progress" with a finished round or a nickname.
- `GET /v1/health` reports config 7.
