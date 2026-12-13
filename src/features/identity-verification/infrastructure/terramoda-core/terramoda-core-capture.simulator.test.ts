import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { OnboardingRepositoryError } from "../../application/errors/onboarding-repository.error";
import { TerramodaCoreCaptureSimulator } from "./terramoda-core-capture.simulator";

const fetchMock = vi.fn<typeof fetch>();
const BASE = "http://127.0.0.1:4020";

function reply(status: number, body?: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
  });
}

describe("TerramodaCoreCaptureSimulator", () => {
  const simulator = new TerramodaCoreCaptureSimulator();

  beforeEach(() => {
    vi.stubEnv("TERRAMODA_CORE_URL", BASE);
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockReset();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it.each([
    ["approved", "approved"],
    ["temporary-error", "temporary_error"],
    ["manual-review", "manual_review"],
  ] as const)("pide a /__dev/capture el resultado %s como %s, sin demora", async (result, coreResult) => {
    fetchMock.mockResolvedValue(
      reply(200, { next_step: "provide_missing_data" }),
    );

    await expect(simulator.simulate("demo-valid-001", result)).resolves.toEqual(
      {
        kind: "finished",
        nextStep: "additional-data",
      },
    );

    const [url, init] = fetchMock.mock.calls[0] ?? [];

    expect(String(url)).toBe(`${BASE}/__dev/capture`);
    expect(init?.method).toBe("POST");
    expect(JSON.parse(String(init?.body))).toEqual({
      token: "demo-valid-001",
      result: coreResult,
      delay_ms: 0,
    });
  });

  it.each([
    [404, { kind: "not-found" }],
    [409, { kind: "conflict" }],
    [410, { kind: "expired" }],
  ])("traduce el estado %i", async (status, expected) => {
    fetchMock.mockResolvedValue(reply(status));

    await expect(simulator.simulate("t", "approved")).resolves.toEqual(
      expected,
    );
  });

  it("lanza error con un estado inesperado", async () => {
    fetchMock.mockResolvedValue(reply(500));

    await expect(simulator.simulate("t", "approved")).rejects.toBeInstanceOf(
      OnboardingRepositoryError,
    );
  });
});
