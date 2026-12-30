# Quickstart: checking sound

1. `npm run typecheck && npm test && npm run test:worker && npm run test:e2e && npm run build && npm run size`
2. After the deploy, on a real phone:
   - The game is silent until the speaker button is tapped, and tapping it plays a sample.
   - A round plays one sound for each answer and one at the end. Turning it off mid-round silences the rest.
   - Close the game and open it again: the setting is the same.
   - With music playing in another app, the music goes on. With the phone in silent mode, note whether the game is quiet.
   - Lock the phone during a question, unlock it and answer: the sound still plays.
