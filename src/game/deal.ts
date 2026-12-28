// Dealing a Classic round (research R6, spec FR-001 to FR-003).
import { buildChoiceOptions, pickChoices } from './choices.ts'
import { shuffle, type Rng } from './random.ts'
import {
  DIFFICULTIES,
  type Difficulty,
  type GameConfig,
  type PlayableMovie,
  type Question,
  type StartLanguage,
} from './types.ts'

/** Movie ID → ISO time it was last shown on this device. */
export type LastShown = Readonly<Record<string, string>>

/** Unseen movies first in random order, then seen ones from least to most recently shown. */
export function orderPool(movies: PlayableMovie[], lastShown: LastShown, rng: Rng): PlayableMovie[] {
  const unseen = shuffle(
    movies.filter((m) => !(m.id in lastShown)),
    rng,
  )
  // Shuffle before the stable sort so ties between equal times stay random.
  const seen = shuffle(
    movies.filter((m) => m.id in lastShown),
    rng,
  ).sort((a, b) => Date.parse(lastShown[a.id]) - Date.parse(lastShown[b.id]))
  return [...unseen, ...seen]
}

export function buildQuestion(
  movie: PlayableMovie,
  start: StartLanguage,
  config: Pick<GameConfig, 'choices' | 'lengthWarning'>,
  rng: Rng,
): Question {
  const { options } = buildChoiceOptions(movie, start, config)
  return {
    movieId: movie.id,
    startLanguage: start,
    prompt: {
      title: start === 'en' ? movie.titles.original : movie.titles.mexico,
      lang: start === 'en' ? 'en-US' : 'es-MX',
      year: movie.year,
      genre: movie.genre,
    },
    choices: pickChoices(movie, start, options, config, rng),
    movie,
  }
}

export function dealRound(
  movies: readonly PlayableMovie[],
  config: GameConfig,
  lastShown: LastShown,
  start: StartLanguage,
  rng: Rng,
): Question[] {
  const pools = new Map<Difficulty, PlayableMovie[]>(
    DIFFICULTIES.map((d) => [
      d,
      orderPool(
        movies.filter((m) => m.difficulty === d),
        lastShown,
        rng,
      ),
    ]),
  )

  const picked = new Map<Difficulty, PlayableMovie[]>(DIFFICULTIES.map((d) => [d, []]))
  // Each difficulty takes its own share first.
  for (const d of DIFFICULTIES) {
    const pool = pools.get(d)!
    picked.get(d)!.push(...pool.splice(0, config.classic.mix[d]))
  }
  // Then any shortfall borrows from the leftovers, in borrowOrder.
  for (const d of DIFFICULTIES) {
    let short = config.classic.mix[d] - picked.get(d)!.length
    for (const from of config.classic.borrowOrder[d]) {
      if (short <= 0) break
      const taken = pools.get(from)!.splice(0, short)
      picked.get(d)!.push(...taken)
      short -= taken.length
    }
  }

  const rank = (m: PlayableMovie) => DIFFICULTIES.indexOf(m.difficulty)
  const round = DIFFICULTIES.flatMap((d) => picked.get(d)!).sort((a, b) => rank(a) - rank(b))
  return round.map((movie) => buildQuestion(movie, start, config, rng))
}
