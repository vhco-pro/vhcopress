// Copyright 2025 VH & Co BV. Licensed under the Apache License, Version 2.0.
import { useEffect, type EffectCallback } from 'react';

/** Runs an effect once on mount, with optional cleanup on unmount. */
export function useMountEffect(effect: EffectCallback): void {
  // eslint-disable-next-line react-hooks/exhaustive-deps -- once on mount is the contract
  useEffect(effect, []);
}
