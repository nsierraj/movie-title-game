# Plan: Dark mode and device language

**Spec**: [spec.md](spec.md)

- **Look**: a small script in `index.html`'s head sets `data-theme` on `<html>` to `light` or `dark` before the first
  paint. `src/ui/theme.ts` sets it again when the player chooses or the device changes. `styles.css` holds the second
  palette under `:root[data-theme='dark']`. CSS `light-dark()` would need no script, but phones from before mid-2024
  would lose every color.
- **Saved** as `ntwic.v1.theme`: `light` or `dark`; absent means Automatic.
- **Pink** is a fill and a text color, and no single pink works for both on dark. `--rosa` stays the fill and
  `--rosa-text` is the text. Colors written directly in rules become variables.
- **Palomitas** has a cream outline on the marquee today. It's always drawn now, and the styles show it on dark.
- **Language**: `deviceLanguage()` in `src/i18n/index.ts`, used only when nothing is saved.
- **Tests**: browsers in the end-to-end tests are set to Mexican Spanish, so existing tests keep their first screen.
