import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RefreshResult } from "../../domain/refresh-result";
import { aSession, createGatewayMock, NOW } from "../../test-support/fakes";

type Gateway =
  typeof import("./single-flight-auth.gateway").SingleFlightAuthGateway;

let SingleFlightAuthGateway: Gateway;

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });

  return { promise, resolve, reject };
}

const refreshed = (accessToken: string): RefreshResult => ({
  kind: "refreshed",
  session: aSession({ accessToken }),
});

describe("SingleFlightAuthGateway", () => {
  beforeEach(async () => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    delete (globalThis as { __authRefreshFlights?: unknown })
      .__authRefreshFlights;
    vi.resetModules();
    ({ SingleFlightAuthGateway } = await import(
      "./single-flight-auth.gateway"
    ));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("agrupa las renovaciones simultáneas con el mismo token en una sola llamada", async () => {
    const inner = createGatewayMock();
    const pending = deferred<RefreshResult>();
    inner.refresh.mockReturnValue(pending.promise);
    const gateway = new SingleFlightAuthGateway(inner);

    const calls = [
      gateway.refresh("refresh-1", "device-1"),
      gateway.refresh("refresh-1", "device-1"),
      gateway.refresh("refresh-1", "device-1"),
    ];
    pending.resolve(refreshed("access-2"));
    const results = await Promise.all(calls);

    expect(inner.refresh).toHaveBeenCalledTimes(1);
    expect(results[0]).toEqual(refreshed("access-2"));
    expect(results[1]).toBe(results[0]);
    expect(results[2]).toBe(results[0]);
  });

  it("no mezcla renovaciones de tokens distintos", async () => {
    const inner = createGatewayMock();
    inner.refresh.mockImplementation(async (token) =>
      refreshed(`new-${token}`),
    );
    const gateway = new SingleFlightAuthGateway(inner);

    const [a, b] = await Promise.all([
      gateway.refresh("refresh-a", "device-1"),
      gateway.refresh("refresh-b", "device-1"),
    ]);

    expect(inner.refresh).toHaveBeenCalledTimes(2);
    expect(a).toEqual(refreshed("new-refresh-a"));
    expect(b).toEqual(refreshed("new-refresh-b"));
  });

  it("no mezcla renovaciones del mismo token desde dispositivos distintos", async () => {
    const inner = createGatewayMock();
    inner.refresh.mockResolvedValue(refreshed("access-2"));
    const gateway = new SingleFlightAuthGateway(inner);

    await Promise.all([
      gateway.refresh("refresh-1", "device-a"),
      gateway.refresh("refresh-1", "device-b"),
    ]);

    expect(inner.refresh).toHaveBeenCalledTimes(2);
  });

  it("entrega el mismo resultado a las peticiones rezagadas durante 10 segundos", async () => {
    const inner = createGatewayMock();
    inner.refresh.mockResolvedValue(refreshed("access-2"));
    const gateway = new SingleFlightAuthGateway(inner);

    const first = await gateway.refresh("refresh-1", "device-1");
    vi.advanceTimersByTime(9_999);
    const late = await gateway.refresh("refresh-1", "device-1");

    expect(late).toBe(first);
    expect(inner.refresh).toHaveBeenCalledTimes(1);
  });

  it("vuelve a llamar a Ecomoda cuando el resultado en caché venció", async () => {
    const inner = createGatewayMock();
    inner.refresh.mockResolvedValue(refreshed("access-2"));
    const gateway = new SingleFlightAuthGateway(inner);

    await gateway.refresh("refresh-1", "device-1");
    vi.advanceTimersByTime(10_001);
    await gateway.refresh("refresh-1", "device-1");

    expect(inner.refresh).toHaveBeenCalledTimes(2);
  });

  it("no cachea los fallos: el siguiente intento puede volver a probar", async () => {
    const inner = createGatewayMock();
    inner.refresh
      .mockRejectedValueOnce(new Error("red caída"))
      .mockResolvedValueOnce(refreshed("access-2"));
    const gateway = new SingleFlightAuthGateway(inner);

    await expect(gateway.refresh("refresh-1", "device-1")).rejects.toThrow(
      "red caída",
    );
    await expect(gateway.refresh("refresh-1", "device-1")).resolves.toEqual(
      refreshed("access-2"),
    );
    expect(inner.refresh).toHaveBeenCalledTimes(2);
  });

  it("no agrupa login, MFA, logout ni cambio de contraseña", async () => {
    const inner = createGatewayMock();
    inner.login.mockResolvedValue({ kind: "invalid-credentials" });
    inner.verifyMfa.mockResolvedValue({ kind: "invalid-code" });
    inner.changePassword.mockResolvedValue({ kind: "wrong-current-password" });
    const gateway = new SingleFlightAuthGateway(inner);
    const credentials = {
      phone: "+525500000001",
      password: "x",
      portal: "employee",
    } as const;

    await gateway.login(credentials, "device-1");
    await gateway.login(credentials, "device-1");
    await gateway.verifyMfa("mfa", "123456", "device-1");
    await gateway.verifyMfa("mfa", "123456", "device-1");
    await gateway.logout("refresh-1");
    await gateway.logout("refresh-1");
    await gateway.changePassword("token", "a", "b");
    await gateway.changePassword("token", "a", "b");

    expect(inner.login).toHaveBeenCalledTimes(2);
    expect(inner.verifyMfa).toHaveBeenCalledTimes(2);
    expect(inner.logout).toHaveBeenCalledTimes(2);
    expect(inner.changePassword).toHaveBeenCalledTimes(2);
  });
});
