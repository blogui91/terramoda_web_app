'use client';

import { createContext } from 'react';

export type IncodeStatus =
  | 'idle'
  | 'initializing'
  | 'ready'
  | 'activating'
  | 'active'
  | 'error';

export interface IncodeContextValue {
  status: IncodeStatus;

  isReady: boolean;

  error: string | null;

  initialize: () => Promise<void>;

  activateSession: (
    token: string
  ) => Promise<void>;
}

export const IncodeContext =
  createContext<IncodeContextValue | null>(null);
