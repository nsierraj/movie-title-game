# Data Model

Migration `0005_recovery.sql` adds two tables and changes none.

- **recovery**: `device_id` (primary key, deleted with the device), `code` (unique, without dashes), `created_at`.
- **recovery_try**: `device_id` (primary key, deleted with the device), `day` (Eastern), `tries`: wrong codes entered that day.
