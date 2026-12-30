# That's Not What It's Called Constitution

## Core Principles

### I. Title Accuracy Is Non-Negotiable

A wrong Mexican title destroys the game's credibility, so catalog data is governed more strictly
than code.

- Only records with approval status "approved" MUST reach players. Draft, imported or rejected
  records MUST NOT be served by any mode, filter or test fixture shown to players.
- Every Mexican title MUST cite at least two independent sources before approval. TMDB alone
  never counts as two sources, because its Spanish data mixes regions.
- If credible sources disagree on the Mexican title, or the movie was released in Mexico under
  more than one title, the movie MUST be dropped or held until resolved.
- Every invented title and every poster MUST be approved by the owner before it ships.
- A poster MUST NOT reveal the answer or contradict the prompt. If one would, use a textless
  poster or none.
- The reveal card MUST offer a one-tap "report a wrong title" that queues the movie for review.

Rationale: the PRD sets "0 confirmed wrong Mexican titles" as a goal. Review time, not code, is
the expected bottleneck. Data quality rules belong at the top for that reason.

### II. Fair Questions, Proven by Test

Each question MUST have exactly one defensible right answer among four choices.

- Wrong choices come from four types: similar real movie, literal translation, Spain's title,
  and invented. Each question uses three.
- A wrong choice MUST NOT be any valid Mexican or original title for the same movie, including
  alternate or regional titles known to be "arguably right".
- Duplicate texts across types count once. If Spain and Mexico share a title, the Spain type is
  skipped.
- Choices SHOULD be close in length and style. A record MAY pin which types to use when the
  right answer is unusually long or short.
- An automated test MUST run every approved catalog movie in both starting languages against
  these rules. A failing record blocks release.

Rationale: the game is only fun if the player loses to a good trap, not to a bad question.

### III. Bilingual Parity

English and Spanish are equal first-class languages, not a source and a translation.

- Every player-facing string, including errors, badges, levels, ratings, About page text and
  screen-reader labels, MUST exist in both languages before a feature counts as done.
- The interface, prompt and choices MUST all follow the chosen starting language. No mixed
  language screens except the titles being tested, and the language picker, where each language is
  named in its own language.
- Strings MUST NOT be hard-coded in components. They MUST live in locale resources keyed by ID.
- Spanish interface copy uses Mexican usage, matching the titles the game is about.

Rationale: the audience grew up between both countries. A half-translated screen breaks the
premise.

### IV. The Server Holds the Answers

Any mode that records a score, streak, XP, badge or leaderboard entry MUST be server-authoritative.

- The backend holds the catalog, deals questions, checks answers and calculates scores.
- The client MUST NOT receive which choice is correct until the player's answer is locked.
- Scores and leaderboard entries MUST be calculated on the server, never accepted from the client.
- Secrets, including the TMDB API key, MUST NOT appear in browser code or the public repository.
- Exception: the step 1 prototype (Classic mode, no backend, no saved scores) MAY run fully in
  the browser, because it records nothing anyone can cheat.

Rationale: the frontend is a public GitHub Pages site. Anything shipped to the browser is
readable, so a browser-scored leaderboard would be trivially forged.

### V. Tunable Without Code Changes

Game balance and content change often. Changing them MUST NOT require editing logic.

- Points, difficulty mix per mode, combo thresholds, XP rules, level costs, level names, badge
  criteria and mode rules MUST live in one versioned config file.
- By launch (build step 3), the owner MUST be able to approve, edit or reject a catalog record
  through a review tool, without touching code. Until then, editing `catalog/movies.yaml` and
  passing the release check is the approved route.
- Logic reads its values from config. Tests MUST derive expected values from that config, with
  fixed regression checks for the current published maximums (2,825 per Classic round and 950
  per daily challenge).

Rationale: the PRD treats every score and badge value as tunable, and difficulty ratings will be
corrected from real answer data.

### VI. Accessible, Fast and Free to Run

- The game MUST be fully playable by keyboard, MUST label controls for screen readers in the
  active language, and MUST NOT carry meaning by color alone. Shared results use symbols as well
  as colored squares.
- The first question MUST appear in under 3 seconds on a mid-range phone over 4G.
- Hosting MUST target $0 a month on free tiers. A dependency or service that adds recurring cost
  requires an amendment or an explicit owner decision recorded in the PRD.
- The game MUST still work with posters switched off by a single setting.
- Lost connections MUST be announced, keep the current question and retry.

Rationale: a family audience means mixed devices and abilities, and a non-commercial project
cannot carry running costs.

### VII. Prove Before Building

- Work follows the PRD build order: prove the content (20 movies, Classic, no backend), then the
  loop (backend, scoring, progression, Survival), then launch (daily, leaderboards, sharing, full
  catalog, filters). A later step MUST NOT start until the earlier step's exit test passes.
  The owner MAY start a later step early by recording the decision in the PRD.
- Items listed as out of scope or "later" in the PRD MUST NOT be built without first moving them
  into scope in the PRD.
- Prefer the simplest design that satisfies the current step. Added complexity, such as a new
  service, framework or abstraction, MUST be justified in the plan's complexity tracking.

Rationale: the riskiest question is whether family members ask for another round. Nothing else
matters until that is answered.

## Platform, Privacy and Licensing Constraints

- **Platform:** installable web app (desktop and phone, portrait on mobile), frontend on GitHub
  Pages, online only. Native apps and offline play are out of scope.
- **Backend:** a small hosted backend on a free tier. The provider MUST allow a full data export.
- **Privacy:** store only a nickname, a random device ID, scores, answers, and the names and members
  of private groups. The game MUST NOT require an email, real name or login. Nicknames and group
  names MUST pass a word filter in both languages, are tied to
  their device ID, and the owner MUST be able to delete any entry. The About page states this.
- **Leaderboard integrity:** filtered rounds MUST NOT count toward leaderboards or personal bests.
  The daily challenge allows one attempt per day per player, has no filters, and a reload resumes
  the same attempt.
- **Shared results:** a shared daily result MUST NOT contain any movie title.
- **Licensing:** the project is non-commercial, with no ads, payments or sponsorship. When the
  game uses TMDB data or images, the About page MUST show TMDB attribution and its required notice. Introducing any revenue requires a
  commercial agreement with TMDB first. TMDB data and images MUST be stored and cached only
  within what TMDB's API terms allow.

## Development Workflow and Quality Gates

- **Source of truth:** the PRD (`movie-title-game-prd.md`) defines product behavior. Specs cite
  its requirement IDs (F1 to F12) where they apply. If a spec needs to contradict the PRD, update
  the PRD first.
- **Catalog changes:** new or edited records go through the review flow in Principle I. Raw
  imports and drafts are kept separate from approved data.
- **Required tests before merge:**
  - choice-rule test across every approved movie in both languages (Principle II);
  - scoring, combo, XP and level tests driven by config, including the published maximums
    (Principle V);
  - for server-authoritative modes, a check that no response reveals the correct choice before
    the answer locks (Principle IV);
  - a locale completeness check that every string key exists in both languages (Principle III).
- **Secrets:** no key, token or credential is committed. A secret scan or equivalent check runs
  before pushing.
- **Done means:** the PRD's "Done when" criterion for the requirement is met and the gates above
  pass.

## Governance

- This constitution overrides other practices and templates for this project. Specs, plans and
  tasks MUST pass a Constitution Check against it, and any violation MUST be justified in the
  plan's complexity tracking or resolved before implementation.
- The project owner is the sole approver of amendments. An amendment states what changed and why,
  updates this file, and bumps the version.
- Versioning follows semantic versioning:
  - MAJOR: a principle is removed or redefined in a way that invalidates existing specs;
  - MINOR: a principle or section is added, or guidance is materially expanded;
  - PATCH: wording or clarification with no change in meaning.
- Compliance review: at the start of each build step and before launch, review open specs and
  plans against this document and record any drift.

**Version**: 1.3.0 | **Ratified**: 2026-12-27 | **Last Amended**: 2026-12-30
