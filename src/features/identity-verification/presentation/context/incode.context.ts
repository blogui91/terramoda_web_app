"use client";

import { createContext } from "react";

import type { VerificationSession } from "../../domain/entities/verification-session";

export type IncodeStatus =
  | "idle"
  | "initializing"
  | "ready"
  | "activating"
  | "active"
  | "error";

export interface IncodeContextValue {
  status: IncodeStatus;

  isReady: boolean;

  error: string | null;

  initialize: () => Promise<void>;

  createSession: (signal?: AbortSignal) => Promise<VerificationSession>;

  activateSession: (token: string) => Promise<void>;
}

export const IncodeContext = createContext<IncodeContextValue | null>(null);
