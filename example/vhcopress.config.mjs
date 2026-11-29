// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.
export default {
  root: 'docs',
  output: 'public',
  filter: path => !path.endsWith('-draft.md'),
  redirects: 'redirects.json',
};
