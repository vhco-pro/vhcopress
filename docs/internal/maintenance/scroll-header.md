# Integrated documentation header and repository badge

## Behavior

`scrollHeader` renders one persistent header containing the logo, site/page title, host actions and
a persistent page-contents icon. There is no separate Navigation row and no alternate expanded/compact header. The site
name transitions to the page title when the H1 passes beneath the header. Scrolling back restores
the site name. The same controls remain mounted and retain focus throughout.

The header is 48px high by default. Below 1220px, its menu button opens the navigation drawer; below
960px, the header icon opens the contents drawer. At larger widths it toggles the outline pane,
including restoring it after its own collapse button was used. The previously approved inset glass drawer styling
and focus behavior are preserved. Colours and fonts come from the host, without a new theme.

The preview uses the actual vh-adlc logo and its Docs, GitHub and theme actions. The logo matches
`docs/assets/vhco.png` and the existing vh-adlc site's `site/public/vhco.png` byte for byte.

## Reference inspected

The reference was the [Garage provider site](https://mathieuha.github.io/terraform-provider-garage/).
Its actual DOM contains one `.md-header`, with menu and search inside it. The stylesheet
`assets/stylesheets/modern/main.e2cf241e.min.css` defines the sticky header, 8px blur and animated
`.md-header__topic` spans. Its `assets/javascripts/bundle.9e76c64c.min.js` watches the content H1 to
apply `.md-header__title--active`. Both the source and rendered behavior were inspected on
2026-12-28. This replaces the earlier two-header interpretation.

## Repository component

A configured `repository` appears by default in the navigation sidebar and drawer. Search also
lives in navigation, with a single Ctrl/Cmd+K owner. Neither is duplicated in the top bar. `repository: false` disables it, including for a source-available project such
as Stackweaver. Omitting it also renders no badge. `DocsRepository` is exported for custom headers.

The host supplies the repository URL and optional name, version, stars and forks. There is no
browser-side GitHub request or invented zero for missing counts. The preview metadata was verified
through GitHub on 2026-12-28: `michielvha/vh-adlc`, release `v0.77.0`, two stars and zero forks.
These are a preview snapshot, not automatically refreshed counts. The release source is
[GitHub's latest release endpoint](https://api.github.com/repos/michielvha/vh-adlc/releases/latest),
and counts came from [repository metadata](https://api.github.com/repos/michielvha/vh-adlc).

## Integration boundary

The new header remains opt-in. Hosts using the previous `header` slot or an external fixed header
keep their existing layout. A host opting in uses `scrollHeader` instead of its old header and
must remove any separately rendered fixed header. The renderer and code presentation are
unaffected. No Stackweaver dependency or deployment was changed.

The existing preview listener and owner-restricted share were reused. The corrected build was
prepared beside the running build, and the previous hashed assets were retained for existing
clients. No supervisor, viewer, provider profile or infrastructure was restarted.

## Verification

- The corrected baseline test failed against commit `b66b6c0`: it required one header and found
  two. It did not merely check whether an additional toolbar appeared after scrolling.
- `npm_config_offline=true npm run check` passed: build, ESLint, TypeScript and all 252 tests across
  35 files, including repository metadata and unknown-count behavior.
- All 13 focused Chromium scenarios passed: one header at all scroll positions, 48px height,
  title transition at the H1 boundary, stable control identity and focus, both themes at 390/980/1440
  pixels, drawer focus, heading links, navigation reset, one search dialog per shortcut, external
  fixed-header compatibility, and repository visibility/opt-out.
- Browser measurements before and after the correction matched exactly for both palettes, body
  font and the approved drawer's background, foreground, border, radius, blur and width. The theme
  stylesheet and Sheet component were not changed. A separate 320px check found no page overflow.
- Local captures of the actual branded header at the top, after scrolling, in the drawer and on
  desktop were inspected. The prior screenshots showing two bars are superseded.

- The complete Chromium suite passed all 26 scenarios. The Firefox-compatible suite passed all
  25 scenarios, including every new single-header and repository scenario. The existing Firefox
  article-actions fixture requests unsupported `clipboard-read` permission before navigating; it
  is excluded from that browser run and remains unverified there.
- A fresh isolated context verified the same owner-restricted preview URL: one 48px header,
  actual vh-adlc logo, title transition in place, theme control, approved drawer, repository badge,
  search and navigation. There were no console errors or failed HTTP responses. The context had
  recording, tracing and screenshots disabled and was closed after verification.

## State

Local working branch `feat/scroll-header`. Not released or deployed. Stackweaver adoption remains
separate from this viewer change.

## Header controls refinement

The owner selected the pill appearance from the local VitePress site's default theme. The site
extends that theme without a switch override. The installed VitePress 1.6.4 `VPSwitch.vue` and
`VPSwitchAppearance.vue` establish the 40x22 track, 18px thumb and 18px travel. The React
`DocsThemeSwitch` uses that geometry and the existing host tokens. Its controlled state, switch role,
keyboard operation and reduced-motion behavior require no new theme provider.

The preview keeps one compact GitHub link beside the pill, with a divider. Its Docs and GitHub
links yield below 480px. The navigation drawer retains repository details and search, and the same
card is available in the desktop sidebar. Repository opt-out still removes both cards.

The header's page-contents control toggles the existing desktop pane through a bounded ref handle.
It preserves the pane's width, storage and internal controls, and keeps focus in the header when
used there. Phones use the existing contents drawer. The floating contents button was removed.

Verification for this refinement:

- The baseline duplicate-controls regression failed against `c376531`: repository details still
  appeared in the header. Failure log and context are retained locally.
- The package guard caught an application-specific example in the portable README. The example
  was made generic without changing the guard. The final package check passed build, lint,
  TypeScript and all 252 unit tests in 35 files.
- The complete Chromium run passed 29 scenarios; the Firefox-compatible run passed 28, including
  keyboard theme switching, no duplicate header search/metadata, one shortcut dialog and recovering
  a collapsed outline through the header. The existing unsupported Firefox clipboard-permission
  fixture remains excluded and unverified in that browser.
- Visual review caught dark sidebar metadata inheriting black text after moving out of the header.
  A baseline browser test reproduced `rgb(0, 0, 0)` where the host's foreground was required. The
  card now explicitly inherits the existing foreground token. After rebuilding that correction, all five affected
  control/metadata scenarios passed in each browser, including both drawer and desktop contrast.
- Both palettes, the body font and the approved drawer surface were measured against the saved
  reference and matched exactly. A 320px check found no horizontal overflow. Native phone,
  desktop, light and dark captures were inspected.
- The original CLI preview process exited with status 143 and its share reported
  `upstream-ownership-changed`. A task-owned user service now supervises the same loopback app with
  a three-hour runtime bound. A replacement owner-restricted share was created after checking the
  failed original; other shares and processes were preserved.
- The replacement share passed fresh-context browser verification of rendering, assets, switch,
  drawer search, repository card, outline restoration and the single keyboard shortcut. It observed
  no failed responses or console errors. Recording, tracing and screenshots were disabled during
  share verification; visual captures used a separate local context.

## Shared GitHub mark

The approved sidebar glyph is defined once in `GitHubIcon`. The repository card, header link,
code explorer and snippets all reuse that component. It is exported for host headers. The duplicate
example icon module was removed. Existing display sizes and responsive visibility are preserved.

The package check passed all 252 tests, lint, type checks and build. Chromium and Firefox compared
the rendered header/sidebar SVG path, viewBox, fill and stroke in both palettes, and verified the
narrow-screen visibility rule. The same private preview passed fresh-context navigation, search
and control checks without failed responses or console errors. No new tests mirroring the SVG
implementation were added for this reversible asset consolidation.
