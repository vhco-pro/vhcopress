# Scroll header

## Behavior

With `scrollHeader` and an in-flow `header` supplied to the environment, the normal header and
small-screen docs controls scroll out of view. A fixed, translucent toolbar then shows the current
page title, host actions and the drawer controls appropriate to the viewport. Returning to the top
restores the original header. The expanded header retains its place in the document throughout the
transition, so the article does not move.

The small-screen navigation and contents drawers use rounded, inset glass panels. Choosing a
heading closes its drawer. Dismissing a drawer restores focus to the control that opened it without
changing the scroll position.

This follows the observed reading-header behavior on
[Zensical's navigation documentation](https://zensical.org/docs/setup/navigation/) and the
[Garage provider quickstart](https://mathieuha.github.io/terraform-provider-garage/quickstart/),
inspected in a browser on 2026-12-28. The desktop tabs scroll away, the slim frosted header remains,
and the site title switches to the page title. The rounded glass navigation panel is a separate
drawer at smaller widths.

## Integration boundary

The option is absent by default. Existing sticky headers, fixed headers owned by a host, Markdown
rendering and code presentation retain their existing behavior. A host-owned fixed header must
move into the viewer's header slot before opting in; supplying the option without that slot does
not create a second header. No Stackweaver dependency or deployment was changed.

Hosts can supply `scrollHeader.brand` and `scrollHeader.actions`. The compact height defaults to
`3.5rem` and is configurable through `--docs-scroll-header-height`; panes and heading targets clear
that height. The example enables the new mode, with `?header=sticky` for the previous header and
`?header=external` for the fixed-host integration fixture.

## Verification

- Base: `93ff5da` on `origin/main`.
- Before implementation, the new dark/390px regression failed because scrolling never produced a
  compact toolbar.
- `npm_config_offline=true npm run check` passed: build, ESLint, TypeScript and all 250 tests across
  34 files. An earlier sandboxed run could not spawn the CLI and package-test subprocesses; the
  successful run used the normal host execution environment.
- Chromium: all 23 example browser scenarios passed.
- Firefox: 22 scenarios passed, including all 10 new scroll-header scenarios. The existing article
  actions test stops before navigation because Firefox rejects `clipboard-read` in
  `context.grantPermissions`; its clipboard assertions were not reached.
- The new scenarios cover both themes at 390, 980 and 1440 pixels; unchanged article position;
  frosted surfaces; restoration at the top; drawer focus; direct heading links; drawer heading
  selection; navigation reset; and the external fixed-header boundary. The original sticky-header
  and heading-offset checks also passed in both browsers.
- Manual local captures of the normal header, reading header, drawer and desktop layout were
  inspected. A separate 320px check found no horizontal overflow.
- The packaged example used the existing example dependency lockfile to avoid resolving uncached
  newer dependency versions. The initial unlocked offline installation could not resolve
  `@tanstack/query-core@5.108.9`; no dependency manifests were changed for this task.
- A fresh isolated browser verified the private preview's rendering, assets, scroll transition,
  theme control, drawers, navigation and search. It observed no failed HTTP responses or console
  errors. Recordings, screenshots and tracing were disabled during this share verification;
  visual captures came from a separate local context. Access from the owner's second device
  remains unconfirmed.

## State

Implemented and verified locally on `feat/scroll-header`. Not released or deployed. Stackweaver
adoption remains separate from this viewer change.
