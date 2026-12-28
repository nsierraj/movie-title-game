# Contract: Screens

Step 1 and 2 rules still apply (focus, `lang` tags, symbols with color, locale strings only).

## Start screen

Order: tagline, level line, language picker, **daily card**, mode picker, Play, "Your progress", About.
The card appears when the session returns; the rest of the screen doesn't wait for it.

| State | Card shows |
|---|---|
| Available | Title, one-line description, "one try" note, streak, primary button `daily.play` |
| In progress | Title, streak, button `daily.continue` |
| Completed | Score, right out of 5, marks, streak, when the next one arrives, Share button |
| Yesterday's still open | Also `daily.unfinished` with a `daily.finish` button. If today's hasn't been started, a line says starting it closes the old one |

- The streak line shows only when it is 1 or more. If today's daily isn't done, it says so.
- Finishing or continuing switches the interface to the attempt's language.
- At `nextAt`, or when the page becomes visible after it, the card refreshes.

## Question screen (daily only)

- Progress reads "Movie 2 of 5", as in Classic.
- A `daily.pause` text button returns to the start screen. Nothing is lost.

## Results screen (daily)

Order: score, right out of 5, marks, XP, level, streak, new badges, **Share**, when the next one arrives,
"Change mode or language", "See your progress". No "Play again" and no personal best.

## Marks

Shown as ✅ and ❌ inside one element with a spoken label, for example "Right, right, wrong, right, right".

## Share

1. `navigator.share({ text })` when the browser has it. If the player cancels, nothing changes.
2. Otherwise copy, and confirm in a `role="status"` region.
3. If copying fails, show the text in a read-only, selected text box.

## Progress screen

Adds the current streak, and the two streak badges with their progress (for example "3 of 7").

## Stale rounds

After `409 stale`, the game goes to whatever the session says is current, or to the start screen.
