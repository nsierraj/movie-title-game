# Contract: owner commands

| Command | Does |
|---|---|
| `nicknames` | Lists nicknames and blocked devices, and how many devices active in the last 7 days joined |
| `remove-nickname <nickname> [--block]` | Takes the nickname off the boards; `--block` also stops the device from joining again |
| `unblock-device <deviceId>` | Lets a blocked device join again |

Progress is never touched. `export` and `delete-device` cover the new tables.
