import { describe, expect, it } from "vitest";
import {
  createRepositoryMock,
  InMemoryLinkTokenStore,
  LINK_TOKEN,
} from "../../test-support/fakes";
import { FinishCaptureUseCase } from "./finish-capture.use-case";

function setup(token: string | null = LINK_TOKEN) {
  const repository = createRepositoryMock();
  const links = new InMemoryLinkTokenStore(token);
  const useCase = new FinishCaptureUseCase(repository, links);
  return { repository, links, useCase };
}

describe("FinishCaptureUseCase", () => {
  it('si !linkToken → devuelve { kind: "no-link" } y no llama a Core', async () => {
    const { repository, useCase } = setup(null);

    await expect(useCase.execute("any-interview-id")).resolves.toEqual({
      kind: "no-link",
    });

    expect(repository.finishCapture).not.toHaveBeenCalled();
  });

  it("camino principal → llama a Core con el linkToken y interviewId y devuelve su resultado", async () => {
    const { repository, useCase } = setup();
    const interviewId = "interview-123";
    const expectedResult = { kind: "finished", nextStep: "login" } as const;

    repository.finishCapture.mockResolvedValueOnce(expectedResult);

    await expect(useCase.execute(interviewId)).resolves.toEqual(expectedResult);

    expect(repository.finishCapture).toHaveBeenCalledWith(
      LINK_TOKEN,
      interviewId,
    );
  });
});
