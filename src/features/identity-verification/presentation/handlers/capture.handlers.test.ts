import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { OnboardingRepositoryError } from "../../application/errors/onboarding-repository.error";

const composition = vi.hoisted(() => ({
  createStartCaptureUseCase: vi.fn(),
  createFinishCaptureUseCase: vi.fn(),
  createSimulateCaptureUseCase: vi.fn(),
  createOpenLinkUseCase: vi.fn(),
}));

// isCaptureSimulatorEnabled se deja real: las pruebas del simulador lo controlan
// con NODE_ENV e IDENTITY_PROVIDER.
vi.mock("../../composition.server", async () => {
  const { isFakeCaptureEnabled } = await import(
    "../../infrastructure/capture/capture-provider.config"
  );

  return { ...composition, isCaptureSimulatorEnabled: isFakeCaptureEnabled };
});

import { finishCaptureHandler } from "./finish-capture.handler";
import { simulateCaptureHandler } from "./simulate-capture.handler";
import { startCaptureHandler } from "./start-capture.handler";

const URL_BASE = "http://localhost:3000/api/onboarding/capture";

function post(
  path: string,
  body: unknown,
  headers: Record<string, string> = { "sec-fetch-site": "same-origin" },
) {
  return new Request(`${URL_BASE}/${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

function useCase(factory: ReturnType<typeof vi.fn>, outcome: unknown) {
  const execute = vi.fn().mockResolvedValue(outcome);

  factory.mockReturnValue({ execute });

  return execute;
}

beforeEach(() => {
  for (const mock of Object.values(composition)) mock.mockReset();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe("startCaptureHandler", () => {
  it("entrega la sesión del SDK con la forma que espera identity-verification", async () => {
    const execute = useCase(composition.createStartCaptureUseCase, {
      kind: "started",
      session: { sdkToken: "sdk-1", interviewId: "int-1" },
    });

    const response = await startCaptureHandler(post("session", {}));

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    await expect(response.json()).resolves.toEqual({
      token: "sdk-1",
      interviewId: "int-1",
    });
    expect(execute).toHaveBeenCalledWith();
  });

  it("usa INCODE_SESSION_TOKEN fuera de producción y conserva el interview_id de Core", async () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("INCODE_SESSION_TOKEN", "manual-token");
    useCase(composition.createStartCaptureUseCase, {
      kind: "started",
      session: { sdkToken: "sdk-1", interviewId: "int-1" },
    });

    const response = await startCaptureHandler(post("session", {}));

    await expect(response.json()).resolves.toEqual({
      token: "manual-token",
      interviewId: "int-1",
    });
  });

  it("ignora INCODE_SESSION_TOKEN en producción", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("INCODE_SESSION_TOKEN", "manual-token");
    useCase(composition.createStartCaptureUseCase, {
      kind: "started",
      session: { sdkToken: "sdk-1", interviewId: "int-1" },
    });

    const response = await startCaptureHandler(post("session", {}));

    await expect(response.json()).resolves.toEqual({
      token: "sdk-1",
      interviewId: "int-1",
    });
  });

  it("rechaza con 403 una petición de otro origen sin ejecutar nada", async () => {
    const response = await startCaptureHandler(
      post(
        "session",
        {},
        { origin: "https://evil.example", host: "localhost:3000" },
      ),
    );

    expect(response.status).toBe(403);
    expect(composition.createStartCaptureUseCase).not.toHaveBeenCalled();
  });

  it("rechaza con 403 una petición sin Origin ni Sec-Fetch-Site", async () => {
    const response = await startCaptureHandler(post("session", {}, {}));

    expect(response.status).toBe(403);
    expect(composition.createStartCaptureUseCase).not.toHaveBeenCalled();
  });

  it.each([
    [{ kind: "no-link" }, 401],
    [{ kind: "not-found" }, 404],
    [{ kind: "expired" }, 410],
    [{ kind: "already-completed" }, 409],
  ])("traduce %j a %i sin exponer datos", async (outcome, status) => {
    useCase(composition.createStartCaptureUseCase, outcome);

    const response = await startCaptureHandler(post("session", {}));

    expect(response.status).toBe(status);
    await expect(response.json()).resolves.toEqual({ error: outcome.kind });
  });

  it("responde 502 con mensaje fijo cuando falla el servicio", async () => {
    composition.createStartCaptureUseCase.mockReturnValue({
      execute: vi.fn().mockRejectedValue(new OnboardingRepositoryError("x")),
    });

    const response = await startCaptureHandler(post("session", {}));

    expect(response.status).toBe(502);
    await expect(response.json()).resolves.toEqual({ error: "unavailable" });
  });

  it("no se traga los errores que no son del servicio", async () => {
    composition.createStartCaptureUseCase.mockReturnValue({
      execute: vi.fn().mockRejectedValue(new TypeError("bug")),
    });

    await expect(startCaptureHandler(post("session", {}))).rejects.toThrow(
      "bug",
    );
  });
});

describe("finishCaptureHandler", () => {
  it("termina la captura con el interviewId y devuelve el siguiente paso", async () => {
    const execute = useCase(composition.createFinishCaptureUseCase, {
      kind: "finished",
      nextStep: "additional-data",
    });

    const response = await finishCaptureHandler(
      post("finish", { interviewId: "int-1" }),
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      nextStep: "additional-data",
    });
    expect(execute).toHaveBeenCalledWith("int-1");
  });

  it("rechaza con 403 un origen distinto sin leer el cuerpo ni ejecutar nada", async () => {
    const response = await finishCaptureHandler(
      post(
        "finish",
        { interviewId: "int-1" },
        { origin: "https://evil.example", host: "localhost:3000" },
      ),
    );

    expect(response.status).toBe(403);
    expect(composition.createFinishCaptureUseCase).not.toHaveBeenCalled();
  });

  it.each([
    ["no es JSON", "esto no es json"],
    ["está vacío", ""],
    ["no es un objeto", "[]"],
    ["no trae interviewId", {}],
    ["trae un interviewId vacío", { interviewId: "" }],
    ["trae un interviewId que no es texto", { interviewId: 5 }],
    ["trae un interviewId demasiado largo", { interviewId: "a".repeat(129) }],
  ])("responde 400 cuando el cuerpo %s", async (_name, body) => {
    const response = await finishCaptureHandler(post("finish", body));

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({ error: "invalid-body" });
    expect(composition.createFinishCaptureUseCase).not.toHaveBeenCalled();
  });

  it.each([
    [{ kind: "no-link" }, 401],
    [{ kind: "not-found" }, 404],
    [{ kind: "expired" }, 410],
    [{ kind: "conflict" }, 409],
  ])("traduce %j a %i", async (outcome, status) => {
    useCase(composition.createFinishCaptureUseCase, outcome);

    const response = await finishCaptureHandler(
      post("finish", { interviewId: "int-1" }),
    );

    expect(response.status).toBe(status);
  });

  it("responde 502 cuando falla el servicio", async () => {
    composition.createFinishCaptureUseCase.mockReturnValue({
      execute: vi.fn().mockRejectedValue(new OnboardingRepositoryError("x")),
    });

    const response = await finishCaptureHandler(
      post("finish", { interviewId: "int-1" }),
    );

    expect(response.status).toBe(502);
  });
});

describe("simulateCaptureHandler", () => {
  function enableFake() {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("IDENTITY_PROVIDER", "fake");
  }

  it("responde 404 vacío cuando el proveedor falso no está habilitado, sin tocar nada", async () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("IDENTITY_PROVIDER", "incode");

    const response = await simulateCaptureHandler(
      post("simulate", { result: "approved" }),
    );

    expect(response.status).toBe(404);
    await expect(response.text()).resolves.toBe("");
    expect(composition.createSimulateCaptureUseCase).not.toHaveBeenCalled();
  });

  it("responde 404 en producción aunque IDENTITY_PROVIDER sea fake", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("IDENTITY_PROVIDER", "fake");

    const response = await simulateCaptureHandler(
      post("simulate", { result: "approved" }),
    );

    expect(response.status).toBe(404);
    expect(composition.createSimulateCaptureUseCase).not.toHaveBeenCalled();
  });

  it("responde 404 incluso a una petición de otro origen (no revela que existe)", async () => {
    vi.stubEnv("NODE_ENV", "production");

    const response = await simulateCaptureHandler(
      post(
        "simulate",
        { result: "approved" },
        { origin: "https://evil.example" },
      ),
    );

    expect(response.status).toBe(404);
  });

  it("simula el resultado pedido cuando está habilitado", async () => {
    enableFake();
    const execute = useCase(composition.createSimulateCaptureUseCase, {
      kind: "finished",
      nextStep: "additional-data",
    });

    const response = await simulateCaptureHandler(
      post("simulate", { result: "manual-review" }),
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      nextStep: "additional-data",
    });
    expect(execute).toHaveBeenCalledWith("manual-review");
  });

  it("rechaza con 403 un origen distinto", async () => {
    enableFake();

    const response = await simulateCaptureHandler(
      post(
        "simulate",
        { result: "approved" },
        { origin: "https://evil.example", host: "localhost:3000" },
      ),
    );

    expect(response.status).toBe(403);
    expect(composition.createSimulateCaptureUseCase).not.toHaveBeenCalled();
  });

  it.each([
    ["no es JSON", "x"],
    ["no trae result", {}],
    ["trae un result desconocido", { result: "rejected" }],
    ["trae un result con otro formato", { result: "manual_review" }],
  ])("responde 400 cuando el cuerpo %s", async (_name, body) => {
    enableFake();

    const response = await simulateCaptureHandler(post("simulate", body));

    expect(response.status).toBe(400);
    expect(composition.createSimulateCaptureUseCase).not.toHaveBeenCalled();
  });

  it.each([
    [{ kind: "no-link" }, 401],
    [{ kind: "expired" }, 410],
    [{ kind: "conflict" }, 409],
  ])("traduce %j a %i", async (outcome, status) => {
    enableFake();
    useCase(composition.createSimulateCaptureUseCase, outcome);

    const response = await simulateCaptureHandler(
      post("simulate", { result: "approved" }),
    );

    expect(response.status).toBe(status);
  });

  it("responde 502 cuando falla el servicio", async () => {
    enableFake();
    composition.createSimulateCaptureUseCase.mockReturnValue({
      execute: vi.fn().mockRejectedValue(new OnboardingRepositoryError("x")),
    });

    const response = await simulateCaptureHandler(
      post("simulate", { result: "approved" }),
    );

    expect(response.status).toBe(502);
  });
});
