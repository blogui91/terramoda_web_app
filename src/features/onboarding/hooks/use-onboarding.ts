import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { AdditionalDataValues } from "../schemas/additional-data.schema";
import {
  completeOnboarding,
  finishCapture,
  getSession,
  startCapture,
} from "../services/onboarding.service";

const sessionKey = (token: string) => ["onboarding-session", token] as const;

// Dice en qué paso va el empleado. Los errores (liga inválida/vencida) no se reintentan.
export function useOnboardingSession(token: string) {
  return useQuery({
    queryKey: sessionKey(token),
    queryFn: () => getSession(token),
    retry: false,
    refetchOnWindowFocus: false,
  });
}

// Pide al backend la sesión del SDK de Incode.
export function useStartCapture(token: string) {
  return useMutation({ mutationFn: () => startCapture(token) });
}

// Avisa que el SDK terminó y vuelve a consultar el paso (pasa a "datos adicionales").
export function useFinishCapture(token: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (interviewId: string) => finishCapture(token, interviewId),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: sessionKey(token) }),
  });
}

export function useCompleteOnboarding(token: string) {
  return useMutation({
    mutationFn: (values: AdditionalDataValues) =>
      completeOnboarding(token, values),
  });
}

// Para refrescar el paso desde un componente (p. ej. si el backend dice que falta la captura).
export function useRefreshSession(token: string) {
  const queryClient = useQueryClient();

  return () => queryClient.invalidateQueries({ queryKey: sessionKey(token) });
}
