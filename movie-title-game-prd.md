# PRD: That's Not What It's Called

A bilingual quiz about what American movies are called in Mexico.

| | |
|---|---|
| Owner | Amado Sierra |
| Status | v1.14, 2026-12-31 |
| Next step | Step 3 (section 13) is built: daily challenge, sharing, leaderboards, filters and 211 movies are live, and so are private groups and hints. The redesign (`specs/012-redesign/`) is live too. The family playtest ended early on 2026-12-31, unfinished, to reset the database for real players. Next: the cost check due 2027-01-11 |

**How to read this.** Items marked **[You]** are your answers. Items marked **[Proposed]** are defaults that stand unless you change them. **[TBD]** means nobody knows yet.

## 1. The idea

Home Alone opened in Mexico as *Mi pobre angelito*. Die Hard became *Duro de matar*. People who grew up between both countries argue about these titles at dinner. The game turns that argument into a score.

The player starts in English or Spanish, sees a movie and picks its title in the other language from four choices.

**Audience [You]:** friends and family. It is a personal and portfolio project, non-commercial, with no ads or payments.

## 2. Goals

All targets are [Proposed], measured 30 days after launch.

| Goal | Measure | Target |
|---|---|---|
| People come back | Players with 3+ daily challenges in a week | 10 |
| Rounds get finished | Classic rounds completed / started | 80% |
| Difficulty is right | Average correct answers in Classic | 6 to 7 of 10 |
| Titles are trustworthy | Confirmed wrong Mexican titles | 0 |

**Out of scope for v1:** posters, a kids mode, timed mode, themed weeks, offline play, accounts, native apps, TV series, other Latin American title variants and live multiplayer.

## 3. How a question works

1. The player picks a starting language. The whole interface follows it. A first visit opens in English on a device set to English and in Spanish on any other; after that, the language used last. [You, 2026-12-30]
2. The prompt shows the title, year and genre. [You] *Changed 2026-12-30:* no posters. [You]
3. Four choices appear in the other language, in random order. One is correct.
4. The answer locks on tap.
5. A reveal card shows the original title, the Mexican title and the Spanish (Spain) title, and labels where each wrong choice came from. This is the moment people will laugh at or screenshot.

| Start in | Player sees | Player picks |
|---|---|---|
| English | Die Hard | Duro de matar |
| Spanish | Duro de matar | Die Hard |

### Wrong answers [You]

Each question draws three of these four types.

| Type | English start (Die Hard) | Spanish start (Duro de matar) |
|---|---|---|
| Similar real movie | Arma mortal | Lethal Weapon |
| Literal translation | Morir difícil | Tough to Kill |
| Spain's title | Jungla de cristal | Crystal Jungle (translated back) |
| Invented | Nochebuena a balazos | Bullets for Christmas |

Rules:

- A wrong choice can never be another valid Mexican or English title for the same movie.
- If two types produce the same text, it counts once. Home Alone does this: *Solo en casa* is both the literal translation and Spain's title.
- If Spain and Mexico share a title, the Spain type is skipped.
- Every invented title gets your approval before it ships.
- Choices should be close in length and style, so the right one doesn't stand out.

## 4. Game modes [You]

Mode rules below are [Proposed].

| | Classic | Survival | Daily challenge |
|---|---|---|---|
| Length | 10 movies | Until 3 lives are gone | 5 movies, same for everyone |
| Difficulty | 4 easy, 4 medium, 2 hard | 5 easy, 10 medium, then hard | 2 easy, 2 medium, 1 hard |
| Replays | Unlimited | Unlimited | One attempt per day |
| Leaderboard | No, personal best only | Yes, resets weekly | Yes, resets daily |

The daily challenge resets at midnight US Eastern. A player picks one starting language for it and can't replay it in the other, because the first run gives away the answers.

After the daily, the player can share a text result: score, a row of colored squares and a link. It never includes a movie title.

### Filters: decade and classification [You]

Before a Classic or Survival round, the player can narrow the movies by decade and by classification. Both default to "All" and both allow more than one choice.

| Filter | Options |
|---|---|
| Decade | 1970s and earlier, 1980s, 1990s, 2000s, 2010s, 2020s. Older decades split out once they reach 10 movies [You, 2026-12-29] |
| Classification | G, PG, PG-13, R, Not rated, each with its number of movies [You, 2026-12-29] |

Rules [Proposed]:

- "Classification" means the US age rating, shown in both languages. [You] The US system started in 1968, so most older movies fall under "Not rated".
- The screen shows how many movies match as the player chooses. Start needs at least 10 matches. Below that, the game asks the player to add a decade or classification.
- If the filtered set can't supply the usual easy, medium and hard mix, the round fills with whatever difficulty is available.
- If the set is too small to avoid repeats across 5 rounds, the oldest-seen movies come back first.
- Filtered rounds earn XP, badges and combos. They don't count for the Survival leaderboard or personal bests, because a player could pick the decade they know by heart. [You]
- The daily challenge has no filters. Everyone gets the same 5 movies, and R-rated ones are allowed. [You]
- The game remembers the last filters on that device, and always shows the active ones and what they don't count for.

### Hints [You, 2026-12-30]

In Classic and Survival, each round has 2 hints. A hint removes two of the three wrong titles. A right answer then gives half the points and still counts for the combo. The daily challenge has no hints, so it stays the same test for everyone. Rounds with hints count for XP, personal bests and leaderboards at their lower score. Two badges need no hints: *Cartelera llena* in the round, and *Sin rasguños* in its first 15 movies.

## 5. Gamification [You]

You approved the scoring, combos and levels as drafted and asked for more badges. Values should live in one config file so you can tune them.

**Points.** Easy 100, medium 150, hard 200. Wrong answers score zero.

**Combo.** Consecutive correct answers raise the multiplier. A miss resets it.

| Correct in a row | Multiplier |
|---|---|
| 1 to 2 | x1 |
| 3 to 5 | x1.5 |
| 6 to 8 | x2 |
| 9 or more | x3 |

With questions ordered easy to hard, a perfect Classic round scores 2,825 and a perfect daily scores 950.

**Daily streak.** Counts days in a row with a completed daily. It rewards showing up, so the score doesn't matter.

**XP and levels.** XP is score divided by 10, rounded down, plus 50 for completing the daily. Moving up from level *n* costs 100 x *n* XP, so level 10 takes 4,500 XP. That is about 45 rounds at 1,000 points each. Levels carry movie-job names: Palomero / Popcorn Seller at level 1, Director at level 10.

**Badges.** Eighteen at launch. The last eight are new in v1.0 [Proposed]:

| Badge | Earned by |
|---|---|
| Función de estreno | Finishing the first round |
| Cartelera llena | Perfect Classic round, without hints |
| Doble función | Finishing a round in each starting language |
| Permanencia voluntaria | 7-day daily streak |
| Clásico de culto | 30-day daily streak |
| Duro de vencer | 25 correct in one Survival run |
| Sin rasguños | First 15 in Survival without losing a life or using hints |
| No soy de Madrid | Rejecting Spain's title 25 times |
| Traductor traicionero | Falling for 10 literal translations |
| Cinéfilo | 30 different movies answered correctly (was 100; lowered for the 40-movie catalog, can rise as it grows) |
| Palomitas grandes | 5 Classic rounds in one day |
| Taquillazo | First place when a leaderboard closes, with at least 2 players |
| La secuela | Beating your personal best |
| El regreso | Coming back after 14 days away |
| Final feliz | 10 correct in a row on your last Survival life |
| Maratón | 50 rounds finished |
| Ni en inglés ni en español | 0 correct in a Classic round |
| Crítico de cine | Reporting a title error that gets confirmed |

**Leaderboard.** Open to anyone with the link, nickname only, no login [You]. Ties go to the faster total answer time. Each board shows everyone who joined; the game offers it to a new player on a welcome screen before the first round, and again after a daily or Survival score if they skip; skipping is fine [You, 2026-12-31]. A nickname with no score yet isn't listed [You, 2026-12-31]. The daily board closes at midnight US Eastern, so a daily finished later doesn't count on it, and the Survival week ends Sunday at midnight [You].

## 6. Movie catalog

**Source [You]:** import from TMDB (The Movie Database), then you approve each title.

**Launch size [Proposed]:** 150 movies, split 60 easy, 60 medium and 30 hard. That is the exact minimum for 30 days of daily challenges without a repeat. The catalog reached this target on 2026-12-29 and has 211 movies (78, 91 and 42) since 2026-12-30. Filters add a second target: at least 10 movies in every decade and every classification, so each option works on its own. Every classification now has at least 10. Decades before 1980 are still grouped.

**What qualifies:** a US movie released in Mexico under a title that differs from the original. Movies that kept their English name are excluded, since there is nothing to guess.

**Content [You]:** anything goes, so horror and R-rated movies are in by default. Players can leave them out with the classification filter.

**Difficulty [Proposed]:** easy means a famous movie with a famous Mexican title. Hard means a title far from the original or a lesser-known movie. You set the first rating and real answer data corrects it later.

**Each record holds:** TMDB ID, year, genre, US rating, original title, Mexican title, Spain title, both literal translations, invented titles in both languages, difficulty and approval status.

**Review rule:** TMDB is edited by its community and its Spanish data can mix regions. Each Mexican title needs a second source before approval. Only approved records reach players.

## 7. Functional requirements

**Must have**

| ID | Requirement | Done when |
|---|---|---|
| F1 | Choose starting language | Interface, prompt and choices switch correctly; the choice is remembered |
| F2 | Play the three modes | Each follows section 4 from start to results |
| F3 | Build four valid choices | Automated test passes every catalog movie in both languages against the section 3 rules |
| F4 | Reveal card | Shows all known titles and the source of each wrong choice |
| F5 | Score, combo, XP, levels, badges | Matches section 5, including the 2,825 and 950 maximums |
| F6 | Leaderboards | A finished run appears within 5 seconds |
| F7 | One daily attempt | Reloading resumes the same attempt |
| F8 | Share daily result | Works from phone and desktop with no spoilers |
| F9 | Catalog review tool | You can approve, edit or reject a record without touching code |
| F10 | Report a wrong title | One tap on the reveal card logs the movie for review |
| F11 | Lost connection | The game says so, keeps the current question and retries |
| F12 | Decade and classification filters | Follow the section 4 rules; only matching movies are asked; the match count is always right |

F9 is a page on the owner's Mac (`npm run review`, `specs/009-review-tool/`), not a website. [You, 2026-12-30]

**Should have:** all built. The "titles I missed" list (`specs/006-missed-titles/`), the recovery code that brings progress to another device (`specs/007-recovery-code/`), and sound with a mute button, off until the player turns it on (`specs/008-sound/`).

**Added after launch:** private family groups (`specs/010-family-groups/`): anyone can create a group and invite people with a link or code, each group has its own daily and Survival leaderboards, and a player can stay off the public one. [You, 2026-12-30] Hints (`specs/011-hints/`), as section 4 describes. [You, 2026-12-30] A playful redesign (`specs/012-redesign/`) that keeps the cinema look, released in three steps: a menu on every screen, with unfinished rounds saved; the new look; and Palomitas, a popcorn character that reacts to the answers. [You, 2026-12-30] Dark mode (`specs/013-dark-language/`): follows the device, or the player picks Automatic, Light or Dark in More. [You, 2026-12-30] Progress in private groups (`specs/014-group-progress/`): people in a group with a player can see their level, badges, personal bests and streak, unless the player hides them. [You, 2026-12-30]

**Dropped [You, 2026-12-30]:** posters, a locked kids mode, timed mode, themed weeks and titles from other countries. The rating filter already covers playing with kids.

## 8. Platform and technical constraints

- Installable web app for desktop and phone, portrait on mobile, hosted on GitHub Pages. Online only. [You]
- Tech stack is open. [Proposed]
- GitHub Pages can't store scores, so the game needs a small hosted backend. Target cost is $0 a month on a free tier. Provider [TBD].
- The backend holds the catalog, deals questions, checks answers and calculates scores. If the browser did this, anyone could read the answers or post a fake score.
- The TMDB key stays out of the browser and the public repo.
- First question on screen in under 3 seconds on a mid-range phone over 4G. [Proposed]
- Keyboard playable, screen reader labels in the right language and no meaning carried by color alone. The shared squares use symbols too.

## 9. Privacy

The game stores a nickname, a random device ID, scores, answers, and the names and members of private groups. No email and no real name required. Nicknames and group names pass a basic word filter in both languages, and you can delete any entry. People in a private group with a player also see their level, earned badges, personal bests and streak, once the player has been told and unless they hide it; the titles they missed stay private. The app says all this on its About page.

Without a login, progress belongs to one browser. Clearing it wipes XP and badges unless the player saved a recovery code, which brings everything back on any device. Whoever has the code can play as that player.

## 10. Licensing

- TMDB is free for non-commercial use with attribution. The About page needs its logo and its required notice.
- Ads, payments or sponsorship would change that and require a commercial agreement.
- The game shows no posters or other studio images. [You, 2026-12-30]
- I could not open TMDB's full API terms. Read them before building, mainly for the limits on storing data and images. [TBD]

## 11. Risks

| Risk | Response |
|---|---|
| Wrong Mexican title kills trust | Two sources, your approval, report button |
| 150 movies take longer to review than to code | Do 20 first, time it, then decide the launch size |
| Filters leave too few movies to play | At least 10 per option at launch, live match count, multiple choices allowed |
| Players memorize the catalog | Add movies monthly; no repeats within 5 Classic rounds |
| A leaderboard with 8 players looks empty | Show rank and personal best together; no global counts |
| Kids in the family see R-rated titles | Classification filter. The daily challenge can still show an R-rated movie; you accepted this |
| Strangers post offensive nicknames | Word filter in both languages; you can delete any entry |
| Nickname impersonation | Tie each nickname to its device ID |

## 12. Decisions

**Settled**

| Decision | Answer |
|---|---|
| Name | That's Not What It's Called in English, ¿Así le pusieron? in Spanish [You, 2026-12-29]. The installed app keeps the English name, because it can't follow the player's language |
| Name clearance | Both names are final [You, 2026-12-29]. Checked on 2026-12-29 for both names: no match in the App Store (US and Mexico), Google Play, web searches, or the trademark databases of the USPTO and Mexico's IMPI. The .com and .app domains of both names, and asilepusieron.mx, looked unregistered. A keyword check, not legal advice |
| Content | Anything goes, with filters for decade and classification |
| Classification | US age rating in both languages |
| Daily challenge | R-rated movies allowed |
| Filtered rounds | Don't count for the leaderboard |
| Leaderboard | Anyone with the link |
| Scoring and levels | As drafted, with more badges |
| Backend provider | Cloudflare Workers with D1, free plan (decided 2026-12-27): no sleep when idle, full SQL export, no card needed |

**Still open**

| Decision | Needed by | Default |
|---|---|---|
| Icon label | Step 2 | [Proposed] "Not Its Name"; the full name is too long to fit under a phone icon |
| Tagline | Step 3 | [Proposed] "Hollywood movies, Mexican titles." / "Películas de Hollywood, títulos de México." |
| Launch catalog size | End of step 1 | 150 movies, confirmed after timing the first 20. Evidence from step 2: the owner reviewed 20 new movies in 71 minutes, at most 3.6 minutes each, not counting research and drafting |
| TMDB full API terms | Before importing anything | Read them yourself; I could not open the page |
| Launch date | End of step 1 | [TBD] |

## 13. Build order

1. **Prove the content.** 20 approved movies, Classic mode, no backend. Five family members play it. Go on only if they ask for another round.
2. **Prove the loop.** Backend, scoring, XP, badges and Survival, with the catalog grown to 40 movies. Go on only if at least 3 of 5 family players come back unprompted on 2 different days within 2 weeks. [You] *Changed 2026-12-28:* step 2 is live and its playtest runs to 2027-01-10, but the owner chose to start step 3 without waiting. The playtest result is now information, not a gate. [You]
3. **Launch.** Daily challenge, leaderboards, sharing, the full catalog and the filters, which need that catalog to be useful. Built in slices, each released when ready; the daily challenge and sharing came first, then leaderboards, then the filters, ahead of the full catalog. [You]

## Appendix: starter titles

Starting material for the review, not approved data.

| Original | Mexico | Spain |
|---|---|---|
| Home Alone | Mi pobre angelito | Solo en casa |
| Die Hard | Duro de matar | Jungla de cristal |
| The Fast and the Furious | Rápido y furioso | A todo gas |
| Eternal Sunshine of the Spotless Mind | Eterno resplandor de una mente sin recuerdos | ¡Olvídate de mí! |
| Brokeback Mountain | Secreto en la montaña | Brokeback Mountain |
| The Sound of Music | La novicia rebelde | Sonrisas y lágrimas |

Sources: [TMDB API FAQ](https://developer.themoviedb.org/docs/faq), [TMDB image languages](https://developer.themoviedb.org/docs/image-languages), [Xataka](https://www.xataka.com/magnet/es-espana-el-pais-que-peor-traduce-los-titulos-de-las-peliculas-hay-muchas-razones-para-pensar-que-si), [Espinof](https://www.espinof.com/otros/hay-paises-donde-traducen-los-titulos-peor-que-en-espana-y-tenemos-las-pruebas), [eCartelera](https://www.ecartelera.com/noticias/kong-la-isla-calavera-este-mono-es-un-peligro-google-38125/). *A todo gas* and *La novicia rebelde* are from general knowledge and still need a source.
