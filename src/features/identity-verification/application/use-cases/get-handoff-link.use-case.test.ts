import { describe, expect, it } from "vitest";
import { InMemoryLinkTokenStore, LINK_TOKEN } from "../../test-support/fakes";
import { GetHandoffLinkUseCase } from "./get-handoff-link.use-case";

const ORIGIN = "https://app.terramoda.co";

describe("GetHandoffLinkUseCase", () => {
  it("devuelve la liga armada con el origen configurado", async () => {
    const useCase = new GetHandoffLinkUseCase(
      new InMemoryLinkTokenStore(LINK_TOKEN),
      ORIGIN,
    );

    await expect(useCase.execute()).resolves.toEqual({
      kind: "ready",
      url: `${ORIGIN}/onboarding/${LINK_TOKEN}`,
    });
  });

  it("responde no-link si no hay cookie de liga", async () => {
    const useCase = new GetHandoffLinkUseCase(
      new InMemoryLinkTokenStore(null),
      ORIGIN,
    );

    await expect(useCase.execute()).resolves.toEqual({ kind: "no-link" });
  });

  it("responde no-link si el token guardado no es plausible", async () => {
    const useCase = new GetHandoffLinkUseCase(
      new InMemoryLinkTokenStore("   "),
      ORIGIN,
    );

    await expect(useCase.execute()).resolves.toEqual({ kind: "no-link" });
  });

  it("no modifica ni borra la cookie de la liga", async () => {
    const links = new InMemoryLinkTokenStore(LINK_TOKEN);

    await new GetHandoffLinkUseCase(links, ORIGIN).execute();

    expect(links.token).toBe(LINK_TOKEN);
    expect(links.cleared).toBe(0);
    expect(links.saved).toEqual([]);
  });
});
