import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { OnboardingRepositoryError } from "../../application/errors/onboarding-repository.error";
import {
  apiPath,
  getJson,
  invalidBody,
  postJson,
  readJson,
  readProblem,
  unexpectedStatus,
} from "./terramoda-core.http";

describe("terramoda-core.http", () => {
  const fetchMock = vi.fn<typeof fetch>();
  const body = { ok: true };

  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify(body), { status: 200 }),
    );
    vi.stubEnv("TERRAMODA_CORE_URL", "http://localhost");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.clearAllMocks();
  });

  it("devuelve la URL base", () => {
    expect(apiPath("foo")).toBe("/api/v1/foo");
  });

  it("getJson llama a request con método GET", async () => {
    await getJson("/test");
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe("http://localhost/test");
    expect(init?.method).toBe("GET");
  });

  it("postJson llama a request con método POST y cuerpo JSON", async () => {
    const payload = { a: 1 };
    await postJson("/post", payload);
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe("http://localhost/post");
    expect(init?.method).toBe("POST");
    expect(init?.headers).toEqual({
      "Content-Type": "application/json",
      Accept: "application/json",
    });
    expect(init?.body).toBe(JSON.stringify(payload));
  });

  it("readJson devuelve el cuerpo JSON", async () => {
    const res = new Response(JSON.stringify(body), { status: 200 });
    const result = await readJson(res);
    expect(result).toEqual(body);
  });

  it("readJson lanza OnboardingRepositoryError cuando la respuesta no es JSON", async () => {
    const res = new Response("not json", { status: 200 });
    await expect(readJson(res)).rejects.toThrowError(
      new OnboardingRepositoryError(
        "El servicio de onboarding devolvió una respuesta que no es JSON",
      ),
    );
  });

  it("readProblem devuelve datos parseados cuando la respuesta es válida", async () => {
    const problem = { missing_fields: ["foo"], next_step: "bar" };
    const res = new Response(JSON.stringify(problem), { status: 400 });
    const result = await readProblem(res);
    expect(result).toEqual(problem);
  });

  it("readProblem devuelve objeto vacío cuando la respuesta no coincide con el esquema", async () => {
    const res = new Response(JSON.stringify({ unknown: "value" }), {
      status: 400,
    });
    const result = await readProblem(res);
    expect(result).toEqual({});
  });

  it("readProblem devuelve objeto vacío cuando la respuesta no es JSON", async () => {
    const res = new Response("not json", { status: 400 });
    const result = await readProblem(res);
    expect(result).toEqual({});
  });

  it("unexpectedStatus devuelve OnboardingRepositoryError con el código", () => {
    const err = unexpectedStatus(404);
    expect(err).toBeInstanceOf(OnboardingRepositoryError);
    expect(err.message).toBe("El servicio de onboarding respondió 404");
  });

  it("invalidBody devuelve OnboardingRepositoryError con los campos inválidos", () => {
    const schema = z.object({ a: z.string() });
    const error = schema.safeParse({ a: 1 }).error as z.ZodError;
    const err = invalidBody(error);
    expect(err).toBeInstanceOf(OnboardingRepositoryError);
    expect(err.message).toBe(
      "Respuesta inesperada del servicio de onboarding. Campos inválidos: a",
    );
  });
});
