// Orden en el que mostramos los pasos del flujo de Incode. Es el nuestro, no el
// del dashboard: lo que no esté en esta lista pasa al final, en el orden que traiga.
export const STEP_ORDER = ["SELFIE", "ID", "PHONE", "EMAIL", "SIGNATURE"];

// Pasos del flujo de Incode que no mostramos porque los resuelve otra pantalla
// nuestra (el consentimiento del aviso de privacidad vive en Core).
export const HIDDEN_STEPS = ["COMBINED_CONSENT"];

export function arrangeFlowModules<T extends { key: string }>(
  modules: readonly T[],
): T[] {
  const rank = (key: string) => {
    const index = STEP_ORDER.indexOf(key);
    return index === -1 ? STEP_ORDER.length : index;
  };

  return modules
    .filter((module) => !HIDDEN_STEPS.includes(module.key))
    .map((module, position) => ({ module, position }))
    .sort(
      (a, b) =>
        rank(a.module.key) - rank(b.module.key) || a.position - b.position,
    )
    .map(({ module }) => module);
}
