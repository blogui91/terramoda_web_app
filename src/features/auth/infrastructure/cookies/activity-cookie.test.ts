import { describe, expect, it } from "vitest";
import { after, anActivity, NOW } from "../../test-support/fakes";
import { signValue } from "../security/signed-value";
import { decodeActivity, encodeActivity } from "./activity-cookie";

const SECRET = "a".repeat(43);

describe("encodeActivity / decodeActivity", () => {
  it("recupera la actividad original", () => {
    const activity = anActivity(NOW, after(NOW, 90));

    const decoded = decodeActivity(encodeActivity(activity, SECRET), SECRET);

    expect(decoded).toEqual(activity);
  });

  it("rechaza una cookie firmada con otro secreto", () => {
    const signed = encodeActivity(anActivity(), "b".repeat(43));

    expect(decodeActivity(signed, SECRET)).toBeNull();
  });

  it("rechaza una cookie editada a mano", () => {
    const signed = encodeActivity(anActivity(), SECRET);
    const [, signature] = signed.split(".");
    const forged = Buffer.from(
      JSON.stringify({ s: 1, a: 9_999_999_999_999 }),
    ).toString("base64url");

    expect(decodeActivity(`${forged}.${signature}`, SECRET)).toBeNull();
  });

  it("rechaza una firma válida de otro propósito (no se puede reutilizar otra cookie firmada)", () => {
    const payload = JSON.stringify({ s: NOW.getTime(), a: NOW.getTime() });

    expect(
      decodeActivity(signValue(payload, "otro", SECRET), SECRET),
    ).toBeNull();
  });

  it.each([
    ["no es JSON", "no-json"],
    ["no es un objeto", "[1,2]"],
    ["faltan campos", '{"s":1}'],
    ["los campos son texto", '{"s":"1","a":"2"}'],
    ["los campos no son enteros", '{"s":1.5,"a":2}'],
    ["los campos son negativos", '{"s":-1,"a":2}'],
    ["los campos son cero", '{"s":0,"a":0}'],
  ])("rechaza una firma válida con un contenido inválido: %s", (_name, payload) => {
    const signed = signValue(payload, "session-activity", SECRET);

    expect(decodeActivity(signed, SECRET)).toBeNull();
  });
});
