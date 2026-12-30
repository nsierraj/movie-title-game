# Contract: screens

- **Sound button**: top right of the start, question and results screens, first in `main`. A 44-pixel toggle with
  `aria-pressed`. On shows a speaker with waves; off shows it crossed out.
- Turning it on plays the right-answer sound as a sample. Turning it off stops what is playing.
- **Silent mode hint**: on an iPhone, turning it on shows a line below the first line of the screen, announced by screen
  readers. It leaves with the screen, or when sound is turned off.

| Moment | Sound |
|---|---|
| Reply to an answer | `right` or `wrong` |
| Reply to "next" with results | `finish`, or `reward` with a new badge or level |
| Anything redrawn by a reload, or results opened again | none |
