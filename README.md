# vhcopress

A documentation framework for React: a Markdown renderer, a docs viewer with search, and a build
command. It works with any router, and your application supplies the theme, header and footer.

| Entry | What it gives you |
| --- | --- |
| `vhcopress/renderer` | `MarkdownRenderer` with callouts, cards, folder structures, code groups, highlighting and Mermaid diagrams |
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

### Folder structures

Type a folder structure as you would in any Markdown file. It stays readable on GitHub, and the site
shows it with file icons, folders that open and close, and a button that copies the original text:

````markdown
```tree
my-project/
├── README.md
└── src/             the program
    ├── main.go
    └── server.go    listens on port 8080
```
````

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/folder-structure-explorer-dark.webp">
  <img src="docs/images/folder-structure-explorer-light.webp" width="576" alt="A folder structure in a frame, with the root folder in its header and folders that open and close">
</picture>

Text two spaces after a name, or after `#`, `//` or `←`, becomes the comment of that entry. The
connectors `|--` and `` `-- ``, the output of the `tree` command and plain indentation work too.

Add one word for a lighter look without a frame, where every folder stays open:

````markdown
```tree quiet
my-project/
├── README.md
└── main.go
```
````

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/folder-structure-quiet-dark.webp">
  <img src="docs/images/folder-structure-quiet-light.webp" width="576" alt="The same structure without a frame, with lines from each folder to what it holds">
</picture>

To use that look everywhere, set `fileTrees: { style: 'quiet' }` in `DocsEnvironmentProvider`. A
fence marked `tree explorer` then brings the frame back for one structure.

A `text` fence, or one without a language, is shown this way when it is clearly a folder structure.
Most API addresses, job lists and diagrams stay code blocks, but names alone cannot always tell them
apart. Mark the fence `tree` when a structure is not recognised, for example because its names contain
spaces, and give a list that is taken for one another language, such as `plaintext`.

## Styles

Import the stylesheet after Tailwind CSS 4, in the file that defines your colour tokens:

```css
@import "tailwindcss";
@import "vhcopress/styles.css";

@custom-variant dark (&:where(.dark, .dark *));
```

The tokens are `background`, `foreground`, `muted`, `muted-foreground`, `primary`, `accent`,
`accent-foreground`, `border`, `input` and `ring`. Put the `dark` class on the root element when
`theme` is `dark`.

The viewer uses a single frosted header by default. Navigation sits on the left and page contents
on the right. The site name animates to the page title when the page heading passes beneath the
header and returns when you scroll back up. Controls remain mounted and keep keyboard focus. On
desktop, collapsing either pane gives its space to the article and moves the reopen control into
the header. Restoring a pane moves focus to the pane's close button.

Use `scrollHeader` to customize the built-in header:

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

Pass `header` to supply a custom header. The viewer keeps it in the page flow and makes it sticky.
Set `--docs-header-height` to its height so the sticky panes, mobile navigation row and linked
headings clear it. If the host renders a fixed header outside the viewer, set `scrollHeader: false`
and leave `header` unset. The columns then start below the configured header height.

The standalone Markdown renderer and its code blocks do not use the viewer header. In the example,
`?header=default` shows the built-in header without customization, `?header=sticky` shows a custom
sticky header, and `?header=external` shows the fixed-host integration. Use `?repository=off` to
hide the repository badge.

Previous/next page cards share a row whenever their title widths fit the reading column. Longer
titles wrap the cards onto separate rows, including on narrow screens.

Code blocks and code groups show a copy icon with a tooltip by default. To display the text next
to the icon, set `codeBlocks: { showCopyLabel: true }` in `DocsEnvironmentProvider`. When rendering
`DocsCodeBlock` directly, pass the `showCopyLabel` prop.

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
