# Integrated documentation header and repository badge

## Behavior

`scrollHeader` renders one persistent header containing the logo, site/page title, host actions and
search. There is no separate Navigation row and no alternate expanded/compact header. The site
name transitions to the page title when the H1 passes beneath the header. Scrolling back restores
the site name. The same controls remain mounted and retain focus throughout.

The header is 48px high by default. Below 1220px, its menu button opens the navigation drawer; below
960px, a floating button opens page contents. The previously approved inset glass drawer styling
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

A configured `repository` appears by default beside desktop header search and inside the
navigation drawer. `repository: false` disables it, including for a source-available project such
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
