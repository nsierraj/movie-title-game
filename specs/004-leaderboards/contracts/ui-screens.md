# Contract: screens

## Results (daily and Survival)

Below the score block and its main button:

- Not joined: heading, one line of explanation, the nickname form and "No, thanks". After "No, thanks", only the
  link to the leaderboard remains.
- Joined: "Your place today: 2" or "Your place this week: 2", and the link.
- A daily finished after midnight: says it didn't count for that board.
- Classic: nothing.

## Leaderboard

- Opened from the start and results screens; Back returns there.
- Two buttons switch boards; `aria-pressed` marks the current one.
- Shows the closing time, the previous winner, the player's place (with their Survival best), then the table:
  place, nickname, points, time. The player's row says "(you)" and is highlighted.
- Empty board: an invitation to play.
- Not joined: the form. Joined: change nickname, and leave after a second confirming press.

## Nickname form

Label, hint, input (`maxlength` from config), submit. Errors appear under the input in a `role="alert"` and what
was typed stays.
