import { NextRequest, NextResponse } from "next/server";
import { describe, expect, it } from "vitest";
import { AUTH_COOKIE, baseCookieOptions } from "./auth-cookies";
import { ProxyCookieJar } from "./proxy-cookie.jar";

function requestWith(cookies: Record<string, string> = {}): NextRequest {
  const header = Object.entries(cookies)
    .map(([name, value]) => `${name}=${value}`)
    .join("; ");

  return new NextRequest("http://localhost:3000/", {
    headers: header ? { cookie: header } : {},
  });
}

describe("ProxyCookieJar", () => {
  it("lee las cookies que llegaron en la petición", () => {
    const jar = new ProxyCookieJar(
      requestWith({ [AUTH_COOKIE.access]: "abc" }),
    );

    expect(jar.get(AUTH_COOKIE.access)).toBe("abc");
    expect(jar.get(AUTH_COOKIE.refresh)).toBeUndefined();
  });

  it("lo que se escribe se puede volver a leer dentro de la misma petición", () => {
    const jar = new ProxyCookieJar(
      requestWith({ [AUTH_COOKIE.access]: "viejo" }),
    );

    jar.set(AUTH_COOKIE.access, "nuevo", baseCookieOptions());

    expect(jar.get(AUTH_COOKIE.access)).toBe("nuevo");
  });

  it("una cookie borrada se lee como ausente aunque la petición la traiga", () => {
    const jar = new ProxyCookieJar(
      requestWith({ [AUTH_COOKIE.access]: "abc" }),
    );

    jar.delete(AUTH_COOKIE.access);

    expect(jar.get(AUTH_COOKIE.access)).toBeUndefined();
  });

  it("no toca la respuesta hasta que se aplica", () => {
    const jar = new ProxyCookieJar(requestWith());
    const response = NextResponse.next();

    jar.set(AUTH_COOKIE.access, "nuevo", baseCookieOptions());

    expect(response.headers.get("set-cookie")).toBeNull();
  });

  it("aplica las cookies escritas a la respuesta con sus atributos", () => {
    const jar = new ProxyCookieJar(requestWith());
    const expires = new Date("2030-01-01T00:00:00.000Z");

    jar.set(AUTH_COOKIE.access, "nuevo", { ...baseCookieOptions(), expires });
    const response = jar.applyTo(NextResponse.next());
    const cookie = response.cookies.get(AUTH_COOKIE.access);

    expect(cookie?.value).toBe("nuevo");
    expect(cookie).toMatchObject({
      httpOnly: true,
      sameSite: "strict",
      path: "/",
      expires,
    });
  });

  it("aplica los borrados como cookies vacías con Max-Age=0 y las mismas opciones base", () => {
    const jar = new ProxyCookieJar(
      requestWith({ [AUTH_COOKIE.access]: "abc" }),
    );

    jar.delete(AUTH_COOKIE.access);
    const response = jar.applyTo(NextResponse.next());
    const header = response.headers.get("set-cookie") ?? "";

    expect(response.cookies.get(AUTH_COOKIE.access)?.value).toBe("");
    expect(header).toContain("Max-Age=0");
    expect(header).toContain("HttpOnly");
    expect(header).toContain("SameSite=strict");
    expect(header).toContain("Path=/");
  });

  it("si se escribe y luego se borra la misma cookie gana el borrado", () => {
    const jar = new ProxyCookieJar(requestWith());

    jar.set(AUTH_COOKIE.access, "temporal", baseCookieOptions());
    jar.delete(AUTH_COOKIE.access);
    const response = jar.applyTo(NextResponse.next());

    expect(response.cookies.get(AUTH_COOKIE.access)?.value).toBe("");
    expect(response.headers.get("set-cookie")).toContain("Max-Age=0");
  });

  it("devuelve la misma respuesta que recibió", () => {
    const jar = new ProxyCookieJar(requestWith());
    const response = NextResponse.next();

    expect(jar.applyTo(response)).toBe(response);
  });
});
