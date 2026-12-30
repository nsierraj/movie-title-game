# Contract: API changes

`Player`, in `/v1/session` and returned by every call that changes it, is now
`{ nickname, canJoin, public, groups: [{ id, name }] }`.

- `POST /v1/nickname` `{ name, public? }`: `public: false` keeps a first nickname off the public board. Ignored on a change.
- `POST /v1/nickname/public` `{ public }`: turn the public board on or off.
- `POST /v1/nickname/leave`: with groups, turns the public board off; without, removes the nickname as before.
- `POST /v1/board` `{ kind, from, group? }`: a group's board, for its members.
- Results: `board` gains `groups: [{ id, name, rank }]`. `rank` is null for a player who isn't public.

`Group` is `{ id, name, code, manager, members: [{ ref, name, you, manager }] }`; `name` is null without a nickname. These
return `{ group, player }`, with `group` null once the player is out of it:

- `POST /v1/groups/create` `{ id, name, nickname?, public? }`
- `POST /v1/groups/join` `{ code, nickname?, public? }`
- `POST /v1/groups/view` `{ id }`
- `POST /v1/groups/leave` `{ id }`
- Manager only: `/v1/groups/rename` `{ id, name }`, `/v1/groups/remove` `{ id, ref }`, `/v1/groups/replace` `{ id, code }`,
  `/v1/groups/delete` `{ id }`

`POST /v1/groups/invite` `{ code }` returns `{ name, members, joined }`: what an invite shows before joining. `joined` is the
group's ID if the player is already in it, else null.

Errors: `404 invite-wrong`, `429 code-tries`, `409 group-full`, `409 too-many-groups`, `404 group-gone` (not a member),
`403 not-manager`, `400 group-name-invalid`, `400 group-name-not-allowed`, and those of `/v1/nickname`.

`GET /v1/health` reports config 8.
