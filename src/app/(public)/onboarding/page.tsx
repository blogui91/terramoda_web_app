import {
  loadSession,
  pathForStep,
} from "@terramoda/features/onboarding/server/session";
import { redirect } from "next/navigation";

// "/onboarding" no muestra nada: pregunta a Core en qué paso va el empleado
// y lo manda a esa pantalla (o a la de liga inválida / vencida / no disponible).
export default async function OnboardingPage() {
  const session = await loadSession();

  redirect(pathForStep(session.nextStep));
}
