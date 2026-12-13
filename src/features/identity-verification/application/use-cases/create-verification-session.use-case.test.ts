import { describe, expect, it, vi } from "vitest";
import type { VerificationRepository } from "../ports/verification.repository";
import { CreateVerificationSessionUseCase } from "./create-verification-session.use-case";

describe("CreateVerificationSessionUseCase", () => {
  it("pide la sesión al repositorio y pasa la señal de cancelación", async () => {
    const session = { token: "token-1", interviewId: "interview-1" };
    const repository: VerificationRepository = {
      createSession: vi.fn().mockResolvedValue(session),
    };
    const signal = new AbortController().signal;

    const result = await new CreateVerificationSessionUseCase(
      repository,
    ).execute(signal);

    expect(result).toEqual(session);
    expect(repository.createSession).toHaveBeenCalledWith(signal);
  });
});
