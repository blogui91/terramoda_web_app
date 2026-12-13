import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { VerificationStatus } from "../../domain/onboarding-session";
import { BffCaptureRepository } from "./bff-capture.repository";

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

describe("BffCaptureRepository", () => {
  it("termina la captura enviando la solicitud POST correcta", async () => {
    const body = { interviewId: "123" };
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify(body), { status: 200 }),
    );

    const repo = new BffCaptureRepository();
    await repo.finishCapture(body.interviewId);

    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe("/api/onboarding/capture/finish");
    expect(init?.method).toBe("POST");
    expect(init?.headers).toEqual({ "Content-Type": "application/json" });
    expect(JSON.parse(init?.body as string)).toEqual(body);
  });

  it("simula la captura enviando la solicitud POST correcta", async () => {
    const result: VerificationStatus = "approved";
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ result }), { status: 200 }),
    );

    const repo = new BffCaptureRepository();
    await repo.simulateCapture(result);

    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe("/api/onboarding/capture/simulate");
    expect(init?.method).toBe("POST");
    expect(JSON.parse(init?.body as string)).toEqual({ result });
  });

  it("obtiene el enlace de handoff y devuelve la URL cuando la respuesta es correcta", async () => {
    const handoffBody = { url: "https://example.com/handoff" };
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify(handoffBody), { status: 200 }),
    );

    const repo = new BffCaptureRepository();
    const signal = new AbortController().signal;
    const url = await repo.fetchHandoffLink(signal);

    const [urlCalled, init] = fetchMock.mock.calls[0] ?? [];
    expect(urlCalled).toBe("/api/onboarding/handoff");
    expect(init?.method).toBe("GET");
    expect(url).toBe(handoffBody.url);
  });

  it("lanza error cuando la solicitud de handoff devuelve un estado no OK", async () => {
    fetchMock.mockResolvedValue(new Response("Not Found", { status: 404 }));

    const repo = new BffCaptureRepository();
    const signal = new AbortController().signal;

    await expect(repo.fetchHandoffLink(signal)).rejects.toThrow(
      "Handoff request failed: 404",
    );
  });
});
