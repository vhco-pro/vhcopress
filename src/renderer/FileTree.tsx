// Copyright 2027 VH & Co BV. Licensed under the Apache License, Version 2.0.
import { ChevronRight, ChevronsDownUp, ChevronsUpDown, File, Folder, FolderOpen } from 'lucide-react';
import { Fragment, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { DocsCodeCopyButton } from './DocsCodeBlock.tsx';
import { useDocsEnvironment, type DocsFileTreeStyle } from './DocsEnvironment.tsx';
import type { FileTreeEntry } from './fileTree.ts';
import { getFileTypeIcon } from './fileTypeIcons.ts';

function Icon({ src, fallback: Fallback, className }: { src: string | null; fallback: typeof File; className?: string }) {
  const { assetUrl } = useDocsEnvironment();
  return src ? <img src={assetUrl(src)} alt="" width={18} height={18} className={className} /> : <Fallback aria-hidden="true" className={className} />;
}

function EntryIcon({ entry }: { entry: FileTreeEntry }) {
  const { fileIcons } = useDocsEnvironment();
  if (!entry.folder) return <span className="docs-file-tree-icon"><Icon src={getFileTypeIcon(fileIcons, entry.name)} fallback={File} /></span>;
  // A folder that can close carries both pictures, and CSS shows the one that fits.
  return (
    <span className="docs-file-tree-icon">
      <Icon src={fileIcons ? `${fileIcons}/folder-blue.svg` : null} fallback={Folder} className={entry.children.length ? 'docs-file-tree-closed' : undefined} />
      {entry.children.length > 0 && <Icon src={fileIcons ? `${fileIcons}/folder-blue-open.svg` : null} fallback={FolderOpen} className="docs-file-tree-open" />}
      <span className="docs-file-tree-sr">Folder </span>
    </span>
  );
}

/** Lets a long name continue on the next line after a dot, hyphen or underscore instead of mid-word. */
function BreakableName({ name }: { name: string }) {
  return name.split(/(?<=\w[._-])/).map((part, index) => <Fragment key={index}>{index > 0 && <wbr />}{part}</Fragment>);
}

function EntryText({ entry }: { entry: FileTreeEntry }) {
  return (
    <span className="docs-file-tree-text">
      <span className="docs-file-tree-name" data-folder={entry.folder || undefined}><BreakableName name={entry.name} />{entry.folder && '/'}</span>
      {entry.comment && <> <span className="docs-file-tree-comment">{entry.comment}</span></>}
    </span>
  );
}

/** With `onToggle`, folders open and close. */
function EntryList({ entries, level, onToggle }: { entries: FileTreeEntry[]; level: number; onToggle?: () => void }): ReactNode {
  return (
    // Safari drops the meaning of a list without markers, and not every reader derives its depth.
    <ul role="list" style={{ '--docs-file-tree-depth': level - 1 } as CSSProperties}>
      {entries.map((entry, index) => {
        const row = <><EntryIcon entry={entry} /><EntryText entry={entry} /></>;
        const children = entry.children.length > 0 && <EntryList entries={entry.children} level={level + 1} onToggle={onToggle} />;
        return (
          <li key={index} role="listitem" aria-level={level}>
            {onToggle && children
              ? <details open onToggle={onToggle}><summary className="docs-file-tree-row"><ChevronRight className="docs-file-tree-chevron" aria-hidden="true" />{row}</summary>{children}</details>
              : <><div className="docs-file-tree-row">{onToggle && <span className="docs-file-tree-chevron" />}{row}</div>{children}</>}
          </li>
        );
      })}
    </ul>
  );
}

interface FileTreeProps {
  entries: FileTreeEntry[];
  style: DocsFileTreeStyle;
  copied?: boolean;
  onCopy?: () => void | Promise<void>;
  showCopyLabel?: boolean;
}

/** A folder structure. `explorer` has the frame of a code block and folders that close; `quiet` has neither. */
export function FileTree({ entries, style, ...copy }: FileTreeProps) {
  const body = useRef<HTMLDivElement>(null);
  const [allOpen, setAllOpen] = useState(true);
  const pendingCheck = useRef(0);

  const toggleAll = () => {
    for (const folder of body.current?.querySelectorAll('details') ?? []) folder.open = !allOpen;
    setAllOpen(!allOpen);
  };
  // Every folder reports its own change, so a click on the button for all of them leads to one check.
  const checkAllOpen = () => {
    cancelAnimationFrame(pendingCheck.current);
    pendingCheck.current = requestAnimationFrame(() => {
      if (body.current) setAllOpen(!body.current.querySelector('details:not([open])'));
    });
  };

  const root = entries.length === 1 ? entries[0] : undefined;
  const label = root ? `Folder structure of ${root.name}` : 'Folder structure';
  const copyButton = <DocsCodeCopyButton label="Copy tree" className="docs-code-copy" {...copy} />;

  if (style === 'quiet') {
    return (
      <div className="docs-file-tree" data-style="quiet" role="group" aria-label={label}>
        {copyButton}
        <EntryList entries={entries} level={1} />
      </div>
    );
  }

  // A single root names the frame, and the list starts with what it holds.
  const items = root?.children.length ? root.children : entries;
  const title = items === entries ? undefined : root;
  const Toggle = allOpen ? ChevronsDownUp : ChevronsUpDown;
  const toggleLabel = allOpen ? 'Close all folders' : 'Open all folders';
  return (
    <div className="docs-file-tree" data-style="explorer" role="group" aria-label={label}>
      <div className="docs-code-header">
        {title
          ? <span className="docs-file-tree-title"><EntryIcon entry={title} /><EntryText entry={title} /></span>
          : <span className="docs-code-dots" aria-hidden="true"><span /><span /><span /></span>}
        <span className="docs-file-tree-actions">
          {items.some(entry => entry.children.length > 0) && (
            <button type="button" className="docs-code-copy" title={toggleLabel} aria-label={toggleLabel} onClick={toggleAll}>
              <Toggle aria-hidden="true" />
            </button>
          )}
          {copyButton}
        </span>
      </div>
      <div className="docs-file-tree-body" ref={body}>
        <EntryList entries={items} level={1} onToggle={checkAllOpen} />
      </div>
    </div>
  );
}
