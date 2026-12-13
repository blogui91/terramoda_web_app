import { describe, expect, it } from "vitest";
import type { CompleteOnboardingResult } from "../../domain/complete-onboarding-result";
import {
  aCompleteInput,
  createRepositoryMock,
  InMemoryLinkTokenStore,
  LINK_TOKEN,
} from "../../test-support/fakes";
import { CompleteOnboardingUseCase } from "./complete-onboarding.use-case";

function setup(token: string | null = LINK_TOKEN) {
  const repository = createRepositoryMock();
  const links = new InMemoryLinkTokenStore(token);

  return {
    repository,
    links,
    useCase: new CompleteOnboardingUseCase(repository, links),
  };
}

describe("CompleteOnboardingUseCase", () => {
  it("devuelve no-link sin llamar a Core cuando no hay cookie", async () => {
    const { repository, useCase } = setup(null);

    await expect(useCase.execute(aCompleteInput())).resolves.toEqual({
      kind: "no-link",
    });
    expect(repository.complete).not.toHaveBeenCalled();
  });

  it("envía a Core el token de la cookie y los datos tal cual", async () => {
    const { repository, useCase } = setup();
    const input = aCompleteInput();
    repository.complete.mockResolvedValue({ kind: "completed" });

    await useCase.execute(input);

    expect(repository.complete).toHaveBeenCalledWith(LINK_TOKEN, input);
  });

  it("borra la cookie de la liga cuando el alta se completó", async () => {
    const { repository, links, useCase } = setup();
    repository.complete.mockResolvedValue({ kind: "completed" });

    await expect(useCase.execute(aCompleteInput())).resolves.toEqual({
      kind: "completed",
    });
    expect(links.cleared).toBe(1);
    expect(links.token).toBeNull();
  });

  it.each<CompleteOnboardingResult>([
    { kind: "invalid-fields", fields: ["rfc"] },
    { kind: "duplicate", field: "email" },
    { kind: "already-registered" },
    { kind: "capture-pending" },
    { kind: "password-rejected" },
    { kind: "not-found" },
    { kind: "expired" },
  ])("conserva la cookie para poder corregir y reintentar cuando el resultado es %j", async (result) => {
    const { repository, links, useCase } = setup();
    repository.complete.mockResolvedValue(result);

    await expect(useCase.execute(aCompleteInput())).resolves.toEqual(result);
    expect(links.cleared).toBe(0);
    expect(links.token).toBe(LINK_TOKEN);
  });

  it("propaga los fallos del servicio sin borrar la cookie", async () => {
    const { repository, links, useCase } = setup();
    repository.complete.mockRejectedValue(new Error("caído"));

    await expect(useCase.execute(aCompleteInput())).rejects.toThrow("caído");
    expect(links.cleared).toBe(0);
  });
});
