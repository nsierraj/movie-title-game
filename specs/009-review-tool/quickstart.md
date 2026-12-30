# Quickstart: checking the review tool

1. `npm run typecheck && npm test && npm run test:worker && npm run test:e2e && npm run build && npm run size`
2. On the owner's Mac, in the project folder: `npm run review`. The page opens in the browser.
   - Find a movie by part of its title and check that its details and both questions look right.
   - Change a wrong choice, watch the question update, and leave without saving: the tool asks first.
   - Save a change to a movie's notes, and check with `git diff` that only that movie changed. `git checkout catalog/movies.yaml`
     undoes it.
   - Press Control+C in the terminal to stop the tool.
