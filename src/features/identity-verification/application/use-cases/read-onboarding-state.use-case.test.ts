import { describe, expect, it } from "vitest";
import {
  aSession,
  createGatewayMock,
  InMemoryLinkTokenStore,
  LINK_TOKEN,
} from "../../test-support/fakes";
import { ReadOnboardingStateUseCase } from "./read-onboarding-state.use-case";

function setup(token: string | null) {
  const gateway = createGatewayMock();
  const links = new InMemoryLinkTokenStore(token);

  return {
    gateway,
    links,
    useCase: new ReadOnboardingStateUseCase(gateway, links),
  };
}

describe("ReadOnboardingStateUseCase", () => {
  it("devuelve no-link sin consultar a Core cuando no hay cookie", async () => {
    const { gateway, useCase } = setup(null);

    await expect(useCase.execute()).resolves.toEqual({ kind: "no-link" });
    expect(gateway.lookupLink).not.toHaveBeenCalled();
  });

  it.each([
    { kind: "valid", session: aSession({ nextStep: "additional-data" }) },
    { kind: "not-found" },
    { kind: "expired" },
  ] as const)("consulta a Core con el token de la cookie y devuelve %j", async (result) => {
    const { gateway, useCase } = setup(LINK_TOKEN);
    gateway.lookupLink.mockResolvedValue(result);

    await expect(useCase.execute()).resolves.toEqual(result);
    expect(gateway.lookupLink).toHaveBeenCalledWith(LINK_TOKEN);
  });

  it("no modifica la cookie, ni siquiera cuando la liga ya no sirve", async () => {
    const { gateway, links, useCase } = setup(LINK_TOKEN);
    gateway.lookupLink.mockResolvedValue({ kind: "expired" });

    await useCase.execute();

    expect(links.cleared).toBe(0);
    expect(links.saved).toEqual([]);
    expect(links.token).toBe(LINK_TOKEN);
  });
});
