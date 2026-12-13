import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthRepositoryError } from "../../application/errors/auth-repository.error";
import { after, NOW } from "../../test-support/fakes";
import { EcomodaAuthRepository } from "./ecomoda-auth.repository";

const fetchMock = vi.fn<typeof fetch>();

function reply(
  status: number,
  body?: unknown,
  headers: Record<string, string> = {},
): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers,
  });
}

const sessionBody = {
  access_token: "access-1",
  expires_in: 900,
  refresh_token: "refresh-1",
  scope: "User",
};

const credentials = {
  phone: "+525500000001",
  password: "Terramoda-Dev#2026",
  portal: "employee",
} as const;

function lastRequest() {
  const [url, init] = fetchMock.mock.calls.at(-1) ?? [];
  const headers = new Headers(init?.headers);

  return {
    url: String(url),
    method: init?.method,
    headers,
    body: init?.body ? JSON.parse(String(init.body)) : undefined,
    cache: init?.cache,
    hasTimeout: init?.signal instanceof AbortSignal,
  };
}

describe("EcomodaAuthRepository", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    vi.stubEnv("AUTH_SERVICE_URL", "http://127.0.0.1:4010");
    vi.stubEnv("AUTH_ECOMODA_SPOKE_CODE", "terramoda");
    vi.stubEnv("AUTH_ECOMODA_ISSUER", "http://127.0.0.1:4010");
    vi.stubEnv("AUTH_ECOMODA_AUDIENCE", "terramoda-core-api");
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  describe("login", () => {
    it("envía las credenciales al endpoint del spoke sin cache y con timeout", async () => {
      fetchMock.mockResolvedValue(reply(401));

      await new EcomodaAuthRepository().login(credentials, "device-1");

      const request = lastRequest();

      expect(request.url).toBe(
        "http://127.0.0.1:4010/api/v1/spokes/terramoda/auth/login",
      );
      expect(request.method).toBe("POST");
      expect(request.cache).toBe("no-store");
      expect(request.hasTimeout).toBe(true);
      expect(request.headers.get("content-type")).toBe("application/json");
      expect(request.headers.get("authorization")).toBeNull();
      expect(request.body).toEqual({
        identifier: "+525500000001",
        identifier_type: "PHONE",
        password: "Terramoda-Dev#2026",
        device_id: "device-1",
        app_id: "terramoda-web-app",
      });
    });

    it("usa el app_id del portal de organización para el rol admin", async () => {
      fetchMock.mockResolvedValue(reply(401));

      await new EcomodaAuthRepository().login(
        { ...credentials, portal: "admin" },
        "device-1",
      );

      expect(lastRequest().body.app_id).toBe("terramoda-web-admin");
    });

    it("200 devuelve la sesión con el rol que dice el backend", async () => {
      fetchMock.mockResolvedValue(
        reply(200, { ...sessionBody, scope: "Admin" }),
      );

      const result = await new EcomodaAuthRepository().login(credentials, "d");

      expect(result).toEqual({
        kind: "authenticated",
        session: {
          accessToken: "access-1",
          accessTokenExpiresAt: after(NOW, 900),
          refreshToken: "refresh-1",
          role: "admin",
        },
      });
    });

    it("200 con must_change_password devuelve solo una sesión restringida", async () => {
      fetchMock.mockResolvedValue(
        reply(200, { ...sessionBody, must_change_password: true }),
      );

      const result = await new EcomodaAuthRepository().login(credentials, "d");

      expect(result).toEqual({
        kind: "password-change-required",
        session: {
          accessToken: "access-1",
          accessTokenExpiresAt: after(NOW, 900),
        },
      });
    });

    it("202 devuelve el reto MFA", async () => {
      fetchMock.mockResolvedValue(
        reply(202, { mfa_token: "mfa-1", expires_in: 300, requires_mfa: true }),
      );

      const result = await new EcomodaAuthRepository().login(credentials, "d");

      expect(result).toEqual({
        kind: "mfa-required",
        challenge: { token: "mfa-1", expiresAt: after(NOW, 300) },
      });
    });

    it.each([
      [401, { kind: "invalid-credentials" }],
      [423, { kind: "locked" }],
    ])("%i se traduce a %j", async (status, expected) => {
      fetchMock.mockResolvedValue(reply(status));

      await expect(
        new EcomodaAuthRepository().login(credentials, "d"),
      ).resolves.toEqual(expected);
    });

    it("429 reporta Retry-After en segundos", async () => {
      fetchMock.mockResolvedValue(
        reply(429, undefined, { "Retry-After": "30" }),
      );

      await expect(
        new EcomodaAuthRepository().login(credentials, "d"),
      ).resolves.toEqual({ kind: "rate-limited", retryAfterSeconds: 30 });
    });

    it.each([
      ["no viene", undefined],
      ["no es un número", "mañana"],
      ["es negativo", "-5"],
    ])("429 ignora Retry-After cuando %s", async (_name, header) => {
      fetchMock.mockResolvedValue(
        reply(
          429,
          undefined,
          header === undefined ? {} : { "Retry-After": header },
        ),
      );

      await expect(
        new EcomodaAuthRepository().login(credentials, "d"),
      ).resolves.toEqual({
        kind: "rate-limited",
        retryAfterSeconds: undefined,
      });
    });

    it.each([
      400, 403, 500, 502, 503,
    ])("lanza AuthRepositoryError con el estado inesperado %i", async (status) => {
      fetchMock.mockResolvedValue(reply(status));

      await expect(
        new EcomodaAuthRepository().login(credentials, "d"),
      ).rejects.toThrow(
        new AuthRepositoryError(
          `El servicio de autenticación respondió ${status}`,
        ),
      );
    });

    it("lanza AuthRepositoryError si la red falla, conservando la causa", async () => {
      const cause = new TypeError("fetch failed");
      fetchMock.mockRejectedValue(cause);

      const error = await new EcomodaAuthRepository()
        .login(credentials, "d")
        .catch((e: unknown) => e);

      expect(error).toBeInstanceOf(AuthRepositoryError);
      expect((error as AuthRepositoryError).cause).toBe(cause);
    });

    it("lanza AuthRepositoryError si la respuesta 200 no es JSON", async () => {
      fetchMock.mockResolvedValue(new Response("<html>", { status: 200 }));

      await expect(
        new EcomodaAuthRepository().login(credentials, "d"),
      ).rejects.toBeInstanceOf(AuthRepositoryError);
    });

    it("lanza AuthRepositoryError si el cuerpo no cumple el contrato, sin filtrar valores", async () => {
      fetchMock.mockResolvedValue(
        reply(200, { access_token: "TOKEN-SECRETO", expires_in: 900 }),
      );

      const error = (await new EcomodaAuthRepository()
        .login(credentials, "d")
        .catch((e: unknown) => e)) as AuthRepositoryError;

      expect(error).toBeInstanceOf(AuthRepositoryError);
      expect(error.message).toContain("refresh_token");
      expect(error.message).toContain("scope");
      expect(error.message).not.toContain("TOKEN-SECRETO");
      expect(error.cause).toBeUndefined();
    });

    it("rechaza un scope desconocido en lugar de asumir un rol", async () => {
      fetchMock.mockResolvedValue(
        reply(200, { ...sessionBody, scope: "Root" }),
      );

      await expect(
        new EcomodaAuthRepository().login(credentials, "d"),
      ).rejects.toBeInstanceOf(AuthRepositoryError);
    });
  });

  describe("verifyMfa", () => {
    it("envía el reto, el código y el dispositivo", async () => {
      fetchMock.mockResolvedValue(reply(401));

      await new EcomodaAuthRepository().verifyMfa(
        "mfa-1",
        "123456",
        "device-1",
      );

      const request = lastRequest();

      expect(request.url).toBe(
        "http://127.0.0.1:4010/api/v1/spokes/terramoda/auth/mfa/verify",
      );
      expect(request.body).toEqual({
        mfa_token: "mfa-1",
        totp_code: "123456",
        device_id: "device-1",
      });
    });

    it("200 devuelve la sesión", async () => {
      fetchMock.mockResolvedValue(reply(200, sessionBody));

      const result = await new EcomodaAuthRepository().verifyMfa(
        "m",
        "123456",
        "d",
      );

      expect(result.kind).toBe("authenticated");
    });

    it("200 con must_change_password devuelve la sesión restringida", async () => {
      fetchMock.mockResolvedValue(
        reply(200, { ...sessionBody, must_change_password: true }),
      );

      const result = await new EcomodaAuthRepository().verifyMfa(
        "m",
        "123456",
        "d",
      );

      expect(result.kind).toBe("password-change-required");
    });

    it("401 es un código inválido", async () => {
      fetchMock.mockResolvedValue(reply(401));

      await expect(
        new EcomodaAuthRepository().verifyMfa("m", "000000", "d"),
      ).resolves.toEqual({ kind: "invalid-code" });
    });

    it("429 reporta Retry-After", async () => {
      fetchMock.mockResolvedValue(
        reply(429, undefined, { "Retry-After": "7" }),
      );

      await expect(
        new EcomodaAuthRepository().verifyMfa("m", "000000", "d"),
      ).resolves.toEqual({ kind: "rate-limited", retryAfterSeconds: 7 });
    });

    it("lanza AuthRepositoryError con cualquier otro estado", async () => {
      fetchMock.mockResolvedValue(reply(500));

      await expect(
        new EcomodaAuthRepository().verifyMfa("m", "000000", "d"),
      ).rejects.toBeInstanceOf(AuthRepositoryError);
    });
  });

  describe("refresh", () => {
    it("envía el refresh token y el dispositivo", async () => {
      fetchMock.mockResolvedValue(reply(401));

      await new EcomodaAuthRepository().refresh("refresh-1", "device-1");

      const request = lastRequest();

      expect(request.url).toBe(
        "http://127.0.0.1:4010/api/v1/spokes/terramoda/auth/refresh",
      );
      expect(request.body).toEqual({
        refresh_token: "refresh-1",
        device_id: "device-1",
      });
    });

    it("200 devuelve la sesión renovada", async () => {
      fetchMock.mockResolvedValue(
        reply(200, { ...sessionBody, access_token: "access-2" }),
      );

      const result = await new EcomodaAuthRepository().refresh("r", "d");

      expect(result.kind).toBe("refreshed");
      if (result.kind === "refreshed") {
        expect(result.session.accessToken).toBe("access-2");
      }
    });

    it("rechaza el refresh si el backend marca cambio de contraseña obligatorio", async () => {
      fetchMock.mockResolvedValue(
        reply(200, { ...sessionBody, must_change_password: true }),
      );

      await expect(
        new EcomodaAuthRepository().refresh("r", "d"),
      ).resolves.toEqual({ kind: "rejected" });
    });

    it("401 es rejected: es la única señal de que el refresh token ya no sirve", async () => {
      fetchMock.mockResolvedValue(reply(401));

      await expect(
        new EcomodaAuthRepository().refresh("r", "d"),
      ).resolves.toEqual({ kind: "rejected" });
    });

    it.each([
      429, 500, 503,
    ])("el estado transitorio %i lanza error en lugar de cerrar la sesión", async (status) => {
      fetchMock.mockResolvedValue(reply(status));

      await expect(
        new EcomodaAuthRepository().refresh("r", "d"),
      ).rejects.toBeInstanceOf(AuthRepositoryError);
    });
  });

  describe("changePassword", () => {
    it("autentica con Bearer y envía ambas contraseñas", async () => {
      fetchMock.mockResolvedValue(reply(200));

      await new EcomodaAuthRepository().changePassword(
        "restricted-1",
        "vieja",
        "nueva",
      );

      const request = lastRequest();

      expect(request.url).toBe(
        "http://127.0.0.1:4010/api/v1/spokes/terramoda/auth/change-password",
      );
      expect(request.headers.get("authorization")).toBe("Bearer restricted-1");
      expect(request.body).toEqual({
        current_password: "vieja",
        new_password: "nueva",
      });
    });

    it.each([
      [200, { kind: "changed" }],
      [400, { kind: "password-rejected" }],
      [401, { kind: "wrong-current-password" }],
    ])("%i se traduce a %j", async (status, expected) => {
      fetchMock.mockResolvedValue(reply(status));

      await expect(
        new EcomodaAuthRepository().changePassword("t", "a", "b"),
      ).resolves.toEqual(expected);
    });

    it("429 reporta Retry-After", async () => {
      fetchMock.mockResolvedValue(
        reply(429, undefined, { "Retry-After": "11" }),
      );

      await expect(
        new EcomodaAuthRepository().changePassword("t", "a", "b"),
      ).resolves.toEqual({ kind: "rate-limited", retryAfterSeconds: 11 });
    });

    it("lanza AuthRepositoryError con cualquier otro estado sin incluir las contraseñas", async () => {
      fetchMock.mockResolvedValue(reply(500));

      const error = (await new EcomodaAuthRepository()
        .changePassword("t", "CLAVE-VIEJA", "CLAVE-NUEVA")
        .catch((e: unknown) => e)) as AuthRepositoryError;

      expect(error).toBeInstanceOf(AuthRepositoryError);
      expect(error.message).not.toContain("CLAVE-VIEJA");
      expect(error.message).not.toContain("CLAVE-NUEVA");
    });
  });

  describe("logout", () => {
    it("envía el refresh token como refreshToken", async () => {
      fetchMock.mockResolvedValue(reply(204));

      await new EcomodaAuthRepository().logout("refresh-1");

      const request = lastRequest();

      expect(request.url).toBe(
        "http://127.0.0.1:4010/api/v1/spokes/terramoda/auth/logout",
      );
      expect(request.body).toEqual({ refreshToken: "refresh-1" });
    });

    it("lanza AuthRepositoryError si Ecomoda no acepta la revocación", async () => {
      fetchMock.mockResolvedValue(reply(500));

      await expect(
        new EcomodaAuthRepository().logout("refresh-1"),
      ).rejects.toBeInstanceOf(AuthRepositoryError);
    });
  });
});
