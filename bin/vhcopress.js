#!/usr/bin/env node
// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.
import process from 'node:process';
import { run } from '../dist/build/cli.js';

process.exitCode = await run(process.argv.slice(2));
