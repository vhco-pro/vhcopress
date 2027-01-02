// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.
import { GITHUB_SNIPPET } from '../shared.ts';
import { isRecord, type UnknownRecord } from './nodes.ts';

export interface CodeGroupItem {
  lang?: string;
  label?: string;
  value: string;
}

function getNodeType(node: unknown): string | null {
  if (!isRecord(node)) return null;
  return typeof node.type === 'string' ? node.type : null;
}

function getChildren(node: unknown): unknown[] | null {
  if (!isRecord(node)) return null;
  return Array.isArray(node.children) ? (node.children as unknown[]) : null;
}

function paragraphText(node: unknown): string | null {
  if (getNodeType(node) !== 'paragraph') return null;
  const children = getChildren(node);
  if (!children) return null;
  const parts: string[] = [];
  for (const c of children) {
    if (!isRecord(c)) continue;
    const type = getNodeType(c);
    if (type === 'text') {
      if (typeof c.value === 'string') parts.push(c.value);
    } else if (type === 'link') {
      // remark auto-links bare URLs - extract href so directives containing URLs still match
      if (typeof c.url === 'string') parts.push(c.url);
    }
  }
  return parts.join('');
}

function isCodeGroupContainerStart(node: unknown): boolean {
  const text = paragraphText(node);
  return typeof text === 'string' && /^:::\s*code-group\s*$/i.test(text.trim());
}

function isCodeExplorerStart(node: unknown): { path: string; defaultFile: string; selfClosed: boolean } | null {
  const text = paragraphText(node);
  if (typeof text !== 'string') return null;
  // When there is no blank line between ::: code-explorer and :::, remark puts both
  // lines in the same paragraph as "::: code-explorer ./path\n:::". Check only the
  // first line so the pattern still matches.
  const lines = text.split('\n');
  const firstLine = (lines[0] ?? '').trim();
  const match = /^:::\s*code-explorer\s+(\S+)(?:\s+default="([^"]+)")?\s*$/i.exec(firstLine);
  if (!match?.[1]) return null;
  // selfClosed: closing ::: is in the same paragraph (no blank line between directives)
  const selfClosed = lines.length > 1 && lines.slice(1).some((l) => /^:::\s*$/.test(l.trim()));
  return { path: match[1], defaultFile: match[2] ?? '', selfClosed };
}

function isCodeSnippetStart(node: unknown): { url: string; selfClosed: boolean } | null {
  const text = paragraphText(node);
  if (typeof text !== 'string') return null;
  const lines = text.split('\n');
  const firstLine = (lines[0] ?? '').trim();
  const directiveMatch = /^:::\s*code-snippet\s+(\S+)\s*$/i.exec(firstLine);
  if (!directiveMatch) return null;
  const url = directiveMatch[1] ?? '';
  if (!GITHUB_SNIPPET.test(url)) return null;
  const selfClosed = lines.length > 1 && lines.slice(1).some((l) => /^:::\s*$/.test(l.trim()));
  return { url, selfClosed };
}

function isCodeGroupContainerEnd(node: unknown): boolean {
  const text = paragraphText(node);
  return typeof text === 'string' && /^:::\s*$/.test(text.trim());
}

function isCodeNode(node: unknown): node is UnknownRecord {
  return getNodeType(node) === 'code' && isRecord(node);
}

function isCardsStart(node: unknown): boolean {
  const text = paragraphText(node);
  return typeof text === 'string' && /^:::\s*cards\s*$/i.test(text.trim());
}

/**
 * Takes a closing ::: off the end of a card. Written directly below the last item, without a blank
 * line, Markdown reads it as one more line of that item.
 */
function withoutClosingLine(children: unknown[]): { children: unknown[]; closed: boolean } {
  const last = children.at(-1);
  if (!isRecord(last) || last.type !== 'text' || typeof last.value !== 'string') return { children, closed: false };
  const value = last.value.replace(/\n:::\s*$/, '');
  return value === last.value ? { children, closed: false } : { children: [...children.slice(0, -1), { ...last, value }], closed: true };
}

/** The card a list item describes: a link that names it, then a text. Null for any other item. */
function cardItem(item: unknown): { node: UnknownRecord; closed: boolean } | null {
  const blocks = getChildren(item);
  const [first, ...more] = blocks ?? [];
  if (getNodeType(first) !== 'paragraph' || more.some(block => getNodeType(block) !== 'paragraph')) return null;
  const lastBlock = more.length ? more[more.length - 1] : first;
  const { children: lastChildren, closed } = withoutClosingLine(getChildren(lastBlock) ?? []);
  const [title, ...rest] = more.length ? getChildren(first) ?? [] : lastChildren;
  if (getNodeType(title) !== 'link') return null;
  const [lead, ...tail] = rest;
  const text = isRecord(lead) && lead.type === 'text' && typeof lead.value === 'string'
    ? [{ ...lead, value: lead.value.replace(/^\s*:?\s*/, '') }, ...tail]
    : rest;
  const texts = [text, ...more.map(block => (block === lastBlock ? lastChildren : getChildren(block) ?? []))]
    .filter(children => children.some(child => !isRecord(child) || child.type !== 'text' || child.value !== ''));
  return {
    node: { type: 'listItem', spread: true, children: [title, ...texts].map((children, index) => ({ type: 'paragraph', children: index === 0 ? [children] : children })) },
    closed,
  };
}

/** The cards that start at children[start], and the index of their last node. Null leaves the text as it is written. */
function cards(children: unknown[], start: number): { node: UnknownRecord; end: number } | null {
  const list = children[start + 1];
  if (getNodeType(list) !== 'list' || (isRecord(list) && list.ordered === true)) return null;
  const items = (getChildren(list) ?? []).map(cardItem);
  if (items.length === 0 || items.includes(null)) return null;
  const closedInside = items.at(-1)?.closed === true;
  if (!closedInside && !isCodeGroupContainerEnd(children[start + 2])) return null;
  return {
    node: {
      type: 'docsCards',
      data: { hName: 'docscards' },
      children: [{ type: 'list', ordered: false, spread: true, children: items.map(item => item?.node) }],
    },
    end: start + (closedInside ? 1 : 2),
  };
}

/**
 * Turns the code group, code explorer, code snippet and cards containers into nodes. A code group:
 *
 * ::: code-group
 * ```bash [Bash]
 * ...
 * ```
 * ```yaml [Kubernetes]
 * ...
 * ```
 * :::
 *
 * Cards, each a link with a text:
 *
 * ::: cards
 * - [Get started](./start.md): Install it and open the first page.
 * - [Configure](./configure.md): Choose a port and a store.
 * :::
 */
export function remarkDirectives() {
  return (tree: unknown) => {
    const visit = (node: unknown) => {
      const children = getChildren(node);
      if (!children) return;
      const nextChildren: unknown[] = [];

      for (let i = 0; i < children.length; i++) {
        const child = children[i];

        // ::: cards - a list of links shown as cards
        const cardsMatch = isCardsStart(child) ? cards(children, i) : null;
        if (cardsMatch) {
          nextChildren.push(cardsMatch.node);
          i = cardsMatch.end;
          continue;
        }

        // ::: code-snippet <github-url> ... ::: - single-file GitHub embed
        const snippetMatch = isCodeSnippetStart(child);
        if (snippetMatch) {
          if (snippetMatch.selfClosed) {
            nextChildren.push({ type: 'codeSnippet', url: snippetMatch.url });
            continue;
          }
          let j = i + 1;
          while (j < children.length && !isCodeGroupContainerEnd(children[j])) {
            j++;
          }
          if (j < children.length) {
            nextChildren.push({ type: 'codeSnippet', url: snippetMatch.url });
            i = j;
            continue;
          }
        }

        // ::: code-explorer <path> ... ::: - must be checked before code-group (same closer)
        const explorerMatch = isCodeExplorerStart(child);
        if (explorerMatch) {
          if (explorerMatch.selfClosed) {
            // Opening and closing ::: were in the same paragraph (no blank line between them)
            nextChildren.push({ type: 'codeExplorer', path: explorerMatch.path, defaultFile: explorerMatch.defaultFile });
            continue;
          }
          let j = i + 1;
          while (j < children.length && !isCodeGroupContainerEnd(children[j])) {
            j++;
          }
          if (j < children.length) {
            nextChildren.push({ type: 'codeExplorer', path: explorerMatch.path, defaultFile: explorerMatch.defaultFile });
            i = j; // skip through the closing :::
            continue;
          }
        }

        // Preferred authoring syntax: ::: code-group ... :::
        if (isCodeGroupContainerStart(child)) {
          const items: CodeGroupItem[] = [];
          let j = i + 1;
          let foundEnd = false;
          let valid = true;

          while (j < children.length) {
            const n = children[j];

            if (isCodeGroupContainerEnd(n)) {
              foundEnd = true;
              break;
            }

            if (isCodeNode(n)) {
              const langRaw = n.lang;
              const metaRaw = n.meta;
              const valueRaw = n.value;

              const lang =
                typeof langRaw === 'string' && langRaw.trim()
                  ? langRaw.trim()
                  : 'text';
              const meta = typeof metaRaw === 'string' ? metaRaw.trim() : '';
              const labelMatch = meta.match(/^\[(.+)\]$/);
              const label = (labelMatch?.[1] || meta || lang).trim();
              const value = typeof valueRaw === 'string' ? valueRaw : '';
              items.push({ lang, label, value });
            } else {
              // If container contains non-code content, don't transform (avoid swallowing content).
              valid = false;
              break;
            }

            j++;
          }

          if (valid && foundEnd && items.length >= 2) {
            nextChildren.push({ type: 'codeGroup', items });
            i = j; // skip everything through the closing :::
            continue;
          }
        }

        nextChildren.push(child);
      }

      if (isRecord(node)) {
        node.children = nextChildren;
      }
      for (const c of nextChildren) visit(c);
    };

    visit(tree);
  };
}

/**
 * Carries the style word of a folder structure, as in `tree quiet`, to the rendered code element. It
 * travels as a language class, which survives both the raw HTML step and the sanitizer.
 */
export function remarkFileTreeStyle() {
  const visit = (node: unknown) => {
    if (!isRecord(node)) return;
    if (isCodeNode(node) && typeof node.lang === 'string' && /^(?:text|tree|filetree)$/.test(node.lang)) {
      const style = /(?:^|\s)(explorer|quiet)(?:\s|$)/.exec(typeof node.meta === 'string' ? node.meta : '')?.[1];
      if (style) node.data = { hProperties: { className: [`language-${node.lang}`, `language-tree-${style}`] } };
    }
    if (Array.isArray(node.children)) node.children.forEach(visit);
  };
  return visit;
}

export function codeGroupToHast(node: unknown) {
  const n = node as { items?: CodeGroupItem[] };
  return {
    type: 'element',
    tagName: 'codegroup',
    properties: {
      'data-code-group-items': JSON.stringify(n.items || []),
    },
    children: [],
  };
}

export function codeExplorerToHast(node: unknown) {
  const n = node as { path?: string; defaultFile?: string };
  return {
    type: 'element',
    tagName: 'codeexplorer',
    properties: {
      'data-path': n.path ?? '',
      'data-default': n.defaultFile ?? '',
    },
    children: [],
  };
}

export function codeSnippetToHast(node: unknown) {
  const n = node as { url?: string };
  return {
    type: 'element',
    tagName: 'codesnippet',
    properties: {
      'data-url': n.url ?? '',
    },
    children: [],
  };
}

/** The items of a code group element. Raw HTML can carry the element, so anything that is not text is dropped. */
export function codeGroupItems(json: unknown): CodeGroupItem[] {
  if (typeof json !== 'string') return [];
  try {
    const parsed: unknown = JSON.parse(json);
    if (!Array.isArray(parsed)) return [];
    const text = (value: unknown) => (typeof value === 'string' ? value : '');
    return parsed.filter(isRecord).map(item => ({ lang: text(item.lang), label: text(item.label), value: text(item.value) }));
  } catch { return []; }
}
