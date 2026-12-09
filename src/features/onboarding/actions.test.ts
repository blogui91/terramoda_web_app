import { beforeEach, describe, expect, it, vi } from "vitest";

const acceptConsent = vi.fn();
const completeOnboarding = vi.fn();
const readLinkToken = vi.fn();
const clearLinkToken = vi.fn();

class Redirect extends Error {
  constructor(readonly path: string) {
    super(path);
  }
}

vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Redirect(path);
  },
}));
vi.mock("./server/core", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./server/core")>()),
  acceptConsent,
  completeOnboarding,
}));
vi.mock("./server/link-cookie", () => ({ readLinkToken, clearLinkToken }));

const { acceptConsentAction, completeOnboardingAction } = await import(
  "./actions"
);

const accepted = () => {
  const data = new FormData();

  data.set("accepted", "on");

  return data;
};

beforeEach(() => {
  for (const fn of [
    acceptConsent,
    completeOnboarding,
    readLinkToken,
    clearLinkToken,
  ]) {
    fn.mockReset();
  }
  readLinkToken.mockResolvedValue("tok");
});

describe("acceptConsentAction", () => {
  it("sin la casilla marcada no llama a Core", async () => {
    expect(await acceptConsentAction(null, new FormData())).toEqual({
      kind: "not-accepted",
    });
    expect(acceptConsent).not.toHaveBeenCalled();
  });

  it("al aceptar, avisa a Core con el token de la cookie y vuelve a /onboarding", async () => {
    acceptConsent.mockResolvedValue({ ok: true, data: {} });

    await expect(acceptConsentAction(null, accepted())).rejects.toMatchObject({
      path: "/onboarding",
    });
    expect(acceptConsent).toHaveBeenCalledWith("tok");
  });

  it("sin cookie va a liga inválida", async () => {
    readLinkToken.mockResolvedValue(null);

    await expect(acceptConsentAction(null, accepted())).rejects.toMatchObject({
      path: "/onboarding/invalid-link",
    });
  });

  it("liga vencida va a expired-link", async () => {
    acceptConsent.mockResolvedValue({ ok: false, status: 410, problem: {} });

    await expect(acceptConsentAction(null, accepted())).rejects.toMatchObject({
      path: "/onboarding/expired-link",
    });
  });

  it("409 (ya aceptó) deja que /onboarding decida", async () => {
    acceptConsent.mockResolvedValue({ ok: false, status: 409, problem: {} });

    await expect(acceptConsentAction(null, accepted())).rejects.toMatchObject({
      path: "/onboarding",
    });
  });

  it("si Core falla avisa que no está disponible", async () => {
    acceptConsent.mockResolvedValue({ ok: false, status: 0, problem: {} });

    expect(await acceptConsentAction(null, accepted())).toEqual({
      kind: "unavailable",
    });
  });
});

describe("completeOnboardingAction", () => {
  const input = {
    email: "maria@example.com",
    rfc: "LORM900101AB1",
    curp: "LORM900101MDFPZR09",
    bloodType: "O+",
    street: "Av. Reforma",
    exteriorNumber: "100",
    interiorNumber: "",
    neighborhood: "Juárez",
    postalCode: "06600",
    municipality: "Cuauhtémoc",
    state: "CDMX",
    password: "Nueva-Clave#2026x",
    confirmPassword: "Nueva-Clave#2026x",
  };

  it("rechaza datos inválidos sin llamar a Core", async () => {
    expect(
      await completeOnboardingAction({ ...input, rfc: "mal" }),
    ).toMatchObject({ kind: "message" });
    expect(completeOnboarding).not.toHaveBeenCalled();
  });

  it("al crear la cuenta borra la cookie", async () => {
    completeOnboarding.mockResolvedValue({ ok: true, data: {} });

    expect(await completeOnboardingAction(input)).toEqual({ kind: "done" });
    expect(clearLinkToken).toHaveBeenCalled();
  });

  it("un correo duplicado marca el campo email", async () => {
    completeOnboarding.mockResolvedValue({
      ok: false,
      status: 409,
      problem: { field: "email" },
    });

    expect(await completeOnboardingAction(input)).toEqual({
      kind: "field-errors",
      errors: { email: "Ya existe un registro con este dato." },
    });
  });

  it("409 con next_step capture regresa a /onboarding", async () => {
    completeOnboarding.mockResolvedValue({
      ok: false,
      status: 409,
      problem: { next_step: "capture" },
    });

    expect(await completeOnboardingAction(input)).toEqual({ kind: "restart" });
  });

  it("400 de campos faltantes marca esos campos", async () => {
    completeOnboarding.mockResolvedValue({
      ok: false,
      status: 400,
      problem: { missing_fields: ["rfc"] },
    });

    expect(await completeOnboardingAction(input)).toEqual({
      kind: "field-errors",
      errors: { rfc: "Revisa este dato." },
    });
  });

  it("Core caído muestra servicio no disponible", async () => {
    completeOnboarding.mockResolvedValue({ ok: false, status: 0, problem: {} });

    expect(await completeOnboardingAction(input)).toMatchObject({
      kind: "message",
    });
  });
});
