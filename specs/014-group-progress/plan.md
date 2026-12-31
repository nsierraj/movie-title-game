# Plan: Progress in private groups

**Spec**: [spec.md](spec.md)

- **Data**: migration `0008_group_progress.sql` adds `player.progress`: 1 shared, 0 hidden, NULL not asked yet. Everyone
  starts NULL. Additive, so the release needs a backup first but no conversion.
- **Server**: `viewMember` in `server/routes/groups.ts` picks the allowed fields out of `me()`, so the numbers always match
  what the player sees. Members are named by `ref`, as in 010. A group's board rows carry it too; public rows never do.
- **Told**: the create and join forms send `told: true`, and only then does joining turn NULL into 1.
- **Browser**: `MemberScreen`, reached from the member list and a group's board; the notice on the start screen; a switch in
  More. The menu keeps the leaderboard section lit, as in the other group screens.
