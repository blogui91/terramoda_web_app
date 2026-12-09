import { beforeEach, describe, expect, it, vi } from "vitest";

const getSession = vi.fn();

vi.mock("@terramoda/features/onboarding/server/core", () => ({ getSession }));

const { GET } = await import("./route");

const call = (token: string) =>
  GET(new Request("http://localhost:3100/x"), {
    params: Promise.resolve({ token }),
  });

beforeEach(() => getSession.mockReset());

describe("GET /onboarding/<token>", () => {
  it("con liga válida guarda la cookie HttpOnly y redirige a /onboarding", async () => {
    getSession.mockResolvedValue({ ok: true, data: { nextStep: "consent" } });

    const response = await call("demo-valid-001");
    const cookie = response.headers.get("set-cookie") ?? "";

    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("/onboarding");
    expect(cookie).toContain("tm_onboarding=demo-valid-001");
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=lax/i);
    expect(cookie).toContain("Max-Age=7200");
  });

  it("con liga desconocida va a invalid-link y no guarda cookie", async () => {
    getSession.mockResolvedValue({ ok: false, status: 404, problem: {} });

    const response = await call("otra");

    expect(response.headers.get("location")).toBe("/onboarding/invalid-link");
    expect(response.headers.get("set-cookie")).toBeNull();
  });

  it("con liga vencida va a expired-link", async () => {
    getSession.mockResolvedValue({ ok: false, status: 410, problem: {} });

    expect((await call("vieja")).headers.get("location")).toBe(
      "/onboarding/expired-link",
    );
  });

  it("con Core caído va a unavailable", async () => {
    getSession.mockResolvedValue({ ok: false, status: 0, problem: {} });

    expect((await call("t")).headers.get("location")).toBe(
      "/onboarding/unavailable",
    );
  });

  it("un token con formato raro ni siquiera llega a Core", async () => {
    const response = await call("a b/<script>");

    expect(response.headers.get("location")).toBe("/onboarding/invalid-link");
    expect(getSession).not.toHaveBeenCalled();
  });
});
