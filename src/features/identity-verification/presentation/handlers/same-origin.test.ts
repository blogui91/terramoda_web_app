import { describe, expect, it } from "vitest";
import { isSameOrigin } from "./same-origin";

function request(headers: Record<string, string>) {
  return new Request("http://localhost:3000/api/onboarding/capture/finish", {
    method: "POST",
    headers,
  });
}

describe("isSameOrigin", () => {
  it("acepta un Origin cuyo host coincide con el de la petición", () => {
    expect(
      isSameOrigin(
        request({ origin: "http://localhost:3000", host: "localhost:3000" }),
      ),
    ).toBe(true);
  });

  it.each([
    ["otro dominio", "https://evil.example"],
    ["mismo host con otro puerto", "http://localhost:4000"],
    ["subdominio", "http://x.localhost:3000"],
    ["no es una URL", "not a url"],
    ["null (contexto opaco)", "null"],
  ])("rechaza un Origin de %s", (_name, origin) => {
    expect(isSameOrigin(request({ origin, host: "localhost:3000" }))).toBe(
      false,
    );
  });

  it("rechaza un Origin sin cabecera Host con la que compararlo", () => {
    const req = new Request("http://localhost:3000/x", {
      method: "POST",
      headers: { origin: "http://localhost:3000" },
    });

    // En Node, Request no agrega Host por sí sola.
    expect(isSameOrigin(req)).toBe(false);
  });

  it("sin Origin, acepta solo Sec-Fetch-Site: same-origin", () => {
    expect(isSameOrigin(request({ "sec-fetch-site": "same-origin" }))).toBe(
      true,
    );
  });

  it.each([
    "cross-site",
    "same-site",
    "none",
    "",
  ])("sin Origin, rechaza Sec-Fetch-Site: %j", (value) => {
    expect(isSameOrigin(request({ "sec-fetch-site": value }))).toBe(false);
  });

  it("falla cerrada cuando no viene ninguna de las dos cabeceras", () => {
    expect(isSameOrigin(request({}))).toBe(false);
  });

  it("el Origin manda sobre Sec-Fetch-Site", () => {
    expect(
      isSameOrigin(
        request({
          origin: "https://evil.example",
          host: "localhost:3000",
          "sec-fetch-site": "same-origin",
        }),
      ),
    ).toBe(false);
  });
});
