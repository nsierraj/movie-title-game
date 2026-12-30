# Design: a playful redesign with a menu that never disappears

**Date**: 2026-12-30 | **Status**: approved by the owner on 2026-12-30
**Mockups**: https://claude.ai/artifact/HJoqdwA8Bc1ytgZz723apJ (private to the owner)

## Why

The game works, but it looks plain and is hard to move around: the start screen ends in four text links, every other screen
has only "Back", and progress is a wall of text. The owner wants Duolingo's look, feedback and a character, and a menu that is
always there. The assumed purpose, not corrected by the owner: the family wants to come back, and the project shows well in a
portfolio.

**Goals**: reach any section in one tap; answers that feel alive; still clearly a Mexican cinema game.

**Not goals**: new modes, new scoring, streak and level on every screen, notifications.

**It fails if** it looks like a copy of Duolingo, if a round is lost by tapping the menu, or if playing gets slower.

## Decided by the owner (2026-12-30)

- Bring over the look, the feedback and a character. Keep the cinema identity: Mexican pink and the marquee.
- Menu with 4 sections: **Jugar, Tabla, Progreso, Más** (Play, Leaderboard, Progress, More).
- The menu stays visible during a round. Leaving saves the round, and Jugar offers to continue it.
- One saved Classic or Survival round at a time. Starting another asks whether to continue the saved one or drop it. The daily
  is saved separately.
- Home **A, Marquee**: the daily challenge on the marquee; Classic and Survival are two buttons that start right away.
- Answers **2, The presenter**: the character asks the question and reacts at the top; the marquee card shows the titles.
- The character is the classic tub, named **Palomitas**.
- Celebrations only at special moments: level up, new badge, perfect round, new personal best, streak milestones.
- Released in 3 steps, each approved by the owner.

## Approaches

| | Trade-off |
|---|---|
| **Restyle the current screens in place, in steps (chosen)** | Each step is small and tested. For a while the new menu sits beside the old look |
| Rewrite the page on a new framework | A clean start, but it repeats finished work and risks breaking rounds, invites and recovery |
| Ready-made component library | Faster buttons and cards, but heavier, and it would look like everyone else's |

The owner left the how to the builder and was told of this choice.

## Step 1: the menu and saved rounds

- **Menu**: at the bottom on phones, at the side from 800 px wide. Each section has an icon and a word, at least 44 px tall, and
  the current one is marked by more than color. Groups, nicknames and invites belong to Tabla.
- **Jugar** opens the home. In a round it leaves the round and goes home.
- **Más** holds sound, the recovery code and About. The question and results screens keep their small sound button, because
  that is where people need it.
- **Language** stays on the home as a small ES / EN switch, since it also sets the direction of the questions. An invite keeps
  its own.
- **Continue**: the home shows the saved round (mode, movie number, points) with a button. After a reload the game still opens
  where the player was, as today.
- **Starting another round** with one saved asks: continue it, drop it and start the new one, or cancel. A dropped round gives
  no XP, as today.
- **Back**: "Back" buttons stay only inside a section, such as from a group to the leaderboard. The phone's own Back button goes
  to the previous section.
- **Server**: rounds are already saved. It only needs to say which Classic or Survival round is waiting, even with a daily
  open too, and to return that one. No database change.

## Step 2: the look

- Buttons and answers with a solid lower edge that press down; rounded cards; pink, marigold and teal on the light background.
- The home as in mockup A, with the filters below the two modes.
- Badges as a grid of pictures, gray until earned. Tapping one shows its name, how to earn it and the progress so far.
- A progress bar instead of "Movie 3 of 10" alone; the number stays beside it. Survival shows hearts.
- Leaderboards, groups, results and forms in the same style.

## Step 3: Palomitas and the feedback

- The character sits beside the movie title. It hops on a right answer; on a miss it looks sad and spills popcorn.
- After an answer the page scrolls so the result and the next button are in view, on a 320 px phone too.
- Points count up. Special moments get flying popcorn, once each. Streak milestones: 3, 7, 14, 30, 50 and 100 days. A first
  round isn't a "new personal best".
- Palomitas also appears on the marquee, on empty boards and in About.
- Nothing waits for an animation: the next button works right away.

## Constraints

- Scores, questions, saved progress, invites and shared links keep working. The answer is still never sent before the lock.
- Phones set to reduce motion get no animation. Everything works by keyboard and screen reader, in both languages.
- Nothing is told by color alone. Drawings are original, made in code. No Duolingo artwork or character.
- System fonts. The page's script stays under its 50 KB limit (30.8 KB today). No new paid service.
- The owner approves all new text in both languages, the 18 badge pictures and the final character.
- Pausing doesn't stop the clock that breaks ties, so nobody gains by leaving to look up a title.

## Left to the builder

Icon drawings, exact sizes and colors within the palette, animation timing, and how the code is split.

## After approval

The PRD gets the redesign as in scope. Each step then has its own plan and tasks in `specs/`, starting with step 1.
