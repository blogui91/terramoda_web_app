const LOOPBACK_HOSTS = ["localhost", "127.0.0.1", "[::1]"];

// https siempre; http solo hacia loopback y fuera de producción. Lo usan las
// variables de entorno que apuntan a un servicio o al origen de la propia app.
export function isAllowedServiceUrl(value: string): boolean {
  const url = new URL(value);

  if (url.protocol === "https:") return true;

  return (
    url.protocol === "http:" &&
    LOOPBACK_HOSTS.includes(url.hostname) &&
    process.env.NODE_ENV !== "production"
  );
}
