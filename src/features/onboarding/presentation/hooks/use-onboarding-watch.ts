import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  type WatchEvent,
  WatchOnboardingProgressUseCase,
} from "../../application/use-cases/watch-onboarding-progress.use-case";
import type { VerificationStatus } from "../../domain/onboarding-session";
import { onboardingProgressSource } from "../../infrastructure/api/capture.api";

const POLL_INTERVAL_MS = 3000;
const MAX_WAIT_MS = 15 * 60 * 1000;

export interface OnboardingWatch {
  readonly verificationStatus: VerificationStatus | null;
  readonly connectionLost: boolean;
  readonly timedOut: boolean;
}

// Pantalla de espera de escritorio: vigila el avance y, cuando la captura termina
// (o la liga deja de servir), manda a /onboarding, que decide la pantalla que toca.
export function useOnboardingWatch(): OnboardingWatch {
  const router = useRouter();
  const [state, setState] = useState<OnboardingWatch>({
    verificationStatus: null,
    connectionLost: false,
    timedOut: false,
  });

  useEffect(() => {
    const controller = new AbortController();

    function handle(event: WatchEvent) {
      switch (event.kind) {
        case "progress":
          setState({
            verificationStatus: event.progress.verificationStatus,
            connectionLost: false,
            timedOut: false,
          });
          break;
        case "connection-lost":
          setState((current) => ({ ...current, connectionLost: true }));
          break;
        case "timed-out":
          setState((current) => ({ ...current, timedOut: true }));
          break;
        case "left-capture":
        case "gone":
          router.replace("/onboarding");
          break;
      }
    }

    void new WatchOnboardingProgressUseCase(onboardingProgressSource).execute(
      { intervalMs: POLL_INTERVAL_MS, maxMs: MAX_WAIT_MS },
      handle,
      controller.signal,
    );

    return () => controller.abort();
  }, [router]);

  return state;
}
