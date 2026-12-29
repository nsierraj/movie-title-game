# Research: Decade and Rating Filters

- **R1. The round stores year ranges and ratings, not option names.** A config release can then split a decade group
  without changing a run in progress.
- **R2. Counts travel in the session response** as decade → rating → number. 20 numbers at most; the page adds them up.
  Alternative: counts built into the page, which could disagree with the Worker during a release.
- **R3. A choice that matches the whole catalog is no filter.** The Worker decides by comparing sizes, so choosing every
  option counts normally.
- **R4. An unknown option is refused, not ignored.** Ignoring it could widen the round to movies the player left out.
- **R5. Release check RC-13**: every approved movie is in exactly one decade group (always an error), and every group has
  `filters.minMovies` movies (a warning in fixture builds, like RC-02).
