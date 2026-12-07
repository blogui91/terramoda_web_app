import {
  createLocalJWKSet,
  exportJWK,
  generateKeyPair,
  importJWK,
  type JWK,
  type JWTPayload,
  SignJWT,
} from "jose";
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

const keyset = vi.hoisted(() => ({
  current: undefined as undefined | ((...args: unknown[]) => unknown),
}));

vi.mock("jose", async (importOriginal) => {
  const actual = await importOriginal<typeof import("jose")>();

  return {
    ...actual,
    createRemoteJWKSet:
      () =>
      (...args: unknown[]) =>
        keyset.current?.(...args),
  };
});

import { JoseTokenVerifier } from "./jose-token.verifier";

const ISSUER = "http://127.0.0.1:4010/spokes/terramoda";
const AUDIENCE = "terramoda-core-api";

let signingKey: CryptoKey;
let otherKey: CryptoKey;
let rs384Key: CryptoKey;

const nowSeconds = () => Math.floor(Date.now() / 1000);

async function sign(
  claims: JWTPayload = {},
  options: {
    key?: CryptoKey;
    alg?: string;
    issuer?: string;
    audience?: string;
    expiresAt?: number | null;
    subject?: string | null;
  } = {},
): Promise<string> {
  const jwt = new SignJWT({
    role: "User",
    tid: "terramoda",
    token_type: "user_session",
    ...claims,
  })
    .setProtectedHeader({ alg: options.alg ?? "RS256", kid: "key-1" })
    .setIssuer(options.issuer ?? ISSUER)
    .setAudience(options.audience ?? AUDIENCE)
    .setIssuedAt(nowSeconds() - 10);

  if (options.subject !== null) jwt.setSubject(options.subject ?? "user-1");
  if (options.expiresAt !== null) {
    jwt.setExpirationTime(options.expiresAt ?? nowSeconds() + 900);
  }

  return jwt.sign(options.key ?? signingKey);
}

describe("JoseTokenVerifier", () => {
  beforeAll(async () => {
    const pair = await generateKeyPair("RS256", { extractable: true });
    const other = await generateKeyPair("RS256");
    const publicJwk: JWK = {
      ...(await exportJWK(pair.publicKey)),
      kid: "key-1",
      use: "sig",
    };

    signingKey = pair.privateKey;
    otherKey = other.privateKey;
    rs384Key = (await importJWK(
      await exportJWK(pair.privateKey),
      "RS384",
    )) as CryptoKey;
    keyset.current = createLocalJWKSet({ keys: [publicJwk] }) as never;
  });

  beforeEach(() => {
    vi.stubEnv("AUTH_SERVICE_URL", "http://127.0.0.1:4010");
    vi.stubEnv("AUTH_ECOMODA_SPOKE_CODE", "terramoda");
    vi.stubEnv("AUTH_ECOMODA_ISSUER", "http://127.0.0.1:4010");
    vi.stubEnv("AUTH_ECOMODA_AUDIENCE", AUDIENCE);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  const verify = (token: string) =>
    new JoseTokenVerifier().verifyAccessToken(token);

  it("acepta un token válido y expone solo id, rol y vencimiento", async () => {
    const expiresAt = nowSeconds() + 900;

    const result = await verify(await sign({}, { expiresAt }));

    expect(result).toEqual({
      status: "valid",
      user: { id: "user-1", role: "employee" },
      expiresAt: new Date(expiresAt * 1000),
    });
  });

  it("traduce role Admin a admin", async () => {
    const result = await verify(await sign({ role: "Admin" }));

    expect(result).toMatchObject({ status: "valid", user: { role: "admin" } });
  });

  it("acepta el emisor base de Ecomoda además del emisor del spoke", async () => {
    const result = await verify(
      await sign({}, { issuer: "http://127.0.0.1:4010" }),
    );

    expect(result.status).toBe("valid");
  });

  it("distingue un token expirado de uno inválido", async () => {
    const result = await verify(
      await sign({}, { expiresAt: nowSeconds() - 60 }),
    );

    expect(result).toEqual({ status: "expired" });
  });

  it.each([
    ["una audiencia distinta", { audience: "otra-api" }, {}],
    ["un emisor desconocido", { issuer: "https://evil.example.com" }, {}],
    ["otro tenant", {}, { tid: "otro" }],
    ["otro tipo de token", {}, { token_type: "mfa_challenge" }],
    ["un rol desconocido", {}, { role: "Root" }],
    ["sin rol", {}, { role: undefined }],
    ["contraseña temporal pendiente", {}, { pwd_change_required: true }],
    ["sin sujeto", { subject: null }, {}],
    ["sin vencimiento", { expiresAt: null }, {}],
  ] as const)("marca como inválido un token con %s", async (_name, options, claims) => {
    const result = await verify(await sign({ ...claims }, { ...options }));

    expect(result).toEqual({ status: "invalid" });
  });

  it("marca como inválido un token firmado con otra clave", async () => {
    const result = await verify(await sign({}, { key: otherKey }));

    expect(result).toEqual({ status: "invalid" });
  });

  it("rechaza un algoritmo distinto de RS256 aunque la firma sea válida con la clave publicada", async () => {
    const token = await sign({}, { key: rs384Key, alg: "RS384" });

    expect(await verify(token)).toEqual({ status: "invalid" });
  });

  it("marca como inválido un token HS256 firmado con un secreto compartido", async () => {
    const token = await new SignJWT({
      role: "User",
      tid: "terramoda",
      token_type: "user_session",
    })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuer(ISSUER)
      .setAudience(AUDIENCE)
      .setSubject("user-1")
      .setExpirationTime(nowSeconds() + 900)
      .sign(new TextEncoder().encode("secreto-de-prueba-de-32-bytes-minimo!!"));

    expect(await verify(token)).toEqual({ status: "invalid" });
  });

  it("marca como inválido un token con alg none", async () => {
    const encode = (value: object) =>
      Buffer.from(JSON.stringify(value)).toString("base64url");
    const token = `${encode({ alg: "none" })}.${encode({
      iss: ISSUER,
      aud: AUDIENCE,
      sub: "user-1",
      role: "User",
      tid: "terramoda",
      token_type: "user_session",
      exp: nowSeconds() + 900,
    })}.`;

    expect(await verify(token)).toEqual({ status: "invalid" });
  });

  it.each([
    "",
    "basura",
    "a.b.c",
  ])("marca como inválido el valor mal formado %j", async (token) => {
    expect(await verify(token)).toEqual({ status: "invalid" });
  });
});
