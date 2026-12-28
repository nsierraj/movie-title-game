# Contract: Device storage (`localStorage`)

This is all the game keeps, and it never leaves the device (FR-020).

| Key | Value | Written when | Example |
|---|---|---|---|
| `ntwic.v1.language` | `"en"` or `"es"` | the player picks or switches the starting language | `"es"` |
| `ntwic.v1.seen` | JSON object: movie ID → ISO 8601 time last shown | each question is shown | `{"home-alone-1990":"2027-01-03T19:22:05Z"}` |

## Rules

- On load, an unknown or malformed value is replaced with the default: Spanish (step 2; no language preselected in step 1),
  and an empty `seen` map. A bad value never stops the game.
- `seen` entries for IDs that are not in the current catalog are dropped on load.
- If `localStorage` throws on read or write (for example some private-browsing modes), the game
  keeps the values in memory for the session and carries on.
- A future format change uses a new prefix (`ntwic.v2.*`) with a one-time migration, instead of
  changing v1 in place.
