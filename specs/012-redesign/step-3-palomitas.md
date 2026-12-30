# Palomitas and the feedback: implementation plan

**Goal:** Palomitas asks, reacts and celebrates. **Spec:** [design.md](design.md), "Step 3". The owner approved the 6 expressions
on 2026-12-30 (https://claude.ai/artifact/1buB5SMxz5ML2TyEJ5Z58f, private) and asked to see the built screens before release.

**Architecture:** Page only: no server or database change. The drawings are SVG text in code; motion is CSS, except the points.

## Constraints

As in [step 1](step-1-menu.md). Also: the drawings are decoration, hidden from screen readers, so everything they show is also said in
text; before the answer locks the character always looks the same; with reduced motion nothing moves, scrolls smoothly or counts.

## Decisions left to the builder

- The reaction shows at the top first; the page then glides to the result, unless the player has already scrolled or gone on.
- An ordinary result gets the greeting face, never the sad one.
- A perfect round and a streak milestone get a line of text each, so the celebration has a stated reason.
- Popcorn flies when results are first shown, not on Back or a reload, and with the start screen's note of a badge won while away.

## Tasks

- [x] **1. The character.** `palomitas-art.ts` (drawings), `Palomitas.tsx` (picture by mood; `Popcorn`, the shower).
- [x] **2. Special moments.** `moments.ts`, with unit tests: level up, new badge, perfect round, a best that beats an earlier one, a
  streak of 3, 7, 14, 30, 50 or 100 days. A first round's score shows as "Your best", not as a new one.
- [x] **3. The round.** Character beside the title; hop, or spilled popcorn; scroll to the result and the next button.
- [x] **4. Points.** `useCount.ts`: in the round's bar and on the results. The heading's name is the final number from the start.
- [x] **5. Other places.** Marquee, results, empty boards, About.
- [x] **6. Tests and check.** `tests/e2e/feedback.spec.ts`; all suites, build, size, screenshots with a wide font too.

## Owner tasks

- [x] Approve the new text, the screens and the release
