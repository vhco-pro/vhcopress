// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { DocsRepository } from '../../src/viewer/DocsRepository.tsx';

afterEach(cleanup);

it('shows supplied repository metadata, including a real zero count', () => {
  render(<DocsRepository repository={{ url: 'https://github.com/owner/project', version: 'v1.2.3', stars: 17, forks: 0 }} card />);
  expect(screen.getByRole('link', { name: 'owner/project on GitHub' })).toHaveAttribute('href', 'https://github.com/owner/project');
  expect(screen.getByText('v1.2.3')).toBeVisible();
  expect(screen.getByLabelText('17 stars')).toBeVisible();
  expect(screen.getByLabelText('0 forks')).toBeVisible();
});

it('does not present unknown or invalid statistics as zero', () => {
  const { container } = render(<DocsRepository repository={{ url: 'https://github.com/owner/project', stars: Number.NaN, forks: -1 }} />);
  expect(screen.getByText('owner/project')).toBeVisible();
  expect(container.querySelector('.docs-repository-facts')).toBeEmptyDOMElement();
});
