# vhcopress

A documentation framework for React: a Markdown renderer, a docs viewer with search, and a build
command. It works with any router, and your application supplies the theme, header and footer.

| Entry | What it gives you |
| --- | --- |
| `vhcopress/renderer` | `MarkdownRenderer` with callouts, cards, code groups, highlighting and Mermaid diagrams |
| `vhcopress/viewer` | `DocsIndex` and `DocsViewer`: layout, sidebar, search, pages, code explorers and snippets |
| `vhcopress/build` | Turns a folder of Markdown into the files the viewer reads |
| `vhcopress/seo` | Canonical routes, `<head>` metadata + JSON-LD, `sitemap.xml`, `robots.txt`, `llms.txt`, and SEO lint |

[example](example) is a complete site.

## Install

Install the tarball of a release. Its URL and checksum go into your lockfile.

```bash
npm install https://github.com/vhco-pro/vhcopress/releases/download/v<version>/vhcopress-<version>.tgz
```

React 19 and `@tanstack/react-query` 5 are peer dependencies. `sharp` and `svgo` are optional; with
them, the build makes images smaller.

## Releases

A push to `main` runs the package checks, then the shared GitVersion workflow uses the release App
to push the next exact version tag. That tag starts the Release workflow, which checks the packaged
example and publishes the tarball and its checksum.

Configure the repository Actions variable `RELEASE_APP_CLIENT_ID` and secret
`RELEASE_APP_PRIVATE_KEY` for the installed release App before enabling the workflow on `main`.
To retry publication, dispatch **Release** with the existing exact `v` tag.

## Render Markdown

Wrap your application once, inside your React Query provider:

```tsx
import { DocsEnvironmentProvider, MarkdownRenderer } from 'vhcopress/renderer';

<DocsEnvironmentProvider value={{ location, navigate, Link, theme }}>
  <MarkdownRenderer content={markdown} />
</DocsEnvironmentProvider>
```

`Link` receives `to`, and `navigate` is called with a path; both leave out `basePath`. Without them, links load
the page in full.

The renderer sanitizes raw HTML. Set `trustedHtml` only for content you reviewed and ship yourself.
Content from users or other repositories must leave it unset.

### Cards

A `cards` block shows a list of links as cards, each with a text. The whole card opens its link, and
the cards stay as wide as the text around them:

```markdown
::: cards
- [Docker Compose](./compose.md): Run it on one machine.
- [Kubernetes](./kubernetes.md): Install it with Helm.
:::
```

## Styles

Import the stylesheet after Tailwind CSS 4, in the file that defines your colour tokens:

```css
@import "tailwindcss";
@import "vhcopress/styles.css";

@custom-variant dark (&:where(.dark, .dark *));
```

The tokens are `background`, `foreground`, `muted`, `muted-foreground`, `primary`, `accent`,
`accent-foreground`, `border`, `input` and `ring`. Put the `dark` class on the root element when
`theme` is `dark`. Set `--docs-header-height` to the height of your header. The viewer keeps its
panes, its phone navigation bar and every heading reached through a link that far from the top of
the window.

Pass your header as the environment's `header` and the viewer places it at the top of the page and
keeps it there while the page scrolls. The columns start below it at its real height. Leave the
header's own `position` unset. If you render a fixed header outside the viewer instead, pass no
`header`, and the viewer starts its columns `--docs-header-height` below the top.

For a single frosted header with its own navigation and page-contents controls, set `scrollHeader`.
This replaces the `header` slot and the separate mobile navigation row. The same header stays in
place while scrolling: its site name animates to the page title when the page heading passes beneath
it. Returning to the top restores the site name. The controls remain mounted and keep keyboard
focus. On desktop, collapsing either pane gives its space to the article and moves its reopen
button into the header. Each button disappears when its pane is restored, and focus moves to
the pane's close button.

```tsx
<DocsEnvironmentProvider value={{
  scrollHeader: {
    title: 'My project',
    home: '/',
    brand: <img src="/logo.svg" alt="" width={28} height={28} />,
    actions: <DocsThemeSwitch theme={theme} onThemeChange={setTheme} />,
  },
  repository: { url: 'https://github.com/owner/project' },
}}>
  <DocsViewer collection={docs} />
</DocsEnvironmentProvider>
```

`scrollHeader.title` defaults to the collection title, and `home` to the collection root. The
header is `3rem` tall; override `--docs-scroll-header-height` to change it. Panes and heading links
account for that height. Navigation uses the inset glass drawer below 1220px; page contents uses a
drawer below 960px. Search lives in navigation, with a single Ctrl/Cmd+K shortcut even when a drawer
is open. The host supplies its existing logo, colours and fonts. `DocsThemeSwitch`, exported from
`vhcopress/viewer`, is a controlled pill switch with a sliding sun/moon thumb;
its `theme` and `onThemeChange` connect to the host's existing theme state.
The switch keeps its neutral track and uses an accent on its border. The same accent highlights
the integrated navigation's scrollbars and text selection. It defaults to the host's primary
colour. Set `--docs-control-accent` on the page root to override it for these controls.

A configured `repository` appears as the full badge in the integrated header from 960px upwards,
and in the navigation drawer on smaller screens. There is no separate standalone GitHub button
or duplicate desktop-sidebar badge. Hosts using a custom header keep the badge in navigation. Set
`repository: false` to omit it. The object accepts
`url`, optional `name`, `version`, `stars` and `forks`. The host supplies metadata; the component does
not make GitHub API calls or invent missing counts. `DocsRepository` from `vhcopress/viewer` can
also be placed directly in a custom header, with `card` for the drawer presentation.

Omitting `scrollHeader` retains the sticky header and existing drawer presentation. The standalone
Markdown renderer and its code blocks do not use this option. The example enables it by default;
`?header=sticky` shows the original layout, `?header=external` the fixed-host integration, and
`?repository=off` hides the repository badge.

Previous/next page cards share a row whenever their title widths fit the reading column. Longer
titles wrap the cards onto separate rows, including on narrow screens.

A site that supplies its own header can opt in to `headerPaneSlots` instead of `scrollHeader`.
Pass the header's navigation and contents mount elements through `DocsEnvironmentProvider`, using
`null` before those elements mount. Put `data-docs-host-header` on the common ancestor of the host
header and docs viewer. The viewer renders its pane buttons into those elements. It uses drawers
below the host layout's pane breakpoints (1024px for navigation and 1280px for contents) and gives
the article the full space of a collapsed pane. Use `mobileNavigationContent` to place site links
and controls below search in the navigation drawer. Its callback receives a function that closes
the drawer. Set `--docs-header-height` to the height the host header occupies, including any gap
above it.

The right-hand outline uses the active rail by default. Set `outline: { style: 'classic' }` in
the `DocsEnvironmentProvider` value to use the original outline and its outer resize divider.
A page outside `DocsViewer`, such as a blog article, can place the same outline itself:
render `TableOfContents` from `vhcopress/viewer` beside the content. It lists the headings in the
page's `.markdown-content` element and marks the section the reader has reached.

Set `images: { density: 2 }` when your screenshots are captured at a device scale factor of 2. A
local PNG, JPEG, WebP, AVIF or GIF image then lays out at half its pixel width, never wider than
its column, and stays sharp on high-density screens. Pass a function of the image path instead,
such as `(src) => src.startsWith('/docs/') ? 2 : 1`, when your images mix capture densities. SVG
and external images keep their own size.

Mermaid defaults to the `canvas` style with solid nodes and a top-right violet highlight in dark
mode. Set `diagrams: { violetAccent: 'bottom' }` to move that highlight, or
`diagrams: { style: 'classic' }` to use the original gradient node borders. Both settings apply
to inline and enlarged diagrams.

Set `articleHeader: {}` on a viewer collection to show the article summary, its frontmatter
`updated` date, and actions to copy or view the Markdown. Set `articleHeader.agentSetupPath`
to add a link to your agent setup guide.

## Build a collection

```js
// vhcopress.config.mjs
export default {
  root: 'docs',
  output: 'public',
  filter: (path, kind) => kind === 'directory' || !path.endsWith('-draft.md'),
  redirects: 'redirects.json',
};
```

`npx vhcopress build` writes `public/docs/`, `public/docs-index.json`,
`public/docs-search-index.json` and `public/docs-redirects.json`. It replaces `public/docs/`.

| Setting | Meaning |
| --- | --- |
| `root`, `output` | The content root and the output folder. Required. |
| `name` | The name in the output paths, `docs` by default |
| `filter` | A function, or a module that exports one, that says which Markdown files and folders are published |
| `transform` | Changes each Markdown file before it is copied and indexed |
| `publishedAssets` | Data files to copy as they are; images are always copied from included folders |
| `redirects` | A JSON file with a `redirects` map of old to new page paths |
| `htmlPages` | Lists `.html` files by title without copying them |
| `seo` | Enables the SEO preset: emits `<name>-routes.json`, `robots.txt`, `llms.txt`, `sitemap.xml` (only when `indexing: true`), and runs build-time SEO lint checks |

Paths are relative to the config file. Export a list to build several collections. `GITHUB_TOKEN` is
sent only to GitHub, for directives that read from a repository.

## Show a collection

```tsx
import { DocsIndex, DocsViewer } from 'vhcopress/viewer';

const docs = {
  id: 'docs', docsBase: '/docs', indexFile: '/docs-index.json', searchIndexFile: '/docs-search-index.json',
  title: 'Documentation', description: 'Guides and references.', trustedHtml: true,
};

<DocsIndex collection={docs} />   // at /docs
<DocsViewer collection={docs} />  // below it; reads the page from the environment's location
```

Code explorers and snippets need `trustedHtml`.

## License

[Apache License 2.0](LICENSE). Third-party notices are in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
