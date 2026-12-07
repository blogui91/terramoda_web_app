import { describe, expect, it } from "vitest";
import { after } from "../test-support/fakes";
import {
  ABSOLUTE_TIMEOUT_SECONDS,
  checkActivity,
  IDLE_TIMEOUT_SECONDS,
  startActivity,
  touchActivity,
} from "./session-activity";

const START = new Date("2026-01-01T09:00:00.000Z");

describe("checkActivity", () => {
  it("está activa justo al iniciar", () => {
    expect(checkActivity(startActivity(START), START)).toBe("active");
  });

  it("sigue activa un segundo antes del límite de inactividad", () => {
    const activity = startActivity(START);

    expect(
      checkActivity(activity, after(START, IDLE_TIMEOUT_SECONDS - 1)),
    ).toBe("active");
  });

  it("expira por inactividad exactamente en el límite", () => {
    const activity = startActivity(START);

    expect(checkActivity(activity, after(START, IDLE_TIMEOUT_SECONDS))).toBe(
      "idle-expired",
    );
  });

  it("la actividad reciente reinicia el reloj de inactividad", () => {
    const touched = touchActivity(startActivity(START), after(START, 240));

    expect(
      checkActivity(touched, after(START, 240 + IDLE_TIMEOUT_SECONDS - 1)),
    ).toBe("active");
    expect(
      checkActivity(touched, after(START, 240 + IDLE_TIMEOUT_SECONDS)),
    ).toBe("idle-expired");
  });

  it("expira por duración absoluta aunque haya actividad reciente", () => {
    const touched = touchActivity(
      startActivity(START),
      after(START, ABSOLUTE_TIMEOUT_SECONDS - 10),
    );

    expect(checkActivity(touched, after(START, ABSOLUTE_TIMEOUT_SECONDS))).toBe(
      "absolute-expired",
    );
  });

  it("el límite absoluto tiene prioridad sobre el de inactividad", () => {
    const activity = startActivity(START);

    expect(
      checkActivity(activity, after(START, ABSOLUTE_TIMEOUT_SECONDS)),
    ).toBe("absolute-expired");
  });

  it("un segundo antes del límite absoluto sigue activa si hubo actividad", () => {
    const touched = touchActivity(
      startActivity(START),
      after(START, ABSOLUTE_TIMEOUT_SECONDS - 30),
    );

    expect(
      checkActivity(touched, after(START, ABSOLUTE_TIMEOUT_SECONDS - 1)),
    ).toBe("active");
  });

  it("tolera un reloj ligeramente anterior al inicio", () => {
    const activity = startActivity(START);

    expect(checkActivity(activity, after(START, -5))).toBe("active");
  });
});

describe("touchActivity", () => {
  it("conserva el inicio y actualiza la última actividad", () => {
    const later = after(START, 60);
    const touched = touchActivity(startActivity(START), later);

    expect(touched.startedAt).toEqual(START);
    expect(touched.lastActivityAt).toEqual(later);
  });

  it("no modifica el objeto original", () => {
    const original = startActivity(START);

    touchActivity(original, after(START, 60));

    expect(original.lastActivityAt).toEqual(START);
  });
});
