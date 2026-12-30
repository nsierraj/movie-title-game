# Data Model

Migration `0006_groups.sql` adds three tables and one column.

- **player.public**: 1 if the player is on the public boards. Defaults to 1, so nobody changes.
- **player_group**: `id` (chosen by the creator's browser), `name`, `code` (unique, without dashes), `created_at`.
- **group_member**: `id` (grows with each join, so its order says who has been in longest), `group_id`, `device_id`,
  `joined_at`. One row per group and device. Deleted with its group or device.
- **invite_try**: `device_id`, `day` (Eastern), `tries`: wrong invites entered that day.

A group without members is deleted when the last one leaves.
