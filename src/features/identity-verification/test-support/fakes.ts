import { vi } from "vitest";
import type { CaptureSimulator } from "../application/ports/capture.simulator";
import type { LinkTokenStore } from "../application/ports/link-token.store";
import type { OnboardingRepository } from "../application/ports/onboarding.repository";
import type { CompleteOnboardingInput } from "../domain/additional-data";
import type { OnboardingSession } from "../domain/onboarding-session";
import type {
  CookieJar,
  CookieOptions,
} from "../infrastructure/cookies/cookie-jar";

export const LINK_TOKEN = "demo-valid-001";

export function aSession(
  override: Partial<OnboardingSession> = {},
): OnboardingSession {
  return {
    fullName: "María Fernanda López Ruiz",
    organizationName: "Compañía SA de CV",
    employeeNumber: "00123",
    nextStep: "capture",
    verificationStatus: "pending",
    ...override,
  };
}

export function aCompleteInput(
  override: Partial<CompleteOnboardingInput["data"]> = {},
): CompleteOnboardingInput {
  return {
    data: {
      email: "maria@example.com",
      rfc: "LORM900101AB1",
      curp: "LORM900101MDFPZR09",
      bloodType: "O+",
      address: {
        street: "Av. Reforma",
        exteriorNumber: "100",
        interiorNumber: null,
        neighborhood: "Juárez",
        postalCode: "06600",
        municipality: "Cuauhtémoc",
        state: "CDMX",
      },
      ...override,
    },
    password: "Nueva-Clave#2026x",
  };
}

export function createRepositoryMock() {
  return {
    lookupLink: vi.fn<OnboardingRepository["lookupLink"]>(),
    acceptConsent: vi.fn<OnboardingRepository["acceptConsent"]>(),
    startCapture: vi.fn<OnboardingRepository["startCapture"]>(),
    finishCapture: vi.fn<OnboardingRepository["finishCapture"]>(),
    complete: vi.fn<OnboardingRepository["complete"]>(),
  } satisfies OnboardingRepository;
}

export function createSimulatorMock() {
  return {
    simulate: vi.fn<CaptureSimulator["simulate"]>(),
  } satisfies CaptureSimulator;
}

export class InMemoryLinkTokenStore implements LinkTokenStore {
  readonly saved: string[] = [];
  cleared = 0;

  constructor(public token: string | null = null) {}

  async save(linkToken: string): Promise<void> {
    this.saved.push(linkToken);
    this.token = linkToken;
  }

  async read(): Promise<string | null> {
    return this.token;
  }

  async clear(): Promise<void> {
    this.cleared += 1;
    this.token = null;
  }
}

export class FakeCookieJar implements CookieJar {
  readonly cookies = new Map<
    string,
    { value: string; options?: CookieOptions }
  >();
  readonly deleted: string[] = [];

  constructor(initial: Record<string, string> = {}) {
    for (const [name, value] of Object.entries(initial)) {
      this.cookies.set(name, { value });
    }
  }

  get(name: string): string | undefined {
    return this.cookies.get(name)?.value;
  }

  set(name: string, value: string, options: CookieOptions): void {
    this.cookies.set(name, { value, options });
  }

  delete(name: string): void {
    this.deleted.push(name);
    this.cookies.delete(name);
  }

  optionsOf(name: string): CookieOptions | undefined {
    return this.cookies.get(name)?.options;
  }
}
