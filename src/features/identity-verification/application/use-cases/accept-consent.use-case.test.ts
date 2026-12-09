import { describe, expect, it } from "vitest";
import type { AcceptConsentResult } from "../../domain/consent-result";
import {
  createGatewayMock,
  InMemoryLinkTokenStore,
  LINK_TOKEN,
} from "../../test-support/fakes";
import { AcceptConsentUseCase } from "./accept-consent.use-case";

function setup(token: string | null = LINK_TOKEN) {
  const gateway = createGatewayMock();
  const links = new InMemoryLinkTokenStore(token);

  return { gateway, links, useCase: new AcceptConsentUseCase(gateway, links) };
}

describe("AcceptConsentUseCase", () => {
  it("devuelve no-link sin llamar a Core cuando no hay cookie", async () => {
    const { gateway, useCase } = setup(null);

    await expect(useCase.execute()).resolves.toEqual({ kind: "no-link" });
    expect(gateway.acceptConsent).not.toHaveBeenCalled();
  });

  it("registra la aceptación con el token de la cookie", async () => {
    const { gateway, useCase } = setup();
    gateway.acceptConsent.mockResolvedValue({ kind: "accepted" });

    await expect(useCase.execute()).resolves.toEqual({ kind: "accepted" });
    expect(gateway.acceptConsent).toHaveBeenCalledWith(LINK_TOKEN);
  });

  it.each([
    { kind: "conflict" },
    { kind: "not-found" },
    { kind: "expired" },
  ] as const satisfies readonly AcceptConsentResult[])("devuelve %j tal cual", async (result) => {
    const { gateway, useCase } = setup();
    gateway.acceptConsent.mockResolvedValue(result);

    await expect(useCase.execute()).resolves.toEqual(result);
  });

  it("no borra la cookie: la liga sigue siendo necesaria para los pasos que faltan", async () => {
    const { gateway, links, useCase } = setup();
    gateway.acceptConsent.mockResolvedValue({ kind: "accepted" });

    await useCase.execute();

    expect(links.cleared).toBe(0);
  });
});
