import { describe, expect, it } from "vitest";
import {
  aSession,
  createRepositoryMock,
  InMemoryLinkTokenStore,
  LINK_TOKEN,
} from "../../test-support/fakes";
import { ReadOnboardingStateUseCase } from "./read-onboarding-state.use-case";

function setup(token: string | null) {
  const repository = createRepositoryMock();
  const links = new InMemoryLinkTokenStore(token);

  return {
    repository,
    links,
    useCase: new ReadOnboardingStateUseCase(repository, links),
  };
}

describe("ReadOnboardingStateUseCase", () => {
  it("devuelve no-link sin consultar a Core cuando no hay cookie", async () => {
    const { repository, useCase } = setup(null);

    await expect(useCase.execute()).resolves.toEqual({ kind: "no-link" });
    expect(repository.lookupLink).not.toHaveBeenCalled();
  });

  it.each([
    { kind: "valid", session: aSession({ nextStep: "additional-data" }) },
    { kind: "not-found" },
    { kind: "expired" },
  ] as const)("consulta a Core con el token de la cookie y devuelve %j", async (result) => {
    const { repository, useCase } = setup(LINK_TOKEN);
    repository.lookupLink.mockResolvedValue(result);

    await expect(useCase.execute()).resolves.toEqual(result);
    expect(repository.lookupLink).toHaveBeenCalledWith(LINK_TOKEN);
  });

  it("no modifica la cookie, ni siquiera cuando la liga ya no sirve", async () => {
    const { repository, links, useCase } = setup(LINK_TOKEN);
    repository.lookupLink.mockResolvedValue({ kind: "expired" });

    await useCase.execute();

    expect(links.cleared).toBe(0);
    expect(links.saved).toEqual([]);
    expect(links.token).toBe(LINK_TOKEN);
  });
});
