import { describe, expect, it } from "vitest";
import { detectCaptureEnvironment } from "./capture-environment";
import { onboardingLink } from "./onboarding-link";

const UA = {
  chromeAndroid:
    "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36",
  webViewAndroid:
    "Mozilla/5.0 (Linux; Android 14; Pixel 8; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/126.0.0.0 Mobile Safari/537.36",
  safariIphone:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1",
  chromeIphone:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/126.0.0.0 Mobile/15E148 Safari/604.1",
  instagramIphone:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 330.0.0.0",
  facebookAndroid:
    "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36 [FBAN/FB4A;FBAV/450.0.0.0;]",
  ipadSafari:
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15",
  chromeWindows:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
  safariMac:
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15",
} as const;

const detect = (userAgent: string, maxTouchPoints = 0) =>
  detectCaptureEnvironment({ userAgent, maxTouchPoints });

describe("detectCaptureEnvironment", () => {
  it("acepta Chrome en Android", () => {
    expect(detect(UA.chromeAndroid, 5)).toBe("supported");
  });

  it("acepta Safari y Chrome en iPhone", () => {
    expect(detect(UA.safariIphone, 5)).toBe("supported");
    expect(detect(UA.chromeIphone, 5)).toBe("supported");
  });

  it("acepta un iPad que se presenta como Mac", () => {
    expect(detect(UA.ipadSafari, 5)).toBe("supported");
  });

  it("detecta el WebView de Android", () => {
    expect(detect(UA.webViewAndroid, 5)).toBe("in-app-browser");
  });

  it("detecta el navegador integrado de Instagram y de Facebook", () => {
    expect(detect(UA.instagramIphone, 5)).toBe("in-app-browser");
    expect(detect(UA.facebookAndroid, 5)).toBe("in-app-browser");
  });

  it("trata Windows y Mac sin pantalla táctil como escritorio", () => {
    expect(detect(UA.chromeWindows)).toBe("desktop");
    expect(detect(UA.safariMac, 0)).toBe("desktop");
  });
});

describe("onboardingLink", () => {
  it("arma el enlace con el origen y el token", () => {
    expect(onboardingLink("https://app.terramoda.co", "abc123")).toBe(
      "https://app.terramoda.co/onboarding/abc123",
    );
  });

  it("codifica el token para que no rompa la URL", () => {
    expect(onboardingLink("https://x.test", "a/b?c")).toBe(
      "https://x.test/onboarding/a%2Fb%3Fc",
    );
  });
});
