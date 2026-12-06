import "server-only";
import { LoginUseCase } from "./application/use-cases/login.use-case";
import { CookieSessionStore } from "./infrastructure/cookies/cookie-session.store";
import { EcomodaAuthGateway } from "./infrastructure/ecomoda/ecomoda-auth.gateway";

export function createLoginUseCase(): LoginUseCase {
  return new LoginUseCase(new EcomodaAuthGateway(), new CookieSessionStore());
}
