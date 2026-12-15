import { describe, expect, it } from "vitest";

import { arrangeFlowModules } from "./incode-flow-order";

const keys = (modules: { key: string }[]) => modules.map((m) => m.key);

describe("arrangeFlowModules", () => {
  it("ordena según STEP_ORDER sin importar el orden del dashboard", () => {
    const result = arrangeFlowModules([
      { key: "SIGNATURE" },
      { key: "EMAIL" },
      { key: "PHONE" },
      { key: "ID" },
      { key: "SELFIE" },
    ]);

    expect(keys(result)).toEqual([
      "SELFIE",
      "ID",
      "PHONE",
      "EMAIL",
      "SIGNATURE",
    ]);
  });

  it("quita los pasos ocultos", () => {
    const result = arrangeFlowModules([
      { key: "COMBINED_CONSENT" },
      { key: "SELFIE" },
    ]);

    expect(keys(result)).toEqual(["SELFIE"]);
  });

  it("manda al final los pasos desconocidos, respetando su orden original", () => {
    const result = arrangeFlowModules([
      { key: "GEOLOCATION" },
      { key: "SIGNATURE" },
      { key: "FACE_MATCH" },
      { key: "SELFIE" },
    ]);

    expect(keys(result)).toEqual([
      "SELFIE",
      "SIGNATURE",
      "GEOLOCATION",
      "FACE_MATCH",
    ]);
  });

  it("no modifica la lista original", () => {
    const original = [{ key: "ID" }, { key: "SELFIE" }];

    arrangeFlowModules(original);

    expect(keys(original)).toEqual(["ID", "SELFIE"]);
  });
});
