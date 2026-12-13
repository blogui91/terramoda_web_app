import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { OnboardingRepositoryError } from "../../application/errors/onboarding-repository.error";
import { aCompleteInput } from "../../test-support/fakes";
import { TerramodaCoreOnboardingRepository } from "./terramoda-core-onboarding.repository";

const fetchMock = vi.fn<typeof fetch>();
const BASE = "http://127.0.0.1:4020";
const TOKEN = "demo-valid-001";
const REDIRECT_URL = `https://app.terramoda.co/onboarding/${TOKEN}`;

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
    body: init?.body ? JSON.parse(String(init.body)) : undefined,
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

describe("TerramodaCoreOnboardingRepository (captura y alta)", () => {
  const repository = new TerramodaCoreOnboardingRepository();

  beforeEach(() => {
    vi.stubEnv("TERRAMODA_CORE_URL", BASE);
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockReset();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  describe("startCapture", () => {
    it("hace POST con el token en el cuerpo (no en la URL) y devuelve la sesión del SDK", async () => {
      fetchMock.mockResolvedValue(
        reply(200, { interview_id: "int-1", sdk_session_token: "sdk-1" }),
      );

      await expect(
        repository.startCapture(TOKEN, REDIRECT_URL),
      ).resolves.toEqual({
        kind: "started",
        session: { sdkToken: "sdk-1", interviewId: "int-1" },
      });

      const request = lastRequest();

      expect(request.url).toBe(`${BASE}/api/v1/biometrics/start-session`);
      expect(request.method).toBe("POST");
      expect(request.headers.get("content-type")).toBe("application/json");
      expect(request.body).toEqual({
        token: TOKEN,
        redirect_url: REDIRECT_URL,
      });
      expect(request.url).not.toContain(TOKEN);
      expect(request.cache).toBe("no-store");
      expect(request.hasTimeout).toBe(true);
    });

    it.each([
      [404, { kind: "not-found" }],
      [409, { kind: "already-completed" }],
      [410, { kind: "expired" }],
    ])("traduce el estado %i", async (status, expected) => {
      fetchMock.mockResolvedValue(reply(status));

      await expect(
        repository.startCapture(TOKEN, REDIRECT_URL),
      ).resolves.toEqual(expected);
    });

    it.each([
      400, 401, 429, 500, 502,
    ])("lanza error con el estado %i", async (status) => {
      fetchMock.mockResolvedValue(reply(status));

      const error = await failureOf(
        repository.startCapture(TOKEN, REDIRECT_URL),
      );

      expect(error).toBeInstanceOf(OnboardingRepositoryError);
      expect(error.message).toContain(String(status));
    });

    it.each([
      ["sin interview_id", { sdk_session_token: "sdk-1" }],
      ["sin sdk_session_token", { interview_id: "int-1" }],
      ["con interview_id vacío", { interview_id: "", sdk_session_token: "s" }],
    ])("lanza error cuando la respuesta viene %s", async (_name, body) => {
      fetchMock.mockResolvedValue(reply(200, body));

      await expect(
        repository.startCapture(TOKEN, REDIRECT_URL),
      ).rejects.toBeInstanceOf(OnboardingRepositoryError);
    });

    it("no filtra ni el token de la liga ni el del SDK en los errores", async () => {
      fetchMock.mockResolvedValue(
        reply(200, { interview_id: "", sdk_session_token: "sdk-secreto" }),
      );

      const error = await failureOf(
        repository.startCapture("liga-secreta", REDIRECT_URL),
      );

      expect(error.message).not.toContain("liga-secreta");
      expect(error.message).not.toContain("sdk-secreto");
    });
  });

  describe("finishCapture", () => {
    it("hace POST con token e interview_id y devuelve el siguiente paso", async () => {
      fetchMock.mockResolvedValue(
        reply(200, { next_step: "provide_missing_data" }),
      );

      await expect(repository.finishCapture(TOKEN, "int-1")).resolves.toEqual({
        kind: "finished",
        nextStep: "additional-data",
      });

      const request = lastRequest();

      expect(request.url).toBe(`${BASE}/api/v1/biometrics/finish`);
      expect(request.method).toBe("POST");
      expect(request.body).toEqual({ token: TOKEN, interview_id: "int-1" });
    });

    it.each([
      [404, { kind: "not-found" }],
      [409, { kind: "conflict" }],
      [410, { kind: "expired" }],
    ])("traduce el estado %i", async (status, expected) => {
      fetchMock.mockResolvedValue(reply(status));

      await expect(repository.finishCapture(TOKEN, "int-1")).resolves.toEqual(
        expected,
      );
    });

    it("lanza error cuando el siguiente paso es desconocido", async () => {
      fetchMock.mockResolvedValue(reply(200, { next_step: "otro" }));

      await expect(
        repository.finishCapture(TOKEN, "int-1"),
      ).rejects.toBeInstanceOf(OnboardingRepositoryError);
    });

    it("lanza error con un estado inesperado", async () => {
      fetchMock.mockResolvedValue(reply(500));

      await expect(
        repository.finishCapture(TOKEN, "int-1"),
      ).rejects.toBeInstanceOf(OnboardingRepositoryError);
    });
  });

  describe("complete", () => {
    it.each([
      200, 201,
    ])("devuelve completed con el estado %i", async (status) => {
      fetchMock.mockResolvedValue(reply(status, { user_id: "u-1" }));

      await expect(
        repository.complete(TOKEN, aCompleteInput()),
      ).resolves.toEqual({
        kind: "completed",
      });
    });

    it("envía el cuerpo traducido a POST /onboarding/complete con el token en el cuerpo", async () => {
      fetchMock.mockResolvedValue(reply(201, { user_id: "u-1" }));

      await repository.complete(TOKEN, aCompleteInput());
      const request = lastRequest();

      expect(request.url).toBe(`${BASE}/api/v1/onboarding/complete`);
      expect(request.method).toBe("POST");
      expect(request.body).toMatchObject({
        token: TOKEN,
        email: "maria@example.com",
        blood_type: "O+",
        address: { postal_code: "06600" },
        password: "Nueva-Clave#2026x",
      });
      expect(request.url).not.toContain(TOKEN);
    });

    it("lanza error cuando un 201 no trae user_id", async () => {
      fetchMock.mockResolvedValue(reply(201, {}));

      await expect(
        repository.complete(TOKEN, aCompleteInput()),
      ).rejects.toBeInstanceOf(OnboardingRepositoryError);
    });

    describe("400", () => {
      it("devuelve invalid-fields con los campos faltantes e inválidos traducidos", async () => {
        fetchMock.mockResolvedValue(
          reply(400, {
            missing_fields: ["email", "address.postal_code"],
            invalid_fields: ["rfc", "blood_type"],
          }),
        );

        await expect(
          repository.complete(TOKEN, aCompleteInput()),
        ).resolves.toEqual({
          kind: "invalid-fields",
          fields: ["email", "postalCode", "rfc", "bloodType"],
        });
      });

      it("devuelve password-rejected cuando Ecomoda rechazó el registro", async () => {
        fetchMock.mockResolvedValue(reply(400, { source: "ecomoda-auth" }));

        await expect(
          repository.complete(TOKEN, aCompleteInput()),
        ).resolves.toEqual({ kind: "password-rejected" });
      });

      it.each([
        ["cuerpo vacío", {}],
        ["campos que no conoce", { invalid_fields: ["otro"] }],
      ])("lanza error con %s, en vez de adivinar", async (_name, body) => {
        fetchMock.mockResolvedValue(reply(400, body));

        await expect(
          repository.complete(TOKEN, aCompleteInput()),
        ).rejects.toBeInstanceOf(OnboardingRepositoryError);
      });

      it("lanza error cuando el cuerpo no es JSON", async () => {
        fetchMock.mockResolvedValue(new Response("<html>", { status: 400 }));

        await expect(
          repository.complete(TOKEN, aCompleteInput()),
        ).rejects.toBeInstanceOf(OnboardingRepositoryError);
      });
    });

    describe("409", () => {
      it.each([
        "email",
        "rfc",
        "curp",
      ])("devuelve duplicate para el campo %s", async (field) => {
        fetchMock.mockResolvedValue(reply(409, { field }));

        await expect(
          repository.complete(TOKEN, aCompleteInput()),
        ).resolves.toEqual({ kind: "duplicate", field });
      });

      it("devuelve capture-pending cuando Core pide volver a la captura", async () => {
        fetchMock.mockResolvedValue(reply(409, { next_step: "capture" }));

        await expect(
          repository.complete(TOKEN, aCompleteInput()),
        ).resolves.toEqual({ kind: "capture-pending" });
      });

      it("devuelve already-registered cuando Ecomoda ya tiene la cuenta", async () => {
        fetchMock.mockResolvedValue(reply(409, { source: "ecomoda-auth" }));

        await expect(
          repository.complete(TOKEN, aCompleteInput()),
        ).resolves.toEqual({ kind: "already-registered" });
      });

      it("da prioridad al campo duplicado sobre las demás pistas", async () => {
        fetchMock.mockResolvedValue(
          reply(409, {
            field: "rfc",
            source: "ecomoda-auth",
            next_step: "capture",
          }),
        );

        await expect(
          repository.complete(TOKEN, aCompleteInput()),
        ).resolves.toEqual({ kind: "duplicate", field: "rfc" });
      });

      it.each([
        ["cuerpo vacío", {}],
        ["campo que no es duplicable", { field: "password" }],
      ])("lanza error con %s", async (_name, body) => {
        fetchMock.mockResolvedValue(reply(409, body));

        await expect(
          repository.complete(TOKEN, aCompleteInput()),
        ).rejects.toBeInstanceOf(OnboardingRepositoryError);
      });
    });

    it.each([
      [404, { kind: "not-found" }],
      [410, { kind: "expired" }],
    ])("traduce el estado %i", async (status, expected) => {
      fetchMock.mockResolvedValue(reply(status));

      await expect(
        repository.complete(TOKEN, aCompleteInput()),
      ).resolves.toEqual(expected);
    });

    it.each([
      401, 403, 423, 429, 500, 502, 503,
    ])("lanza error con el estado %i", async (status) => {
      fetchMock.mockResolvedValue(reply(status));

      const error = await failureOf(
        repository.complete(TOKEN, aCompleteInput()),
      );

      expect(error).toBeInstanceOf(OnboardingRepositoryError);
      expect(error.message).toContain(String(status));
    });

    it("nunca incluye la contraseña ni el token en los mensajes de error", async () => {
      const input = aCompleteInput();

      for (const respond of [
        () => reply(502, { password: input.password }),
        () => reply(200, { user_id: "" }),
        () => Promise.reject(new TypeError("fetch failed")),
      ]) {
        fetchMock.mockImplementation(async () => respond());

        const error = await failureOf(
          repository.complete("liga-secreta", input),
        );

        expect(error.message).not.toContain(input.password);
        expect(error.message).not.toContain("liga-secreta");
      }
    });
  });
});
