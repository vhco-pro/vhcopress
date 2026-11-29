// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.
import type { ReactNode } from 'react';
import type { CalloutType } from './CalloutBox.tsx';

interface ParsedCallout {
  type: CalloutType | null;
  title?: string;
  content: ReactNode;
}

// Parse callout from blockquote children
// Matches patterns like: > [!NOTE], > [!WARNING], etc.
export function parseCallout(children: ReactNode): ParsedCallout {
  // Simple recursive text extractor - handle React elements properly
  const getText = (node: ReactNode): string => {
    if (node == null) return '';
    if (typeof node === 'string') return node;
    if (typeof node === 'number') return String(node);
    if (typeof node === 'boolean') return '';
    if (Array.isArray(node)) {
      return node.map(getText).join('');
    }
    if (typeof node === 'object' && 'props' in node) {
      const props = node.props as { children?: ReactNode };
      if (props.children) {
        return getText(props.children);
      }
    }
    return '';
  };

  // Must be array of children (paragraphs)
  if (!Array.isArray(children) || children.length === 0) {
    return { type: null, content: children };
  }

  // Type assertion: children is ReactNode[]
  const childrenArray = children as ReactNode[];

  // Check all children to find the one with [!NOTE] marker
  let markerChildIndex = -1;
  let markerText = '';
  
  for (let i = 0; i < childrenArray.length; i++) {
    const childText = getText(childrenArray[i]).trim();
    if (childText.includes('[!')) {
      markerChildIndex = i;
      markerText = childText;
      break;
    }
  }
  
  // If no marker found, return regular blockquote
  if (markerChildIndex === -1) {
    return { type: null, content: children };
  }
  
  // Match [!TYPE] - extract type
  const typeMatch = markerText.match(/\[!(\w+)\]/);
  
  if (!typeMatch?.[1]) {
    return { type: null, content: children };
  }

  const type = typeMatch[1].toLowerCase();
  const validTypes: CalloutType[] = ['note', 'tip', 'important', 'warning', 'caution'];
  
  if (!validTypes.includes(type as CalloutType)) {
    return { type: null, content: children };
  }

  // Title is ONLY text immediately after [!TYPE] on the SAME line
  const lines = markerText.split('\n');
  const firstLine = lines[0] || '';
  const titleMatch = firstLine.match(/\[!(\w+)\]\s+(.+)$/);
  const title = titleMatch?.[2]?.trim() || undefined;

  // Content extraction: marker child contains [!NOTE] + content (separated by newline)
  // Extract content after [!NOTE] from markerText
  const contentAfterMarker = markerText.replace(/\[!(\w+)\]\s*/, '').trim();
  
  // Get subsequent children (after marker child)
  const subsequentChildren = childrenArray.slice(markerChildIndex + 1);
  
  // The marker child (children[markerChildIndex]) is a React element that contains both [!NOTE] and content
  // We need to filter the [!NOTE] part from it but keep the content (which has markdown formatting)
  // Since react-markdown already parsed it, the content is in React element form (with <strong>, <code>, etc.)
  
  // Try to filter the marker child's children to remove [!NOTE] text node but preserve content
  const markerChild = childrenArray[markerChildIndex];
  let filteredMarkerChild: ReactNode | null = null;
  
  if (contentAfterMarker && markerChild && typeof markerChild === 'object' && 'props' in markerChild) {
    // Type guard for React element with props
    const markerChildWithProps = markerChild as { props: { children?: ReactNode } };
    // Try to extract children from marker child and filter out [!NOTE]
    const markerProps = markerChildWithProps.props;
    if (markerProps.children) {
      // Filter children - remove [!NOTE] marker but keep all content after it
      const filterMarkerFromChildren = (node: ReactNode): ReactNode | null => {
        if (typeof node === 'string') {
          // If string contains [!NOTE], extract content after it
          // Match [!TYPE] and capture everything after it, even if content starts immediately (e.g., [!IMPORTANT]**)
          // The pattern allows for optional whitespace/newline but will capture content that starts immediately
          const markerMatch = node.match(/\[!(\w+)\](.*)/s);
          if (markerMatch && markerMatch[2] !== undefined) {
            // When the marker line also carries a title (same-line title rendered as
            // the heading), drop the entire first line so it isn't repeated in the
            // body; otherwise just strip the [!TYPE] marker. The latter handles
            // cases like [!IMPORTANT]** or [!IMPORTANT] ** or [!IMPORTANT]\n**.
            const afterMarker = title
              ? markerMatch[2].replace(/^[^\n]*(?:\r?\n|$)/, '').trimStart()
              : markerMatch[2].replace(/^\s*(?:\n|\r\n?)?/, '').trimStart();
            return afterMarker || null;
          }
          // If string doesn't contain [!NOTE] marker, keep it
          return node;
        }
        if (Array.isArray(node)) {
          const filtered = node.map(filterMarkerFromChildren).filter(item => item !== null && item !== '');
          return filtered.length > 0 ? filtered : null;
        }
        if (node && typeof node === 'object' && 'props' in node) {
          const props = node.props as { children?: ReactNode };
          const filteredChildren = filterMarkerFromChildren(props.children || '');
          if (filteredChildren === null || filteredChildren === '') return null;
          return { ...node, props: { ...props, children: filteredChildren } };
        }
        return node;
      };
      
      filteredMarkerChild = filterMarkerFromChildren(markerProps.children);
      if (filteredMarkerChild && filteredMarkerChild !== '') {
        filteredMarkerChild = { ...markerChildWithProps, props: { ...markerProps, children: filteredMarkerChild } } as ReactNode;
      }
    }
  }
  
  // Build content array
  const content: ReactNode[] = [];
  if (filteredMarkerChild) {
    content.push(filteredMarkerChild);
  }
  // Add subsequent non-whitespace children
  subsequentChildren.forEach(child => {
    const childNode = child;
    const text = getText(childNode).trim();
    if (text.length > 0) {
      content.push(childNode);
    }
  });

  return {
    type: type as CalloutType,
    title,
    content: content.length > 0 ? content : null,
  };
}
