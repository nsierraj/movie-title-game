# Contract: config additions (version 4)

```yaml
nickname: { minLength: 2, maxLength: 15, changesPerDay: 5 }
badges:
  - { id: blockbuster, rule: boardFirst, n: 2 }   # n = fewest players on the board
```

Rules: `minLength` is at least 1 and at most `maxLength`; `boardFirst` needs `n`.
