// Decide si este dispositivo sirve para la captura biométrica (ID + selfie).
// Incode funciona en Chrome (Android) y Safari (iOS); los navegadores integrados de
// apps (correo, redes sociales) no están soportados. En escritorio mostramos un QR.

export type CaptureEnvironment = "supported" | "desktop" | "in-app-browser";

export interface EnvironmentSignals {
  readonly userAgent: string;
  readonly maxTouchPoints: number;
}

// Apps que abren los enlaces en su propio visor. "; wv)" marca un WebView de Android.
const IN_APP_BROWSER =
  /FBAN|FBAV|Instagram|Line\/|MicroMessenger|Snapchat|TikTok|Twitter|; wv\)/i;

export function detectCaptureEnvironment({
  userAgent,
  maxTouchPoints,
}: EnvironmentSignals): CaptureEnvironment {
  // iPadOS se presenta como Mac; lo distingue que tiene pantalla táctil.
  const isIos =
    /iPhone|iPad|iPod/.test(userAgent) ||
    (/Macintosh/.test(userAgent) && maxTouchPoints > 1);
  const isAndroid = /Android/.test(userAgent);

  if (!isIos && !isAndroid) return "desktop";

  // Un WebView de iOS no trae el token "Safari/" que sí traen Safari y Chrome.
  const isIosWebView = isIos && !/Safari\//.test(userAgent);

  if (IN_APP_BROWSER.test(userAgent) || isIosWebView) return "in-app-browser";

  return "supported";
}
