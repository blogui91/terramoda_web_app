import { describe, expect, it } from "vitest";
import {
  createRepositoryMock,
  InMemoryLinkTokenStore,
  LINK_TOKEN,
} from "../../test-support/fakes";
import { StartCaptureUseCase } from "./start-capture.use-case";

function setup(token: string | null = LINK_TOKEN) {
  const repository = createRepositoryMock();
  const links = new InMemoryLinkTokenStore(token);
  const useCase = new StartCaptureUseCase(repository, links);
  return { repository, links, useCase };
}

describe("StartCaptureUseCase", () => {
  it("devuelve no-link sin llamar a Core cuando no hay token", async () => {
    const { repository, useCase } = setup(null);

    await expect(useCase.execute()).resolves.toEqual({ kind: "no-link" });
    expect(repository.startCapture).not.toHaveBeenCalled();
  });

  it("llama a Core con el token y devuelve su resultado", async () => {
    const { repository, useCase } = setup();
    const expectedResult = {
      kind: "started",
      session: { sdkToken: "sdk", expiresAt: "2026-12-15T10:00:00Z" },
    } as const;
    repository.startCapture.mockResolvedValue(expectedResult);

    await expect(useCase.execute()).resolves.toEqual(expectedResult);
    expect(repository.startCapture).toHaveBeenCalledWith(LINK_TOKEN);
  });

  it("propaga el error que devuelve Core sin modificaciones", async () => {
    const { repository, useCase } = setup();
    const error = new Error("core failure");
    repository.startCapture.mockRejectedValue(error);

    await expect(useCase.execute()).rejects.toThrow(error);
    expect(repository.startCapture).toHaveBeenCalledWith(LINK_TOKEN);
  });
});
