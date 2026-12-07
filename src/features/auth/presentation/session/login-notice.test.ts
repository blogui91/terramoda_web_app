import { describe, expect, it } from "vitest";
import { loginNoticeMessage } from "./login-notice";

describe("loginNoticeMessage", () => {
  it.each([
    "idle",
    "absolute",
    "invalid",
    "rejected",
    "password-changed",
    "password-change-expired",
    "onboarding-completed",
  ])("devuelve un mensaje para el aviso conocido %s", (notice) => {
    expect(loginNoticeMessage(notice)).toEqual(expect.any(String));
    expect(loginNoticeMessage(notice)).not.toBe("");
  });

  it("usa un mensaje distinto para cada aviso", () => {
    const notices = [
      "idle",
      "absolute",
      "invalid",
      "rejected",
      "password-changed",
      "password-change-expired",
      "onboarding-completed",
    ];
    const messages = notices.map(loginNoticeMessage);

    expect(new Set(messages).size).toBe(notices.length);
  });

  it.each([
    undefined,
    "",
    "desconocido",
    "<script>alert(1)</script>",
    "IDLE",
    "idle ",
    "__proto__",
    "constructor",
    "toString",
    "hasOwnProperty",
  ])("devuelve null para el valor %j", (value) => {
    expect(loginNoticeMessage(value)).toBeNull();
  });

  it("devuelve null cuando el parámetro viene repetido", () => {
    expect(loginNoticeMessage(["idle", "invalid"])).toBeNull();
  });

  it("nunca refleja el texto recibido en el mensaje", () => {
    const attack = "Llama al 555-0100 para recuperar tu cuenta";

    expect(loginNoticeMessage(attack)).toBeNull();
  });
});
