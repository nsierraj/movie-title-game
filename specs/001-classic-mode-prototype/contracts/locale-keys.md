# Contract: Locale keys (`src/i18n/en.ts`, `src/i18n/es.ts`)

Both files export the same keys. The Spanish file is typed against the English one, so a missing
key fails the TypeScript build. A unit test also fails on extra keys or empty values
(constitution Principle III). English values are American English (`en-US`). Spanish values are Mexican Spanish (`es-MX`) and
address the player as tú. No other variant is used. Values marked † are drafts for the
owner to confirm.

| Key | English | Spanish |
|---|---|---|
| `app.title` | That's Not What It's Called | That's Not What It's Called |
| `start.chooseLanguage` | Which language do you want to start in? | ¿En qué idioma quieres empezar? |
| `start.english` | English | English |
| `start.spanish` | Español | Español |
| `start.play` | Play | Jugar |
| `start.about` | About this game | Acerca del juego |
| `about.body` | What the game stores: your language and which movies you've seen, on this device only. Nothing is sent anywhere. | Qué guarda el juego: tu idioma y qué películas ya viste, solo en este dispositivo. No se envía nada. |
| `question.progress` | Movie {n} of {total} | Película {n} de {total} |
| `question.prompt` | What was it called in Mexico? | ¿Cuál es su título original en inglés? |
| `question.choicesLabel` | Choose a title | Elige un título |
| `reveal.correct` | ✓ Right | ✓ Correcto |
| `reveal.wrong` | ✗ Not quite | ✗ No exactamente |
| `reveal.original` | Original title | Título original |
| `reveal.mexico` | In Mexico | En México |
| `reveal.spain` | In Spain | En España |
| `reveal.spainKeptOriginal` | Spain kept the original title | España dejó el título original |
| `reveal.yourPick` | Your pick | Tu respuesta |
| `reveal.next` | Next movie | Siguiente película |
| `reveal.seeResults` | See results | Ver resultados |
| `source.similar` | A similar real movie | Una película parecida |
| `source.literal` | A literal translation | Una traducción literal |
| `source.spain` | Spain's title | El título de España |
| `source.spainBack` | Spain's title, translated back | El título de España, traducido de vuelta |
| `source.invented` | Made up | Inventado |
| `results.score` | {n} of {total} right | {n} de {total} correctas |
| `results.playAgain` | Play again | Jugar otra vez |
| `results.changeLanguage` | Change language | Cambiar idioma |
| `genre.action` | Action | Acción |
| `genre.comedy` | Comedy | Comedia |
| `genre.crime` | Crime | Policiaca † |
| `genre.drama` | Drama | Drama |
| `genre.musical` | Musical | Musical |
| `genre.romance` | Romance | Romance |
| `genre.thriller` | Thriller | Suspenso † |
| `genre.western` | Western | Del oeste † |

Notes:

- `app.title` is the same in both languages, as PRD section 12 settles.
- `start.english` and `start.spanish` stay in their own language whatever the interface
  language is, so a player can always find their language.
- `question.prompt` differs by language on purpose. An English-start player is asked for the
  Mexican title, and a Spanish-start player for the English one.
- `source.spainBack` labels the Spain choice when starting in Spanish, since that choice is
  Spain's title translated back into English.
- `{n}` and `{total}` are filled by a small formatter; no plural rules are needed.
- Symbols ✓ and ✗ carry meaning alongside color (FR-019).
