import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { OnboardingRepositoryError } from "../../application/errors/onboarding-repository.error";
import { TerramodaCoreOnboardingRepository } from "./terramoda-core-onboarding.repository";

const fetchMock = vi.fn<typeof fetch>();

const BASE = "http://127.0.0.1:4020";
const TOKEN = "demo-valid-001";

const coreBody = {
  link_status: "valid",
  expires_at: "2026-12-10T00:00:00.000Z",
  employee: {
    full_name: "Beatriz Pinzón Solano",
    phone_masked: "+52******0001",
  },
  onboarding_status: "pending",
  next_step: "capture",
  verification_status: "pending",
  missing_fields: ["email", "rfc", "curp", "blood_type", "address"],
};

function reply(status: number, body?: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
  });
}

function lastRequest() {
  const [url, init] = fetchMock.mock.calls.at(-1) ?? [];

  return {
    url: String(url),
    method: init?.method,
    headers: new Headers(init?.headers),
    body: init?.body,
    cache: init?.cache,
    hasTimeout: init?.signal instanceof AbortSignal,
  };
}

async function failureOf(promise: Promise<unknown>): Promise<Error> {
  const error = await promise.then(
    () => {
      throw new Error("Se esperaba un error");
    },
    (e: unknown) => e,
  );

  if (!(error instanceof Error)) throw new Error("El error no es un Error");

  return error;
}

describe("TerramodaCoreOnboardingRepository", () => {
  const repository = new TerramodaCoreOnboardingRepository();

  describe("acceptConsent", () => {
    beforeEach(() => {
      vi.stubEnv("TERRAMODA_CORE_URL", BASE);
      vi.stubGlobal("fetch", fetchMock);
      fetchMock.mockReset();
    });

    afterEach(() => {
      vi.unstubAllEnvs();
      vi.unstubAllGlobals();
    });

    it("hace un POST con el token a onboarding/consent", async () => {
      fetchMock.mockResolvedValue(reply(200, {}));

      await repository.acceptConsent(TOKEN);
      const request = lastRequest();

      expect(request.url).toBe(`${BASE}/api/v1/onboarding/consent`);
      expect(request.method).toBe("POST");
      expect(JSON.parse(String(request.body))).toEqual({ token: TOKEN });
    });

    it.each([
      [200, { kind: "accepted" }],
      [201, { kind: "accepted" }],
      [204, { kind: "accepted" }],
      [404, { kind: "not-found" }],
      [409, { kind: "conflict" }],
      [410, { kind: "expired" }],
    ])("traduce el %i a %j", async (status, expected) => {
      fetchMock.mockResolvedValue(
        status === 204 ? new Response(null, { status }) : reply(status, {}),
      );

      await expect(repository.acceptConsent(TOKEN)).resolves.toEqual(expected);
    });

    it.each([
      ["respuesta inesperada", () => reply(500)],
      ["fallo de red", () => Promise.reject(new TypeError("fetch failed"))],
    ])("falla con un error de la pasarela (%s) sin incluir el token", async (_name, respond) => {
      fetchMock.mockImplementation(async () => respond());

      const error = await failureOf(repository.acceptConsent(TOKEN));

      expect(error).toBeInstanceOf(OnboardingRepositoryError);
      expect(error.message).not.toContain(TOKEN);
    });
  });

  beforeEach(() => {
    vi.stubEnv("TERRAMODA_CORE_URL", BASE);
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockReset();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  describe("lookupLink", () => {
    it("devuelve la sesión traducida a nuestro dominio cuando la liga es válida", async () => {
      fetchMock.mockResolvedValue(reply(200, coreBody));

      await expect(repository.lookupLink(TOKEN)).resolves.toEqual({
        kind: "valid",
        session: {
          fullName: "Beatriz Pinzón Solano",
          organizationName: null,
          employeeNumber: null,
          nextStep: "capture",
          verificationStatus: "pending",
        },
      });
    });

    it("entiende el paso de consentimiento con la organización y el número de empleado", async () => {
      fetchMock.mockResolvedValue(
        reply(200, {
          ...coreBody,
          next_step: "consent",
          organization: { name: "Compañía SA de CV" },
          employee: {
            full_name: "Beatriz Pinzón Solano",
            employee_number: "00123",
          },
        }),
      );

      await expect(repository.lookupLink(TOKEN)).resolves.toEqual({
        kind: "valid",
        session: {
          fullName: "Beatriz Pinzón Solano",
          organizationName: "Compañía SA de CV",
          employeeNumber: "00123",
          nextStep: "consent",
          verificationStatus: "pending",
        },
      });
    });

    it("hace un GET a la ruta de sesión sin cuerpo, sin caché y con tiempo límite", async () => {
      fetchMock.mockResolvedValue(reply(200, coreBody));

      await repository.lookupLink(TOKEN);
      const request = lastRequest();

      expect(request.url).toBe(`${BASE}/api/v1/onboarding/session/${TOKEN}`);
      expect(request.method).toBe("GET");
      expect(request.headers.get("accept")).toBe("application/json");
      expect(request.body).toBeUndefined();
      expect(request.cache).toBe("no-store");
      expect(request.hasTimeout).toBe(true);
    });

    it("no duplica la barra cuando la URL base termina en barra", async () => {
      vi.stubEnv("TERRAMODA_CORE_URL", `${BASE}/`);
      fetchMock.mockResolvedValue(reply(200, coreBody));

      await repository.lookupLink(TOKEN);

      expect(lastRequest().url).toBe(
        `${BASE}/api/v1/onboarding/session/${TOKEN}`,
      );
    });

    it("devuelve not-found cuando Core no conoce la liga", async () => {
      fetchMock.mockResolvedValue(reply(404));

      await expect(repository.lookupLink(TOKEN)).resolves.toEqual({
        kind: "not-found",
      });
    });

    it("devuelve expired cuando la liga venció", async () => {
      fetchMock.mockResolvedValue(reply(410));

      await expect(repository.lookupLink(TOKEN)).resolves.toEqual({
        kind: "expired",
      });
    });

    it.each([
      ["../../admin/employees", "..%2F..%2Fadmin%2Femployees"],
      ["a/b", "a%2Fb"],
      ["a?b=1#c", "a%3Fb%3D1%23c"],
      ["con espacio", "con%20espacio"],
      ["..", ".."],
    ])("codifica el token %j para que no pueda cambiar la ruta", async (token, encoded) => {
      fetchMock.mockResolvedValue(reply(404));

      await repository.lookupLink(token);

      expect(lastRequest().url).toBe(
        `${BASE}/api/v1/onboarding/session/${encoded}`,
      );
    });

    it.each([
      400, 401, 403, 429, 500, 502, 503,
    ])("lanza OnboardingRepositoryError con el código cuando Core responde %i", async (status) => {
      fetchMock.mockResolvedValue(reply(status));

      const error = await failureOf(repository.lookupLink(TOKEN));

      expect(error).toBeInstanceOf(OnboardingRepositoryError);
      expect(error.name).toBe("OnboardingRepositoryError");
      expect(error.message).toContain(String(status));
    });

    it("lanza OnboardingRepositoryError conservando la causa cuando falla la red", async () => {
      const cause = new TypeError("fetch failed");
      fetchMock.mockRejectedValue(cause);

      const error = await failureOf(repository.lookupLink(TOKEN));

      expect(error).toBeInstanceOf(OnboardingRepositoryError);
      expect(error.cause).toBe(cause);
    });

    it("lanza OnboardingRepositoryError cuando la respuesta 200 no es JSON", async () => {
      fetchMock.mockResolvedValue(new Response("<html>", { status: 200 }));

      const error = await failureOf(repository.lookupLink(TOKEN));

      expect(error).toBeInstanceOf(OnboardingRepositoryError);
      expect(error.message).toContain("no es JSON");
    });

    it("lanza OnboardingRepositoryError y nombra solo los campos inválidos, no sus valores", async () => {
      fetchMock.mockResolvedValue(
        reply(200, {
          ...coreBody,
          next_step: "valor-secreto-inesperado",
        }),
      );

      const error = await failureOf(repository.lookupLink(TOKEN));

      expect(error).toBeInstanceOf(OnboardingRepositoryError);
      expect(error.message).toContain("next_step");
      expect(error.message).not.toContain("valor-secreto-inesperado");
    });

    it.each([
      ["respuesta inesperada", () => reply(500)],
      ["fallo de red", () => Promise.reject(new TypeError("fetch failed"))],
      ["respuesta que no es JSON", () => new Response("x", { status: 200 })],
      [
        "cuerpo inválido",
        () => reply(200, { ...coreBody, verification_status: "otro" }),
      ],
    ])("nunca incluye el token de la liga en el mensaje del error (%s)", async (_name, respond) => {
      const secret = "token-secreto-de-la-liga";
      fetchMock.mockImplementation(async () => respond());

      const error = await failureOf(repository.lookupLink(secret));

      expect(error.message).not.toContain(secret);
    });

    it("falla cerrada sin llamar a Core cuando falta la configuración", async () => {
      vi.stubEnv("TERRAMODA_CORE_URL", undefined);

      await expect(repository.lookupLink(TOKEN)).rejects.toThrow();
      expect(fetchMock).not.toHaveBeenCalled();
    });
  });
});
