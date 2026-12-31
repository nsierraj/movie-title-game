# Contract: API changes

- `Player` gains `progress`: true shared with their groups, false hidden, null not asked yet.
- `POST /v1/groups/member` `{ id, ref }`: `{ name, shared, progress }`. `progress` is
  `{ level, best: { classic, survival }, streak, badges: [id] }`, or null unless `shared` is true. `404 group-gone` if the
  asker isn't in the group, `404 member-gone` if `ref` isn't.
- `POST /v1/progress/share` `{ show }`: the player's choice. Returns `Player`.
- `/v1/groups/create` and `/v1/groups/join` take `told: true` when the page said what a group sees; the first time, that
  turns sharing on. It never changes a choice already made.
- `/v1/board` with `group`: each row gains `ref`.
