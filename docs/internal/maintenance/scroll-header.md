# Integrated documentation header and repository badge

## Current behavior

`scrollHeader` renders one persistent 48px header containing the host logo, site/page title,
host actions and optional repository badge. The site name transitions to the page title when
the H1 passes beneath the header. Scrolling back restores the site name. There is no separate
Navigation row or second header. Colours and fonts come from the host's existing theme.

Below 1220px, the menu button opens the approved inset glass navigation drawer. Search lives in
navigation with one Ctrl/Cmd+K shortcut owner. The header has no duplicate search action.

The header's page-contents icon opens a contents drawer below 960px. On larger screens it appears
only while the outline is collapsed. At 1220px and wider the navigation button works the same
way for the left pane. Each collapsed pane gives its full width to the article and keeps its
saved width for reopening. Focus follows the active control from the pane to the header and back.
The legacy header layout still uses the panes' own rails.

The light drawer uses a lighter backdrop. Its search row shares the drawer surface, and the
dialog takes initial focus so no control is highlighted on open.

The preview uses the actual vh-adlc logo, its Docs link and a controlled pill theme switch. The
logo matches `docs/assets/vhco.png` and the existing vh-adlc site's `site/public/vhco.png` byte for
byte. The pill follows the geometry of the owner's installed VitePress 1.6.4 default switch:
40x22 track, 18px thumb and 18px travel. It uses existing host colour tokens and theme state.

## Repository component

A configured `repository` appears as the full name/version/stars/forks badge in the integrated
header from 960px upwards. There is no standalone GitHub button or duplicate desktop-sidebar
badge. The navigation drawer retains the full badge. Hosts using a custom header keep the badge
in navigation. `repository: false` or omitting the setting renders no badge, allowing projects
such as Stackweaver to opt out. `DocsRepository` is also exported for custom headers.

The host supplies the repository URL and optional name, version, stars and forks. There is no
browser-side GitHub request or invented zero for missing counts. The preview metadata was verified
through GitHub on 2026-12-28: `michielvha/vh-adlc`, release `v0.77.0`, two stars and zero forks.
These are a preview snapshot, not automatically refreshed counts. The release source is
[GitHub's latest release endpoint](https://api.github.com/repos/michielvha/vh-adlc/releases/latest),
and counts came from [repository metadata](https://api.github.com/repos/michielvha/vh-adlc).

The repository card, code explorer and snippets reuse the canonical `GitHubIcon`. The example's
duplicate icon module was removed. The integrated header renders the repository component itself,
so the wide header and drawer share both the glyph and metadata presentation.

## Previous and next pages

The page-navigation cards use flex wrapping with their intrinsic text widths. Short titles share
a row even below the previous 768px breakpoint. Titles whose combined widths exceed the reading
column stack; long tokens wrap within a card without widening the page. A missing neighbor needs
no empty grid placeholder.

## Reference inspected

The reference was the [Garage provider site](https://mathieuha.github.io/terraform-provider-garage/).
Its actual DOM contains one `.md-header`, with menu and search inside it. The stylesheet
`assets/stylesheets/modern/main.e2cf241e.min.css` defines the sticky header, 8px blur and animated
`.md-header__topic` spans. Its `assets/javascripts/bundle.9e76c64c.min.js` watches the content H1 to
apply `.md-header__title--active`. Both the source and rendered behavior were inspected on
2026-12-28.

## Integration and preview boundary

The integrated header remains opt-in. Hosts using the previous `header` slot or an external fixed
header retain their existing layout. A host opting in uses `scrollHeader` instead of its old
header and removes any separately rendered fixed header. The renderer and code presentation are
unaffected. No Stackweaver dependency or deployment was changed.

The original CLI preview exited with status 143 and its share reported `upstream-ownership-changed`.
A task-owned user service now supervises the same loopback app with a three-hour runtime bound.
The current owner-restricted share and listener were reused for the latest refinements. Candidate
assets were built beside the running build, retaining previous hashed assets for existing clients.
No supervisor, provider profile or infrastructure was restarted for the refinements.

## Verification

- The original header baseline required one header and failed against `b66b6c0`, which rendered two.
- The footer regression failed before the flex change: the short titles were separated vertically
  by 110px at a 650px viewport. The same check now requires a shared row, then verifies that longer
  titles stack and that short titles still fit at 320px without horizontal overflow.
- `npm_config_offline=true npm run check` passed build, ESLint, TypeScript and all 252 unit tests in
  35 files. The portable-package guard remains unchanged.
- Browser checks cover title transitions, stable control identity, keyboard theme switching, drawer
  focus, heading links, navigation reset, one search dialog per shortcut, external fixed-header
  compatibility, repository placement/opt-out, contents visibility and footer wrapping.
- The complete Chromium suite passed 30 scenarios; the Firefox-compatible suite passed 29.
  The existing Firefox article-actions fixture requests unsupported `clipboard-read` permission
  before navigating, so that one scenario remains excluded and unverified in Firefox.
- Both palettes, the body font and the approved drawer surface were measured against the saved
  reference and matched exactly during this work. The theme stylesheet and Sheet component remain
  unchanged. The latest 320px browser measurement also found no horizontal overflow.
- Fresh isolated Chromium and Firefox contexts verified the current owner-restricted preview at
  1440, 980 and 390px. They observed full wide badges, no standalone GitHub button, drawer metadata,
  conditional contents controls, no console errors and no failed HTTP responses. Recording,
  tracing and screenshots were disabled and the contexts were closed after verification.
- Separate local captures of the full header badge and both short/long footer layouts were
  inspected. Earlier captures showing only a standalone GitHub logo are superseded.

## State

Local working branch `feat/scroll-header`. Not released or deployed. Stackweaver adoption remains
separate from this viewer change.
