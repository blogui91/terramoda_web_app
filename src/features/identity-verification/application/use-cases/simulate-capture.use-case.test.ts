import { describe, expect, it } from "vitest";
import type { VerificationStatus } from "../../domain/onboarding-session";
import {
  createSimulatorMock,
  InMemoryLinkTokenStore,
  LINK_TOKEN,
} from "../../test-support/fakes";
import { SimulateCaptureUseCase } from "./simulate-capture.use-case";

function setup(token: string | null = LINK_TOKEN) {
  const simulator = createSimulatorMock();
  const links = new InMemoryLinkTokenStore(token);
  const useCase = new SimulateCaptureUseCase(simulator, links);
  return { simulator, links, useCase };
}

describe("SimulateCaptureUseCase", () => {
  it('si !linkToken → devuelve { kind: "no-link" } y no llama al simulador', async () => {
    const { simulator, useCase } = setup(null);

    await expect(
      useCase.execute("pending" as VerificationStatus),
    ).resolves.toEqual({
      kind: "no-link",
    });

    expect(simulator.simulate).not.toHaveBeenCalled();
  });

  it("camino principal → devuelve el resultado de this.simulator.simulate(linkToken, result)", async () => {
    const { simulator, useCase } = setup();
    const expectedResult = { kind: "finished", nextStep: "login" } as const;
    simulator.simulate.mockResolvedValue(expectedResult);

    const result = await useCase.execute("approved" as VerificationStatus);

    expect(result).toBe(expectedResult);
    expect(simulator.simulate).toHaveBeenCalledWith(LINK_TOKEN, "approved");
  });

  it("si this.simulator.simulate(linkToken, result) falla → el error se propaga sin cambios", async () => {
    const { simulator, useCase } = setup();
    const error = new Error("simulator error");
    simulator.simulate.mockRejectedValue(error);

    await expect(
      useCase.execute("manual-review" as VerificationStatus),
    ).rejects.toThrowError(error);
    expect(simulator.simulate).toHaveBeenCalledWith(
      LINK_TOKEN,
      "manual-review",
    );
  });
});
