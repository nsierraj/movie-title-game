# Contract: config additions (version 5)

```yaml
filters:
  minMovies: 10
  decades:                          # in display order; `from` or `to` may be left out
    - { id: before-1990, to: 1989 }
    - { id: 1990s, from: 1990, to: 1999 }
```

Rules (RC-12): `minMovies` is at least `classic.questionsPerRound`; ids are unique; each has the string
`filter.decade.<id>` in both languages. RC-13 checks the groups against the catalog.
