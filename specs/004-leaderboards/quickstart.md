# Quickstart: checking the leaderboards

1. `npm run typecheck && npm test && npm run test:worker && npm run test:e2e`
2. `npm run build && npm run size`
3. By hand: `npm run dev:api`, then `npm run dev`. Open two browser profiles at `/?now=2027-03-01T17:00:00Z`,
   finish the daily in both and join with two names. Reopen both at `/?now=2027-03-02T17:00:00Z`: only the winner
   gets the Blockbuster note.
4. After the deploy, the owner checks on real phones:
   - level, badges, bests and streak are unchanged, and nobody is on a board without joining;
   - join after a daily; a second person sees the name within 5 seconds;
   - the next day, the winner sees the badge.
