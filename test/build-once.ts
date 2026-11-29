// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.
import { execFileSync } from 'node:child_process';

/** The package and command tests read the built files, so one build precedes them all. */
export default function setup(): void {
  execFileSync('npm', ['run', '-s', 'build'], { stdio: 'inherit' });
}
