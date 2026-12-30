# The new look: implementation plan

**Goal:** The look of mockup A, on every screen. **Spec:** [design.md](design.md), "Step 2". The owner approved the 18 badge
pictures on 2026-12-30 (https://claude.ai/artifact/XR74RXn96otUbbMiuc3aYi, private) and asked to see the built screens before release.

**Architecture:** Page only: no server or database change. Most of it is `styles.css`. Three pieces change behavior: the start
screen's modes, the badges and the round's status bar.

## Constraints

As in [step 1](step-1-menu.md). Also: every text keeps a 4.5:1 contrast, nothing is told by color alone, and four choices still fit
above the menu on a 360×640 phone.

## Tasks

- [x] **1. Modes that start right away.** `StartScreen.tsx`, `App.tsx`: Classic and Survival are buttons; `asking` holds the mode asked
  for, and "Start another one" starts that one. Cancel gives the focus back to it. The remembered mode goes away (`storage/device.ts`).
- [x] **2. Badges as pictures.** `src/ui/badge-art.ts` (one drawing per badge in the config, checked by a unit test), `Badge.tsx`
  (the picture; gray with a lock until earned), `BadgeGrid.tsx` (a grid of buttons; a `<dialog>` with the name, how to earn it and the
  progress). The pictures also show on the results and in the start screen's note.
- [x] **3. The round's bar.** `StatusBar.tsx`: a bar beside the number in Classic and the daily; hearts, full and empty, in Survival.
- [x] **4. Styles.** Buttons and answers with a solid lower edge that press down; the daily on the marquee; rounded cards; the
  same for boards, groups, results and forms.
- [x] **5. Tests and check.** `tests/e2e/look.spec.ts`: badge detail by keyboard and tap, both languages, axe, 320 px; the bar's
  length; the hearts. Update the specs that chose a mode by radio button. All suites, build and size. Screenshots.

## Owner tasks

- [ ] Approve the screens and the release
