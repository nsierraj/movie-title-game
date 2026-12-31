# Plan: Welcome screen with a nickname

**Spec**: [spec.md](spec.md)

- **Who is new**: a browser with no device ID when the game opens. This is known before the session call, so the start
  screen never flashes by. `ntwic.v1.welcome` is `0` until answered and `1` after; absent means an older player.
- **Screen**: `src/ui/WelcomeScreen.tsx`, reusing `NicknameForm`, `LanguageSwitch` and Palomitas. In the browser's
  history it is the start screen's place.
- **Saving** uses `POST /v1/nickname` as it is. The server already accepts a nickname before any round.
- **Focus** starts on the language, as on the start screen, so a phone's keyboard doesn't cover the greeting.
- **Tests**: browsers in the end-to-end tests start with the welcome answered (`playwright.config.ts`), so existing
  tests keep their first screen. `welcome.spec.ts` starts without it.
