// Copyright 2027 VH & Co BV. Licensed under the Apache License, Version 2.0.
import { describe, expect, it } from 'vitest';
import { parseFileTree, type FileTreeEntry } from '../../src/renderer/fileTree.ts';

/** One line per entry: depth, name with a slash for a folder, and the comment after a bar. */
const outline = (entries: FileTreeEntry[] | null, depth = 0): string[] | null => entries && entries.flatMap(entry => [
  `${'  '.repeat(depth)}${entry.name}${entry.folder ? '/' : ''}${entry.comment ? ` | ${entry.comment}` : ''}`,
  ...outline(entry.children, depth + 1) ?? [],
]);

const GUIDE = `your-repository/
├── README.md
└── infra/                 the Directory of both workspaces
    ├── .gitignore
    └── main.ts`;

describe('reading a tree', () => {
  it('reads names, levels and comments', () => {
    expect(outline(parseFileTree(GUIDE, false))).toEqual(['your-repository/', '  README.md', '  infra/ | the Directory of both workspaces', '    .gitignore', '    main.ts']);
  });

  it.each([
    ['ASCII connectors', 'app/\n|-- src/\n|   `-- main.go\n`-- go.mod'],
    ['output of the tree command', 'app\n├── src\n│\u00a0\u00a0 └── main.go\n└── go.mod\n\n2 directories, 2 files'],
    ['spacer lines and narrow connectors', 'app/\n├─ src/\n│  └─ main.go\n│\n└─ go.mod'],
    ['plain indentation', 'app/\n  src/\n    main.go\n  go.mod'],
  ])('reads %s', (_, text) => {
    expect(outline(parseFileTree(text, false))).toEqual(['app/', '  src/', '    main.go', '  go.mod']);
  });

  it('reads a tree without a root', () => {
    expect(outline(parseFileTree('├── a.txt\n└── b/\n    └── c.txt', false))).toEqual(['a.txt', 'b/', '  c.txt']);
  });

  it.each(['main.go  starts here', 'main.go # starts here', 'main.go ← starts here', 'main.go // starts here'])('reads the comment of %s', line => {
    expect(outline(parseFileTree(`app/\n└── ${line}\n└── go.mod`, false))?.[1]).toBe('  main.go | starts here');
  });

  it('reads comments and levels under plain and shared indentation', () => {
    expect(outline(parseFileTree('app/\n  main.go  starts here\n  go.mod', false))).toEqual(['app/', '  main.go | starts here', '  go.mod']);
    expect(outline(parseFileTree('  ├── a.txt\n  └── b.txt\n', false))).toEqual(['a.txt', 'b.txt']);
    expect(outline(parseFileTree('    app/\n  ├── a.txt\n  └── b.txt', false))).toEqual(['app/', '  a.txt', '  b.txt']);
  });

  it('reads a folder with a dot in its name', () => {
    expect(outline(parseFileTree('example.com\n├── conf.d\n│   └── site.conf\n└── index.html', false))).toEqual(['example.com/', '  conf.d/', '    site.conf', '  index.html']);
  });

  it('stays fast on a long gap that the rest of the line cannot complete', () => {
    const started = performance.now();
    parseFileTree(`a${' '.repeat(40_000)}b\u2028c\n  d`, false);
    expect(performance.now() - started).toBeLessThan(1000);
  });

  it('keeps single spaces inside a name that the author labelled as a tree', () => {
    expect(outline(parseFileTree('notes/\n└── My plan.md', true))).toEqual(['notes/', '  My plan.md']);
  });
});

describe('text that is not a folder structure', () => {
  it.each([
    ['API addresses', '/api/v2/\n├── organizations/     # Shared\n├── workspaces/\n└── runs/'],
    ['API routes', 'api/\n├── /auth\n└── /users'],
    ['a path template', 'modules/\n  {namespace}/\n    {name}/'],
    ['a route with a parameter', 'runs/\n├── :id/\n└── logs/'],
    ['the jobs of a workflow', 'ci.yml\n├── changes     (5 s)\n├── lint\n└── release.yml'],
    ['jobs with a dot in their names', 'CI\n├── build.linux\n└── test.unit'],
    ['dotted settings', 'config/\n  db.host=localhost\n  app.conf'],
    ['parts of a component', 'RunDetail.tsx\n├─ useRunPolling\n└─ RunHeader.tsx'],
    ['an organization chart', 'Organization\n├── Users\n└── Teams'],
    ['prose under connectors', 'Check access/\n└── User must be a member.md\n└── b.md'],
    ['a box diagram', '┌─────────┐\n│ app/    │\n└─────────┘'],
    ['indented settings', 'server:\n  port: 8080\n  file: app.conf'],
    ['a list of files', 'a.txt\nb.txt\nc.txt'],
    ['indented command output', 'main.go\n  other.go'],
    ['one line', 'app/'],
    ['lines around a tree', 'The layout:\napp/\n├── a.txt\n└── b.txt'],
  ])('leaves %s alone', (_, text) => {
    expect(parseFileTree(text, false)).toBeNull();
  });

  it('follows the label for names it would not recognise itself', () => {
    expect(outline(parseFileTree('/api/v2/\n├── organizations/\n└── runs/', true))).toEqual(['/api/v2/', '  organizations/', '  runs/']);
  });

  it('reads an absolute folder that holds a file', () => {
    expect(parseFileTree('/etc/nginx/\n├── conf.d/\n└── nginx.conf', false)).not.toBeNull();
  });
});
