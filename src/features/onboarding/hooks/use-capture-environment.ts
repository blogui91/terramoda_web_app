import { useEffect, useState } from "react";
import {
  type CaptureEnvironment,
  detectCaptureEnvironment,
} from "../lib/capture-environment";

// null mientras no sabemos (el servidor no tiene navigator): evita un parpadeo
// de pantalla equivocada al hidratar.
export function useCaptureEnvironment(): CaptureEnvironment | null {
  const [environment, setEnvironment] = useState<CaptureEnvironment | null>(
    null,
  );

  useEffect(() => {
    setEnvironment(
      detectCaptureEnvironment({
        userAgent: navigator.userAgent,
        maxTouchPoints: navigator.maxTouchPoints,
      }),
    );
  }, []);

  return environment;
}
