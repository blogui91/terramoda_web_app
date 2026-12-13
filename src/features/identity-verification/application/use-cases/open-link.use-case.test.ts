import { describe, expect, it } from "vitest";
import {
  aSession,
  createRepositoryMock,
  InMemoryLinkTokenStore,
  LINK_TOKEN,
} from "../../test-support/fakes";
import { OnboardingRepositoryError } from "../errors/onboarding-repository.error";
import { OpenLinkUseCase } from "./open-link.use-case";

function setup(existingToken: string | null = null) {
  const repository = createRepositoryMock();
  const links = new InMemoryLinkTokenStore(existingToken);

  return { repository, links, useCase: new OpenLinkUseCase(repository, links) };
}

describe("OpenLinkUseCase", () => {
  it("guarda el token y devuelve la sesión cuando la liga es válida", async () => {
    const { repository, links, useCase } = setup();
    const valid = { kind: "valid", session: aSession() } as const;
    repository.lookupLink.mockResolvedValue(valid);

    await expect(useCase.execute(LINK_TOKEN)).resolves.toBe(valid);
    expect(repository.lookupLink).toHaveBeenCalledWith(LINK_TOKEN);
    expect(links.saved).toEqual([LINK_TOKEN]);
  });

  it.each([
    { kind: "not-found" },
    { kind: "expired" },
  ] as const)("no guarda nada cuando la liga es %j", async (result) => {
    const { repository, links, useCase } = setup();
    repository.lookupLink.mockResolvedValue(result);

    await expect(useCase.execute(LINK_TOKEN)).resolves.toEqual(result);
    expect(links.saved).toEqual([]);
  });

  it("conserva la cookie vigente cuando se abre una liga vencida o desconocida", async () => {
    const { repository, links, useCase } = setup("liga-vigente");
    repository.lookupLink.mockResolvedValue({ kind: "expired" });

    await useCase.execute("liga-vieja");

    expect(links.token).toBe("liga-vigente");
    expect(links.cleared).toBe(0);
  });

  it("una liga válida reemplaza a la anterior", async () => {
    const { repository, links, useCase } = setup("liga-anterior");
    repository.lookupLink.mockResolvedValue({
      kind: "valid",
      session: aSession(),
    });

    await useCase.execute(LINK_TOKEN);

    expect(links.token).toBe(LINK_TOKEN);
  });

  it.each([
    ["vacío", ""],
    ["solo espacios", "   "],
    ["demasiado largo", "a".repeat(513)],
  ])("trata un token %s como desconocido sin consultar a Core", async (_name, token) => {
    const { repository, links, useCase } = setup();

    await expect(useCase.execute(token)).resolves.toEqual({
      kind: "not-found",
    });
    expect(repository.lookupLink).not.toHaveBeenCalled();
    expect(links.saved).toEqual([]);
  });

  it("propaga los fallos del servicio sin guardar el token", async () => {
    const { repository, links, useCase } = setup();
    repository.lookupLink.mockRejectedValue(
      new OnboardingRepositoryError("caído"),
    );

    await expect(useCase.execute(LINK_TOKEN)).rejects.toBeInstanceOf(
      OnboardingRepositoryError,
    );
    expect(links.saved).toEqual([]);
  });
});
