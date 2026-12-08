import { describe, expect, it } from "vitest";
import {
  aSession,
  createGatewayMock,
  InMemoryLinkTokenStore,
  LINK_TOKEN,
} from "../../test-support/fakes";
import { OnboardingGatewayError } from "../errors/onboarding-gateway-error";
import { OpenLinkUseCase } from "./open-link.use-case";

function setup(existingToken: string | null = null) {
  const gateway = createGatewayMock();
  const links = new InMemoryLinkTokenStore(existingToken);

  return { gateway, links, useCase: new OpenLinkUseCase(gateway, links) };
}

describe("OpenLinkUseCase", () => {
  it("guarda el token y devuelve la sesión cuando la liga es válida", async () => {
    const { gateway, links, useCase } = setup();
    const valid = { kind: "valid", session: aSession() } as const;
    gateway.lookupLink.mockResolvedValue(valid);

    await expect(useCase.execute(LINK_TOKEN)).resolves.toBe(valid);
    expect(gateway.lookupLink).toHaveBeenCalledWith(LINK_TOKEN);
    expect(links.saved).toEqual([LINK_TOKEN]);
  });

  it.each([
    { kind: "not-found" },
    { kind: "expired" },
  ] as const)("no guarda nada cuando la liga es %j", async (result) => {
    const { gateway, links, useCase } = setup();
    gateway.lookupLink.mockResolvedValue(result);

    await expect(useCase.execute(LINK_TOKEN)).resolves.toEqual(result);
    expect(links.saved).toEqual([]);
  });

  it("conserva la cookie vigente cuando se abre una liga vencida o desconocida", async () => {
    const { gateway, links, useCase } = setup("liga-vigente");
    gateway.lookupLink.mockResolvedValue({ kind: "expired" });

    await useCase.execute("liga-vieja");

    expect(links.token).toBe("liga-vigente");
    expect(links.cleared).toBe(0);
  });

  it("una liga válida reemplaza a la anterior", async () => {
    const { gateway, links, useCase } = setup("liga-anterior");
    gateway.lookupLink.mockResolvedValue({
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
    const { gateway, links, useCase } = setup();

    await expect(useCase.execute(token)).resolves.toEqual({
      kind: "not-found",
    });
    expect(gateway.lookupLink).not.toHaveBeenCalled();
    expect(links.saved).toEqual([]);
  });

  it("propaga los fallos del servicio sin guardar el token", async () => {
    const { gateway, links, useCase } = setup();
    gateway.lookupLink.mockRejectedValue(new OnboardingGatewayError("caído"));

    await expect(useCase.execute(LINK_TOKEN)).rejects.toBeInstanceOf(
      OnboardingGatewayError,
    );
    expect(links.saved).toEqual([]);
  });
});
