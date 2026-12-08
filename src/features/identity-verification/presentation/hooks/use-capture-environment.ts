import { useEffect, useState } from "react";
import {
  type CaptureEnvironment,
  detectCaptureEnvironment,
} from "../../domain/capture-environment";

// El hook es quien lee `navigator`; la regla de decisión vive en el dominio.
// Devuelve null hasta saberlo (el servidor no tiene navigator): así no se pinta
// una pantalla equivocada durante la hidratación.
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
