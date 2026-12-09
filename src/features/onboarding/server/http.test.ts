import { describe, expect, it } from "vitest";
import { isSameOrigin } from "./http";

function request(headers: Record<string, string>) {
  return new Request("http://localhost:3100/api/onboarding/capture/finish", {
    method: "POST",
    headers,
  });
}

describe("isSameOrigin", () => {
  it("acepta un Origin que coincide con el host", () => {
    expect(
      isSameOrigin(
        request({ origin: "http://localhost:3100", host: "localhost:3100" }),
      ),
    ).toBe(true);
  });

  it("rechaza un Origin de otro sitio", () => {
    expect(
      isSameOrigin(
        request({ origin: "https://malo.test", host: "localhost:3100" }),
      ),
    ).toBe(false);
  });

  it("rechaza un Origin ilegible", () => {
    expect(
      isSameOrigin(request({ origin: "no-es-url", host: "localhost:3100" })),
    ).toBe(false);
  });

  it("sin Origin, acepta solo Sec-Fetch-Site same-origin", () => {
    expect(isSameOrigin(request({ "sec-fetch-site": "same-origin" }))).toBe(
      true,
    );
    expect(isSameOrigin(request({ "sec-fetch-site": "cross-site" }))).toBe(
      false,
    );
  });

  it("sin ninguna de las dos señales, rechaza", () => {
    expect(isSameOrigin(request({}))).toBe(false);
  });
});
