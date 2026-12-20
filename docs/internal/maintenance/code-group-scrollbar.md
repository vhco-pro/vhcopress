# Maintenance: Code group scrollbar

## Definition

Outcome: Long code-group tabs use a thin, muted scrollbar in light and dark themes, including when a host selects the classic code presentation.
Preserved contract: `CodeGroup` retains horizontal tab scrolling, tab activation, code presentation and the independent Copy button. The classic code body keeps its platform scrollbar.
Task base: `b1a5969f175dba206f9fbcb36c225d0c78574b9b`.
Affected paths: `src/styles/code-blocks.css`, `example/docs/guides/start.md`, `e2e/example.spec.ts`.
Verification inputs: `package.json`, `package-lock.json`, `eslint.config.js`, `tsconfig.json`, `tsconfig.build.json`, `vitest.config.ts`, `playwright.config.ts`, `bin/`, `scripts/`, `src/`, `test/`, `e2e/` and `example/`.
Proposed change: Share the existing muted scrollbar color with the tab strip and retain thin scrollbars for that strip in both code presentations. Exercise overflow in the example with file-path labels.
Required checks: Observe the browser regression failing against the baseline CSS, then passing in Chromium and Firefox at phone and desktop widths in both themes. Confirm long tabs can be reached and activated, Copy stays visible and the page does not overflow. Run `npm run check` and the Chromium smoke suite against the rebuilt example.

## Evidence

- Chromium baseline at 390 × 844 in dark mode, with the longer fixture labels and original CSS. `npm run smoke -- --grep 'code group tabs.+dark at 390px' --trace on` failed after confirming horizontal overflow. The tab strip computed `scrollbar-width: auto`, while the test required `thin`.
- `npm run check` completed the package build, ESLint and TypeScript checks. The sandbox denied subprocesses in the unit tests. Re-running `npm test` outside that sandbox with offline npm passed all 243 tests across 33 files.
- The first Chromium smoke run passed all 13 scenarios. Headless Firefox reported `scrollbar-width: none` even with the repaired stylesheet. Its bundled `chrome/juggler/content/content/hidden-scrollbars.css` sets `scrollbar-width: none !important` on every element, and its `Juggler.js` registers that agent stylesheet only in headless mode. The test now compares the tab strip's effective width and color with the existing framed code scroller and requires the width to be `thin` or `none`.
- The package was packed and the example rebuilt with `npm run example`. The final `npm run smoke` passed all 13 Chromium scenarios. `npm run smoke -- --browser firefox --grep 'code group tabs'` passed all four scenarios. Both engines covered light and dark at 390 × 844 and 1440 × 900. Each scenario checked the classic presentation, keyboard activation, the Copy button's visibility and page overflow. Baseline and final traces and screencast images are retained locally under `test-results/code-group-scrollbar/`.
- `npm_config_offline=true npm run check` passed on source commit `70d5c9427831b5901d7b1e060b2c09b8551fe57e`. The command completed the build, lint, type-check and all 243 tests across 33 files.
- The independent reviewer reran the four scrollbar scenarios in each browser against the reviewed fixture. All eight passed. The reviewer also enabled visible Chromium scrollbars at 1280 × 800 in dark mode. The tab strip measured 594 pixels wide with 651 pixels of scrollable content, a thin muted scrollbar, zero page overflow, working keyboard activation and a visible Copy button. The inspected capture is retained as `test-results/code-group-scrollbar/desktop-overflow-fixed.png`.

## Reviews

### R-1

Target: `9089aa6bf3bdf2238b03b2a2b44e61568621d2a3`
Model: unknown
Isolation: procedural

```text
NO FINDINGS
```

## State

Locally complete. All required checks passed and independent review returned no findings at the reviewed source and Definition. Publication remains pending.
