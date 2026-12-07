import { describe, expect, it } from "vitest";
import { signValue, verifySignedValue } from "./signed-value";

const SECRET = "a".repeat(43);
const OTHER_SECRET = "b".repeat(43);

describe("signValue / verifySignedValue", () => {
  it("recupera el valor original cuando la firma es válida", () => {
    const signed = signValue('{"s":1,"a":2}', "purpose", SECRET);

    expect(verifySignedValue(signed, "purpose", SECRET)).toBe('{"s":1,"a":2}');
  });

  it("soporta valores con caracteres no ASCII", () => {
    const signed = signValue("sesión—ñ✓", "purpose", SECRET);

    expect(verifySignedValue(signed, "purpose", SECRET)).toBe("sesión—ñ✓");
  });

  it("es determinista para el mismo valor, propósito y secreto", () => {
    expect(signValue("x", "p", SECRET)).toBe(signValue("x", "p", SECRET));
  });

  it("rechaza un valor firmado con otro secreto", () => {
    const signed = signValue("x", "purpose", OTHER_SECRET);

    expect(verifySignedValue(signed, "purpose", SECRET)).toBeNull();
  });

  it("rechaza el mismo valor firmado para otro propósito", () => {
    const signed = signValue("x", "session-activity", SECRET);

    expect(verifySignedValue(signed, "otro-proposito", SECRET)).toBeNull();
  });

  it("rechaza un contenido modificado manteniendo la firma", () => {
    const [, signature] = signValue("original", "purpose", SECRET).split(".");
    const forgedPayload = Buffer.from("forjado", "utf-8").toString("base64url");

    expect(
      verifySignedValue(`${forgedPayload}.${signature}`, "purpose", SECRET),
    ).toBeNull();
  });

  it("rechaza una firma modificada", () => {
    const [payload, signature] = signValue("x", "purpose", SECRET).split(".");
    const flipped = `${signature.slice(0, -1)}${signature.endsWith("A") ? "B" : "A"}`;

    expect(
      verifySignedValue(`${payload}.${flipped}`, "purpose", SECRET),
    ).toBeNull();
  });

  it.each([
    ["una cadena vacía", ""],
    ["sin separador", "abcdef"],
    ["con tres partes", "a.b.c"],
    ["con firma vacía", "YWJj."],
    ["con firma de longitud incorrecta", "YWJj.AAAA"],
  ])("rechaza un valor mal formado: %s", (_name, value) => {
    expect(verifySignedValue(value, "purpose", SECRET)).toBeNull();
  });
});
