import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { OnboardingRepositoryError } from "../../application/errors/onboarding-repository.error";
import { errorResponse, noStoreJson, repositoryFailure } from "./responses";

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("noStoreJson", () => {
  it("responde JSON con Cache-Control: no-store y 200 por omisión", async () => {
    const response = noStoreJson({ ok: true });

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    await expect(response.json()).resolves.toEqual({ ok: true });
  });
});

describe("errorResponse", () => {
  it.each([
    ["invalid-body", 400],
    ["no-link", 401],
    ["forbidden", 403],
    ["not-found", 404],
    ["conflict", 409],
    ["already-completed", 409],
    ["expired", 410],
  ] as const)("%s responde %i con el tipo de error y sin caché", async (kind, status) => {
    const response = errorResponse(kind);

    expect(response.status).toBe(status);
    expect(response.headers.get("cache-control")).toBe("no-store");
    await expect(response.json()).resolves.toEqual({ error: kind });
  });
});

describe("repositoryFailure", () => {
  it("responde 502 con un mensaje fijo, sin detalles del error", async () => {
    const response = repositoryFailure(
      new OnboardingRepositoryError("detalle interno sensible"),
    );

    expect(response.status).toBe(502);
    expect(response.headers.get("cache-control")).toBe("no-store");
    const text = await response.text();

    expect(JSON.parse(text)).toEqual({ error: "unavailable" });
    expect(text).not.toContain("sensible");
  });

  it("registra solo el nombre y el mensaje del error", () => {
    repositoryFailure(new OnboardingRepositoryError("falló"));

    expect(console.error).toHaveBeenCalledWith(
      "[onboarding] OnboardingRepositoryError: falló",
    );
  });

  it("vuelve a lanzar cualquier otro error, que es un bug", () => {
    const bug = new TypeError("bug");

    expect(() => repositoryFailure(bug)).toThrow(bug);
  });
});
