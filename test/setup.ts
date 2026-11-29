// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.
import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

afterEach(() => { cleanup(); vi.clearAllMocks(); });
