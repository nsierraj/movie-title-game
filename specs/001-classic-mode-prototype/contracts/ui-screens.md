# Contract: Screens and interaction

There are three screens and one card. Each screen lists what it shows, its controls, where focus
goes, and its language rules. The state changes are in
[data-model.md](../data-model.md#round-runtime-never-stored).

## Start

- **Shows**: game title, the language question, two language options (each labeled in its own
  language), Play, and About.
- **Focus on load**: the preselected language option, or the first option if none is
  preselected.
- **Behavior**: picking a language switches the interface right away and saves the choice
  (FR-004, FR-005). The page's `lang` attribute is `en-US` or `es-MX`. About opens an inline panel
  with `about.body`.

## Question

- **Shows**: progress ("Movie 3 of 10"), the prompt title (with its own `lang`), year, genre
  label, the question text, and four choice buttons. Each button's text carries its own `lang`
  (FR-018).
- **Focus on load**: the prompt heading, which is announced, then Tab moves to the first
  choice.
- **Behavior**: the first click, tap, Enter or Space on a choice locks the question. All four
  buttons become disabled (`aria-disabled`) and later input is ignored (FR-010). Each choice is
  then marked in place: ✓ on the correct one, ✗ on a wrong pick, and under every choice its labels
  ("Right answer", "Your pick", and all its source labels, for example "A literal translation,
  Spain's title"). The reveal card then appears below the choices.
- **Layout**: on a 360 × 640 portrait screen, all four choices fit without scrolling, and long
  titles wrap and are never cut off.

## Reveal card

- **Shows**: ✓ Right or ✗ Not quite. Then the original (`en-US`), Mexican (`es-MX`) and Spain (`es-ES`) titles, or "Spain kept the original title". The choices are not repeated here; their marks and
  labels are on the locked choice buttons above.
- **Focus**: moves to the result line, which is also an `aria-live="polite"` region.
- **Controls**: "Next movie", or "See results" after the 10th question. Also "Report this title"
  (FR-021). It calls the Web Share API with `reveal.reportText`. If sharing isn't available or is
  cancelled with an error, it copies the text to the clipboard and shows `reveal.reportCopied` in a
  polite live region. Reporting never locks or changes the round.
- **Meaning without color**: right and wrong use ✓ and ✗ and text as well as color (FR-019).

## Results

- **Shows**: "{n} of 10 right". No points, combo or best score.
- **Controls**: Play again (same language, new round dealt) and Change language (back to Start).
- **Focus on load**: the score heading.

## Network

The approved catalog is bundled into the page, so once the page has loaded nothing in a round needs
the network. A dropped connection mid-round has no effect, and there is no separate catalog request
that could fail. Principle VI's lost-connection rule applies from step 2, when the game first calls
a backend.
