import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SessionResolution } from "../../application/dto/session-resolution";
import type { RequestSession } from "../../composition";
import type { CookieJar } from "../../infrastructure/cookies/cookie-jar";

const composition = vi.hoisted(() => ({
  resolveRequestSession: vi.fn(),
}));

vi.mock("../../composition", () => composition);

import { AUTH_COOKIE } from "../../infrastructure/cookies/auth-cookies";
import { ProxyCookieJar } from "../../infrastructure/cookies/proxy-cookie.jar";
import { authProxy } from "./auth-proxy";

function request(path: string, cookies = ""): NextRequest {
  return new NextRequest(`http://localhost:3000${path}`, {
    headers: cookies ? { cookie: cookies } : {},
  });
}

// Reproduce lo que hace la composición con el jar real del proxy: el caso de uso
// escribe cookies en el jar y el proxy las copia a la respuesta que devuelve.
function resolveWith(
  resolution: SessionResolution,
  sideEffect: (jar: CookieJar) => void = () => undefined,
) {
  composition.resolveRequestSession.mockImplementation(
    async (incoming: NextRequest): Promise<RequestSession> => {
      const jar = new ProxyCookieJar(incoming);

      sideEffect(jar);

      return {
        resolution,
        applyCookies: (response) => jar.applyTo(response),
      };
    },
  );
}

describe("authProxy", () => {
  beforeEach(() => {
    composition.resolveRequestSession.mockReset();
  });

  it.each([
    "/login",
    "/login/mfa",
    "/change-password",
    "/verify-identity",
    "/verify-identity/paso-2",
    "/onboarding",
    "/onboarding/capture",
    "/onboarding/un-token-de-liga",
  ])("deja pasar la ruta pública %s sin resolver la sesión", async (path) => {
    const response = await authProxy(request(path));

    expect(response.headers.get("x-middleware-next")).toBe("1");
    expect(composition.resolveRequestSession).not.toHaveBeenCalled();
  });

  it.each([
    "/login-falso",
    "/loginx",
    "/change-passwordx",
    "/admin/login",
    "/onboardingx",
    "/admin/onboarding",
  ])("no trata %s como ruta pública", async (path) => {
    resolveWith({ kind: "anonymous" });

    const response = await authProxy(request(path));

    expect(response.status).toBe(307);
    expect(composition.resolveRequestSession).toHaveBeenCalled();
  });

  it("permite el acceso autenticado con Cache-Control privado y sin almacenamiento", async () => {
    resolveWith({
      kind: "authenticated",
      user: { id: "user-1", role: "employee" },
    });

    const response = await authProxy(request("/"));

    expect(response.headers.get("x-middleware-next")).toBe("1");
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });

  it("aplica a la respuesta las cookies renovadas por el caso de uso", async () => {
    resolveWith(
      { kind: "authenticated", user: { id: "user-1", role: "employee" } },
      (jar) =>
        jar.set(AUTH_COOKIE.access, "renovado", {
          httpOnly: true,
          secure: false,
          sameSite: "strict",
          path: "/",
        }),
    );

    const response = await authProxy(request("/"));

    expect(response.cookies.get(AUTH_COOKIE.access)?.value).toBe("renovado");
  });

  it("redirige al login a quien no tiene sesión", async () => {
    resolveWith({ kind: "anonymous" });

    const response = await authProxy(request("/"));
    const location = new URL(response.headers.get("location") ?? "");

    expect(response.status).toBe(307);
    expect(location.pathname).toBe("/login");
    expect(location.search).toBe("");
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });

  it.each([
    "idle",
    "absolute",
    "invalid",
    "rejected",
  ] as const)("redirige al login con el aviso %s cuando la sesión terminó", async (reason) => {
    resolveWith({ kind: "ended", reason });

    const response = await authProxy(request("/"));
    const location = new URL(response.headers.get("location") ?? "");

    expect(location.pathname).toBe("/login");
    expect(location.searchParams.get("notice")).toBe(reason);
  });

  it("envía los borrados de cookies junto con la redirección cuando la sesión terminó", async () => {
    resolveWith({ kind: "ended", reason: "idle" }, (jar) => {
      jar.delete(AUTH_COOKIE.access);
      jar.delete(AUTH_COOKIE.refresh);
    });

    const response = await authProxy(
      request("/", `${AUTH_COOKIE.access}=a; ${AUTH_COOKIE.refresh}=r`),
    );
    const header = response.headers.get("set-cookie") ?? "";

    expect(header).toContain(`${AUTH_COOKIE.access}=;`);
    expect(header).toContain(`${AUTH_COOKIE.refresh}=;`);
    expect(header).toContain("Max-Age=0");
  });

  it("responde 503 con Retry-After, sin redirigir y sin cerrar la sesión, cuando Ecomoda no está disponible", async () => {
    resolveWith({ kind: "unavailable" });

    const response = await authProxy(request("/"));

    expect(response.status).toBe(503);
    expect(response.headers.get("retry-after")).toBe("5");
    expect(response.headers.get("location")).toBeNull();
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(response.headers.get("set-cookie")).toBeNull();
  });
});
