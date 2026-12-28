# Contract: Locale keys, step 2 additions

Extends [../../001-classic-mode-prototype/contracts/locale-keys.md](../../001-classic-mode-prototype/contracts/locale-keys.md).
Same rules: American English (`en-US`) and Mexican Spanish (`es-MX`, tú), every key in both files,
checked by the i18n unit test.

**Status**: every value below is a [Proposed] draft. The owner approves or edits each one before
release (spec Dependencies), as in step 1. `{x}` marks a placeholder.

## Changed

| Key | en | es |
|---|---|---|
| `about.body` | What the game stores: a random ID for this device, your answers, scores, level, badges and any titles you report, on the game's server. No name, email or login. Your progress belongs to this browser on this device; clearing the browser's data erases it. | Qué guarda el juego: un identificador al azar para este dispositivo, tus respuestas, puntos, nivel, insignias y los títulos que reportes, en el servidor del juego. Sin nombre, correo ni cuenta. Tu progreso es de este navegador en este dispositivo; si borras los datos del navegador, se pierde. |
| `reveal.report` | Report this title | Reportar este título |
| `results.change` | Change mode or language | Cambiar modo o idioma |

`results.change` replaces `results.changeLanguage`. `reveal.reportText`,
`reveal.reportCopied`, `language.en` and `language.es` are removed, because the report now goes to
the server.

## Start screen

| Key | en | es |
|---|---|---|
| `start.chooseMode` | How do you want to play? | ¿Cómo quieres jugar? |
| `mode.classic` | Classic | Clásico |
| `mode.classic.description` | 10 movies, easy to hard. | 10 películas, de fácil a difícil. |
| `mode.survival` | Survival | Supervivencia |
| `mode.survival.description` | Keep going until you miss 3. | Sigue hasta que falles 3. |
| `start.level` | Level {n}: {name} | Nivel {n}: {name} |
| `start.progress` | Your progress | Tu progreso |

## During a question

| Key | en | es |
|---|---|---|
| `hud.score` | Score: {n} | Puntos: {n} |
| `hud.combo` | Combo ×{x} | Combo ×{x} |
| `hud.lives` | Lives: {n} of {total} | Vidas: {n} de {total} |
| `hud.livesSymbols` | {hearts} | {hearts} |
| `question.progressSurvival` | Movie {n} | Película {n} |

## Reveal card

| Key | en | es |
|---|---|---|
| `reveal.points` | +{n} points | +{n} puntos |
| `reveal.noPoints` | No points this time | Esta vez no sumas puntos |
| `reveal.lifeLost` | You lost a life. {n} left. | Perdiste una vida. Vidas restantes: {n}. |
| `reveal.reportSent` | Thanks. We'll check this title. | Gracias. Vamos a revisar este título. |
| `reveal.reportAlready` | You already reported this title. | Ya reportaste este título. |

## Results

| Key | en | es |
|---|---|---|
| `results.points` | {n} points | {n} puntos |
| `results.right` | {n} right | {n} correctas |
| `results.xp` | +{n} XP | +{n} XP |
| `results.levelProgress` | {into} of {next} XP to level {level} | {into} de {next} XP para el nivel {level} |
| `results.levelUp` | New level: {name} | Nuevo nivel: {name} |
| `results.newBest` | New personal best! | ¡Nuevo récord personal! |
| `results.best` | Your best: {n} | Tu récord: {n} |
| `results.newBadge` | New badge: {name} | Nueva insignia: {name} |
| `results.completed` | You've seen every movie. Nice run! | Ya viste todas las películas. ¡Buena racha! |
| `results.progress` | See your progress | Ver tu progreso |

## Progress screen

| Key | en | es |
|---|---|---|
| `progress.title` | Your progress | Tu progreso |
| `progress.bestClassic` | Best in Classic: {n} | Récord en Clásico: {n} |
| `progress.bestSurvival` | Best in Survival: {n} | Récord en Supervivencia: {n} |
| `progress.noBest` | Not played yet | Todavía no juegas |
| `progress.badges` | Badges | Insignias |
| `progress.earned` | Earned | Ganada |
| `progress.notEarned` | Not yet | Todavía no |
| `progress.count` | {n} of {of} | {n} de {of} |
| `progress.back` | Back | Regresar |
| `progress.newSinceLastTime` | New since your last visit: {name} | Nueva desde tu última visita: {name} |
| `progress.dismiss` | Close | Cerrar |

`progress.noBest` fills `{n}` in the two best lines, for example "Best in Survival: Not played yet".

## Connection

| Key | en | es |
|---|---|---|
| `net.offline` | Connection lost. Trying again… | Se perdió la conexión. Intentando de nuevo… |
| `net.back` | Connected again. | Conexión recuperada. |
| `net.dailyLimit` | The game has reached today's limit. Try again tomorrow. | El juego llegó al límite de hoy. Vuelve a intentar mañana. |
| `net.tooMany` | That's a lot of rounds for today. Try again tomorrow. | Son muchas rondas por hoy. Vuelve a intentar mañana. |
| `net.error` | Something went wrong. Try again. | Algo salió mal. Inténtalo de nuevo. |
| `net.loading` | Loading… | Cargando… |

## Badges

Every badge in `config.badges` needs `badge.<id>.name` and `badge.<id>.condition` in both
languages. The Spanish names come from the PRD; the English names are the drafts in
[../research.md](../research.md#r18-proposed-names-awaiting-owner-approval).

| ID | name en / es | condition en | condition es |
|---|---|---|---|
| opening-night | Opening Night / Función de estreno | Finish your first round | Termina tu primera ronda |
| full-marquee | Full Marquee / Cartelera llena | Get all 10 right in a Classic round | Atina las 10 en una ronda de Clásico |
| double-feature | Double Feature / Doble función | Finish a round starting in each language | Termina una ronda empezando en cada idioma |
| hard-to-beat | Hard to Beat / Duro de vencer | Get 25 right in one Survival run | Atina 25 en una partida de Supervivencia |
| not-a-scratch | Not a Scratch / Sin rasguños | Get the first 15 right in Survival without losing a life | Atina las primeras 15 en Supervivencia sin perder una vida |
| not-from-madrid | Not From Madrid / No soy de Madrid | Pass on Spain's title 25 times | No caigas en el título de España 25 veces |
| lost-in-translation | Lost in Translation / Traductor traicionero | Fall for a literal translation 10 times | Cae en una traducción literal 10 veces |
| movie-buff | Movie Buff / Cinéfilo | Get 100 different movies right | Atina 100 películas distintas |
| large-popcorn | Large Popcorn / Palomitas grandes | Finish 5 Classic rounds in one day | Termina 5 rondas de Clásico en un día |
| the-sequel | The Sequel / La secuela | Beat your personal best | Supera tu récord personal |
| the-return | The Comeback / El regreso | Come back and play after 14 days away | Regresa a jugar después de 14 días |
| happy-ending | Happy Ending / Final feliz | Get 10 in a row on your last Survival life | Atina 10 seguidas con tu última vida en Supervivencia |
| marathon | Movie Marathon / Maratón | Finish 50 rounds | Termina 50 rondas |
| lost-both-ways | Lost in Both Languages / Ni en inglés ni en español | Get none right in a Classic round | No atines ninguna en una ronda de Clásico |
| film-critic | Film Critic / Crítico de cine | Report a title that turns out to be wrong | Reporta un título que resulte estar mal |

Badge names are game content in the interface language and take that language's tag. Spanish
names stay Spanish only in the Spanish interface; the English interface shows the English name.
