# Contract: Catalog file (`catalog/movies.yaml`)

The owner edits this file. The build validates it, and any violation stops the build with a
message that names the record `id` and the field.

## Shape

The file is a YAML list of records. Here is one complete record, converted from the starter
catalog:

```yaml
- id: home-alone-1990
  status: approved            # draft | approved | dropped
  year: 1990
  genre: comedy               # locale key, see "Genre keys" below
  rating: PG                  # G | PG | PG-13 | R | NR   (starter "Pre-1968" → NR)
  difficulty: easy            # easy | medium | hard
  titles:
    original: Home Alone
    mexico: Mi pobre angelito
    spain: Solo en casa       # null = Spain kept the original title
  alsoValid:                  # never usable as wrong choices (normalized match)
    es: []                    # Spanish texts, checked when starting in English
    en: [Alone at Home]       # English texts, checked when starting in Spanish
  startEn:                    # wrong choices shown when the player starts in English (Spanish text)
    similar: Mi pobre diablillo
    literal: Solo en casa
    spain: null               # null because the literal option already equals Spain's title
    invented: Navidad sin permiso
  startEs:                    # wrong choices shown when the player starts in Spanish (English text)
    similar: Problem Child
    literal: My Poor Little Angel
    spain: null
    invented: Left Behind for Christmas
  pinned: []                  # optional: [similar|literal|spain|invented]
  sources:
    - { label: SensaCine México, url: "https://www.sensacine.com.mx/album/album-1000026305/" }
    - { label: Espinof, url: "https://www.espinof.com/otros/hay-paises-donde-traducen-los-titulos-peor-que-en-espana-y-tenemos-las-pruebas" }
  notes: Literal is also Spain's title, so it counts once.
  tmdbId: null
```

## Field rules

| Field | Type | Required | Rule |
|---|---|---|---|
| `id` | string | yes | `^[a-z0-9]+(-[a-z0-9]+)*-\d{4}$`, unique |
| `status` | enum | yes | `draft`, `approved`, `dropped` |
| `year` | integer | yes | 1900 to the current year |
| `genre` | enum | yes | one of the genre keys |
| `rating` | enum | yes | `G`, `PG`, `PG-13`, `R`, `NR` |
| `difficulty` | enum | yes | `easy`, `medium`, `hard` |
| `titles.original`, `titles.mexico` | string | yes | non-empty and different from each other once normalized |
| `titles.spain` | string or null | yes | `null` means Spain kept the original title |
| `alsoValid.es`, `alsoValid.en` | string[] | yes (may be empty) | non-empty strings |
| `startEn`, `startEs` | object | yes | keys `similar`, `literal`, `spain`, `invented`, each a string or `null` |
| `pinned` | enum[] | no | each a source type, no repeats, at most 3 |
| `sources` | `{label, url}[]` | yes | `url` must be https; at least 2 when `status: approved` |
| `notes` | string | no | never shipped |
| `tmdbId` | integer or null | no | |

## Genre keys

`action`, `comedy`, `crime`, `drama`, `musical`, `romance`, `thriller` and `western` cover the
starter catalog. A new genre needs a key in both locale files (see
[locale-keys.md](./locale-keys.md)) before a record can use it.

## Import from the starter markdown (one time)

`scripts/import-starter-catalog.ts` reads `starter-catalog-20-movies.md` and writes
`catalog/movies.yaml`:

| Markdown | YAML |
|---|---|
| `### N. Title` + overview table row | `id`, `titles.original`, `titles.mexico`, `titles.spain` (Spain = original → `null`) |
| `1990 · Comedy · PG · Easy` | `year`, `genre`, `rating` (`Pre-1968` → `NR`), `difficulty` |
| Table rows (Similar movie, Literal, Spain's title, Invented) × 2 columns | `startEn.*` and `startEs.*` (`None` → `null`) |
| `Sources for Mexico:` links | `sources` |
| `- [x] Approved` / `- [ ] Approved` / "drop" on the `### N.` heading or the Approved line | `approved` / `draft` / `dropped` |
| Prose notes | `notes` |

`alsoValid` and `pinned` cannot be read from prose. The import fills them for the 20 starter movies
from the notes, as follows, and the owner checks the result once:

- *Rápidos y furiosos* goes into `alsoValid.es` for The Fast and the Furious.
- *Alone at Home* goes into `alsoValid.en` for Home Alone.
- *Algunos prefieren quemarse* and *Con faldas y a lo loco* go into `alsoValid.es` for Some Like
  It Hot, because SensaCine México lists the second.
- *El lado luminoso de la vida* goes into `alsoValid.es` for Silver Linings Playbook.
- `pinned: [literal, invented]` is set for Eternal Sunshine.

Safety rules for the import:

- "drop" is looked for only on the `### N.` heading line and the `- [ ] Approved` line, never in
  prose. Section 10 already says "drop the movie" in a note.
- The import fails if a movie is marked both `[x]` and "drop".
- The import fails if the overview table's Mexico title and the per-movie "Right answer" cell
  (with `**` removed) differ. An edit made in only one place would otherwise be lost silently.
- It prints a status table (id, status, difficulty, number of sources) so the owner can confirm
  what was inferred.
- It refuses to overwrite an existing `catalog/movies.yaml`. After the owner has checked the
file, the markdown moves to `docs/archive/`.
