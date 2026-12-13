import { describe, expect, it } from "vitest";
import {
  createRepositoryMock,
  createSimulatorMock,
  InMemoryLinkTokenStore,
  LINK_TOKEN,
} from "../../test-support/fakes";
import { FinishCaptureUseCase } from "./finish-capture.use-case";
import { SimulateCaptureUseCase } from "./simulate-capture.use-case";
import { StartCaptureUseCase } from "./start-capture.use-case";

const APP_ORIGIN = "https://app.terramoda.co";

describe("StartCaptureUseCase", () => {
  it("devuelve no-link sin llamar a Core cuando no hay cookie", async () => {
    const repository = createRepositoryMock();
    const useCase = new StartCaptureUseCase(
      repository,
      new InMemoryLinkTokenStore(null),
      APP_ORIGIN,
    );

    await expect(useCase.execute()).resolves.toEqual({ kind: "no-link" });
    expect(repository.startCapture).not.toHaveBeenCalled();
  });

  it("devuelve no-link sin llamar a Core si el token guardado no es plausible", async () => {
    const repository = createRepositoryMock();
    const useCase = new StartCaptureUseCase(
      repository,
      new InMemoryLinkTokenStore("   "),
      APP_ORIGIN,
    );

    await expect(useCase.execute()).resolves.toEqual({ kind: "no-link" });
    expect(repository.startCapture).not.toHaveBeenCalled();
  });

  it("manda a Core un redirectUrl armado con el origen configurado", async () => {
    const repository = createRepositoryMock();
    repository.startCapture.mockResolvedValue({ kind: "expired" });

    await new StartCaptureUseCase(
      repository,
      new InMemoryLinkTokenStore(LINK_TOKEN),
      APP_ORIGIN,
    ).execute();

    expect(repository.startCapture).toHaveBeenCalledWith(
      LINK_TOKEN,
      `${APP_ORIGIN}/onboarding/${LINK_TOKEN}`,
    );
  });

  it.each([
    {
      kind: "started",
      session: { sdkToken: "sdk-1", interviewId: "interview-1" },
    },
    { kind: "not-found" },
    { kind: "expired" },
    { kind: "already-completed" },
  ] as const)("usa el token de la cookie y devuelve %j", async (result) => {
    const repository = createRepositoryMock();
    repository.startCapture.mockResolvedValue(result);
    const useCase = new StartCaptureUseCase(
      repository,
      new InMemoryLinkTokenStore(LINK_TOKEN),
      APP_ORIGIN,
    );

    await expect(useCase.execute()).resolves.toEqual(result);
    expect(repository.startCapture).toHaveBeenCalledWith(
      LINK_TOKEN,
      expect.any(String),
    );
  });
});

describe("FinishCaptureUseCase", () => {
  it("devuelve no-link sin llamar a Core cuando no hay cookie", async () => {
    const repository = createRepositoryMock();
    const useCase = new FinishCaptureUseCase(
      repository,
      new InMemoryLinkTokenStore(null),
    );

    await expect(useCase.execute("interview-1")).resolves.toEqual({
      kind: "no-link",
    });
    expect(repository.finishCapture).not.toHaveBeenCalled();
  });

  it.each([
    { kind: "finished", nextStep: "additional-data" },
    { kind: "not-found" },
    { kind: "expired" },
    { kind: "conflict" },
  ] as const)("usa el token de la cookie y el interview, y devuelve %j", async (result) => {
    const repository = createRepositoryMock();
    repository.finishCapture.mockResolvedValue(result);
    const useCase = new FinishCaptureUseCase(
      repository,
      new InMemoryLinkTokenStore(LINK_TOKEN),
    );

    await expect(useCase.execute("interview-1")).resolves.toEqual(result);
    expect(repository.finishCapture).toHaveBeenCalledWith(
      LINK_TOKEN,
      "interview-1",
    );
  });
});

describe("SimulateCaptureUseCase", () => {
  it("devuelve no-link sin simular cuando no hay cookie", async () => {
    const simulator = createSimulatorMock();
    const useCase = new SimulateCaptureUseCase(
      simulator,
      new InMemoryLinkTokenStore(null),
    );

    await expect(useCase.execute("approved")).resolves.toEqual({
      kind: "no-link",
    });
    expect(simulator.simulate).not.toHaveBeenCalled();
  });

  it("usa el token de la cookie y el resultado pedido", async () => {
    const simulator = createSimulatorMock();
    simulator.simulate.mockResolvedValue({
      kind: "finished",
      nextStep: "additional-data",
    });
    const useCase = new SimulateCaptureUseCase(
      simulator,
      new InMemoryLinkTokenStore(LINK_TOKEN),
    );

    await expect(useCase.execute("manual-review")).resolves.toEqual({
      kind: "finished",
      nextStep: "additional-data",
    });
    expect(simulator.simulate).toHaveBeenCalledWith(
      LINK_TOKEN,
      "manual-review",
    );
  });
});
