// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { MarkdownRenderer } from '../../src/renderer/MarkdownRenderer.tsx';

describe('overview context links', () => {
  it('preserves external Markdown URLs and resolves internal fragments without .md', () => {
    render(<MarkdownRenderer docPath="user-guides/vcs" isDirectoryPage content={'[Policy](https://github.com/vhco-pro/.github/blob/main/SECURITY.md)\n\n[Setup](./azure-devops.md#terraform-setup-declarative)\n\n[Authentication](../authentication/README.md#verify-browser-sign-in)'} />);
    expect(screen.getByRole('link', { name: 'Policy' })).toHaveAttribute('href', 'https://github.com/vhco-pro/.github/blob/main/SECURITY.md');
    expect(screen.getByRole('link', { name: 'Setup' })).toHaveAttribute('href', '/docs/user-guides/vcs/azure-devops#terraform-setup-declarative');
    expect(screen.getByRole('link', { name: 'Authentication' })).toHaveAttribute('href', '/docs/user-guides/authentication#verify-browser-sign-in');
  });
});
