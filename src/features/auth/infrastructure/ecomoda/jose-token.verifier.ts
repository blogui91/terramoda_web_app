import "server-only";

import { createRemoteJWKSet, errors, jwtVerify } from "jose";
import type {
  TokenVerification,
  TokenVerifier,
} from "../../application/ports/token-verifier";
import { ROLES, type Role } from "../../domain/role";
import { getEcomodaConfig } from "./ecomoda.config";

const roleByClaim: Record<string, Role> = {
  Admin: "admin",
  User: "employee",
};

let jwks: ReturnType<typeof createRemoteJWKSet> | undefined;

function getJwks(url: string) {
  jwks ??= createRemoteJWKSet(new URL(url));

  return jwks;
}

export class JoseTokenVerifier implements TokenVerifier {
  async verifyAccessToken(token: string): Promise<TokenVerification> {
    const { issuers, audience, jwksUrl, spokeCode } = getEcomodaConfig();

    try {
      const { payload } = await jwtVerify(token, getJwks(jwksUrl), {
        algorithms: ["RS256"],
        issuer: issuers,
        audience,
      });

      const role = roleByClaim[String(payload.role)];

      if (
        !payload.sub ||
        !role ||
        !ROLES.includes(role) ||
        payload.tid !== spokeCode ||
        typeof payload.exp !== "number" ||
        payload.token_type !== "user_session" ||
        payload.pwd_change_required === true
      ) {
        return { status: "invalid" };
      }

      return {
        status: "valid",
        user: { id: payload.sub, role },
        expiresAt: new Date(payload.exp * 1000),
      };
    } catch (error) {
      if (error instanceof errors.JWTExpired) {
        return { status: "expired" };
      }

      return { status: "invalid" };
    }
  }
}
