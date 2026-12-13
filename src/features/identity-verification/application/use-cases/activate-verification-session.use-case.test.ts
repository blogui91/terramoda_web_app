import { describe, expect, it, vi } from "vitest";
import type { IncodeSdk } from "../ports/incode.sdk";
import { ActivateVerificationSessionUseCase } from "./activate-verification-session.use-case";

function createSdkMock(): IncodeSdk {
  return {
    initialize: vi.fn().mockResolvedValue(undefined),
    activateSession: vi.fn().mockResolvedValue(undefined),
  };
}

describe("ActivateVerificationSessionUseCase", () => {
  it("inicializa el SDK antes de activar la sesión", async () => {
    const sdk = createSdkMock();

    await new ActivateVerificationSessionUseCase(sdk).execute("token-1");

    expect(sdk.activateSession).toHaveBeenCalledWith("token-1");
    expect(vi.mocked(sdk.initialize).mock.invocationCallOrder[0]).toBeLessThan(
      vi.mocked(sdk.activateSession).mock.invocationCallOrder[0],
    );
  });

  it.each([
    "",
    "   ",
  ])("rechaza un token vacío sin tocar el SDK (%j)", async (token) => {
    const sdk = createSdkMock();

    await expect(
      new ActivateVerificationSessionUseCase(sdk).execute(token),
    ).rejects.toThrow("Invalid session token");
    expect(sdk.initialize).not.toHaveBeenCalled();
  });
});
