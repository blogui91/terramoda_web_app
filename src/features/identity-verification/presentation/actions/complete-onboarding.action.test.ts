import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { OnboardingRepositoryError } from "../../application/errors/onboarding-repository.error";

class RedirectSignal extends Error {
  constructor(readonly location: string) {
    super(`REDIRECT:${location}`);
  }
}

const composition = vi.hoisted(() => ({
  createCompleteOnboardingUseCase: vi.fn(),
}));

vi.mock("../../composition.server", () => composition);
vi.mock("next/navigation", () => ({
  redirect: (location: string): never => {
    throw new RedirectSignal(location);
  },
}));

import { completeOnboardingAction } from "./complete-onboarding.action";

const VALID_FORM = {
  email: "Maria@Example.com",
  rfc: "lorm900101ab1",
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

function form(override: Record<string, string> = {}): FormData {
  const data = new FormData();

  for (const [name, value] of Object.entries({ ...VALID_FORM, ...override })) {
    data.set(name, value);
  }

  return data;
}

function outcome(value: unknown) {
  const execute = vi.fn().mockResolvedValue(value);

  composition.createCompleteOnboardingUseCase.mockReturnValue({ execute });

  return execute;
}

async function redirectOf(promise: Promise<unknown>): Promise<string> {
  const error = await promise.then(
    () => {
      throw new Error("Se esperaba una redirección");
    },
    (e: unknown) => e,
  );

  if (!(error instanceof RedirectSignal)) throw error;

  return error.location;
}

beforeEach(() => {
  composition.createCompleteOnboardingUseCase.mockReset();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("completeOnboardingAction", () => {
  describe("validación local", () => {
    it("devuelve los errores por campo y conserva lo escrito, sin contraseñas, sin llamar a Core", async () => {
      const result = await completeOnboardingAction(
        null,
        form({ rfc: "mal", password: "corta", confirmPassword: "corta" }),
      );

      expect(result.kind).toBe("invalid-input");

      if (result.kind !== "invalid-input") throw new Error("tipo inesperado");

      expect(result.fieldErrors.rfc).toBeDefined();
      expect(result.fieldErrors.password).toBeDefined();
      expect(result.values.email).toBe("Maria@Example.com");
      expect(result.values.rfc).toBe("mal");
      expect(JSON.stringify(result)).not.toContain("corta");
      expect(result).not.toHaveProperty("values.password");
      expect(
        composition.createCompleteOnboardingUseCase,
      ).not.toHaveBeenCalled();
    });

    it("trata los campos ausentes como vacíos en vez de fallar", async () => {
      const result = await completeOnboardingAction(null, new FormData());

      expect(result.kind).toBe("invalid-input");
      expect(
        composition.createCompleteOnboardingUseCase,
      ).not.toHaveBeenCalled();
    });

    it("ignora los valores que no son texto (archivos)", async () => {
      const data = form();

      data.set("rfc", new File(["x"], "x.txt"));

      const result = await completeOnboardingAction(null, data);

      expect(result.kind).toBe("invalid-input");
    });
  });

  describe("envío a Core", () => {
    it("manda los datos normalizados y la contraseña tal cual", async () => {
      const execute = outcome({ kind: "invalid-fields", fields: [] });

      await completeOnboardingAction(null, form());

      expect(execute).toHaveBeenCalledWith({
        data: {
          email: "maria@example.com",
          rfc: "LORM900101AB1",
          curp: "LORM900101MDFPZR09",
          bloodType: "O+",
          address: {
            street: "Av. Reforma",
            exteriorNumber: "100",
            interiorNumber: null,
            neighborhood: "Juárez",
            postalCode: "06600",
            municipality: "Cuauhtémoc",
            state: "CDMX",
          },
        },
        password: "Nueva-Clave#2026x",
      });
    });

    it("manda el número interior cuando existe", async () => {
      const execute = outcome({ kind: "invalid-fields", fields: [] });

      await completeOnboardingAction(null, form({ interiorNumber: " 4B " }));

      expect(execute.mock.calls[0]?.[0].data.address.interiorNumber).toBe("4B");
    });
  });

  describe("redirecciones", () => {
    it.each([
      [{ kind: "completed" }, "/login?notice=onboarding-completed"],
      [{ kind: "no-link" }, "/onboarding/invalid-link"],
      [{ kind: "not-found" }, "/onboarding/invalid-link"],
      [{ kind: "expired" }, "/onboarding/expired-link"],
      [{ kind: "capture-pending" }, "/onboarding"],
    ])("%j redirige a %s", async (value, path) => {
      outcome(value);

      await expect(
        redirectOf(completeOnboardingAction(null, form())),
      ).resolves.toBe(path);
    });
  });

  describe("resultados que vuelven al formulario", () => {
    it("invalid-fields marca los campos que Core señaló y conserva los valores", async () => {
      outcome({ kind: "invalid-fields", fields: ["rfc", "postalCode"] });

      const result = await completeOnboardingAction(null, form());

      expect(result).toMatchObject({
        kind: "invalid-input",
        fieldErrors: {
          rfc: ["Revisa este dato."],
          postalCode: ["Revisa este dato."],
        },
        values: { email: "Maria@Example.com" },
      });
    });

    it.each([
      ["email", "este correo"],
      ["rfc", "este RFC"],
      ["curp", "esta CURP"],
    ] as const)("duplicate de %s marca ese campo con un mensaje claro", async (field, label) => {
      outcome({ kind: "duplicate", field });

      const result = await completeOnboardingAction(null, form());

      expect(result).toMatchObject({
        kind: "invalid-input",
        fieldErrors: { [field]: [`Ya existe un registro con ${label}.`] },
      });
    });

    it.each([
      "password-rejected",
      "already-registered",
    ] as const)("%s devuelve su tipo y conserva los valores", async (kind) => {
      outcome({ kind });

      const result = await completeOnboardingAction(null, form());

      expect(result).toMatchObject({
        kind,
        values: { email: "Maria@Example.com" },
      });
    });

    it("ningún resultado devuelve las contraseñas", async () => {
      for (const kind of ["password-rejected", "already-registered"]) {
        outcome({ kind });

        const result = await completeOnboardingAction(null, form());

        expect(JSON.stringify(result)).not.toContain("Nueva-Clave");
      }
    });
  });

  describe("fallos del servicio", () => {
    it("devuelve unavailable, conserva los valores y registra sin datos sensibles", async () => {
      composition.createCompleteOnboardingUseCase.mockReturnValue({
        execute: vi
          .fn()
          .mockRejectedValue(new OnboardingRepositoryError("caído")),
      });

      const result = await completeOnboardingAction(null, form());

      expect(result).toMatchObject({
        kind: "unavailable",
        values: { email: "Maria@Example.com" },
      });
      expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain(
        "Nueva-Clave",
      );
    });

    it("no se traga los errores que no son del servicio", async () => {
      composition.createCompleteOnboardingUseCase.mockReturnValue({
        execute: vi.fn().mockRejectedValue(new TypeError("bug")),
      });

      await expect(completeOnboardingAction(null, form())).rejects.toThrow(
        "bug",
      );
    });
  });
});
