import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RefreshResult } from "../../domain/refresh-result";
import { aSession, createRepositoryMock, NOW } from "../../test-support/fakes";

type Repository =
  typeof import("./single-flight-auth.repository").SingleFlightAuthRepository;

let SingleFlightAuthRepository: Repository;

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

describe("SingleFlightAuthRepository", () => {
  beforeEach(async () => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    delete (globalThis as { __authRefreshFlights?: unknown })
      .__authRefreshFlights;
    vi.resetModules();
    ({ SingleFlightAuthRepository } = await import(
      "./single-flight-auth.repository"
    ));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("agrupa las renovaciones simultáneas con el mismo token en una sola llamada", async () => {
    const inner = createRepositoryMock();
    const pending = deferred<RefreshResult>();
    inner.refresh.mockReturnValue(pending.promise);
    const repository = new SingleFlightAuthRepository(inner);

    const calls = [
      repository.refresh("refresh-1", "device-1"),
      repository.refresh("refresh-1", "device-1"),
      repository.refresh("refresh-1", "device-1"),
    ];
    pending.resolve(refreshed("access-2"));
    const results = await Promise.all(calls);

    expect(inner.refresh).toHaveBeenCalledTimes(1);
    expect(results[0]).toEqual(refreshed("access-2"));
    expect(results[1]).toBe(results[0]);
    expect(results[2]).toBe(results[0]);
  });

  it("no mezcla renovaciones de tokens distintos", async () => {
    const inner = createRepositoryMock();
    inner.refresh.mockImplementation(async (token) =>
      refreshed(`new-${token}`),
    );
    const repository = new SingleFlightAuthRepository(inner);

    const [a, b] = await Promise.all([
      repository.refresh("refresh-a", "device-1"),
      repository.refresh("refresh-b", "device-1"),
    ]);

    expect(inner.refresh).toHaveBeenCalledTimes(2);
    expect(a).toEqual(refreshed("new-refresh-a"));
    expect(b).toEqual(refreshed("new-refresh-b"));
  });

  it("no mezcla renovaciones del mismo token desde dispositivos distintos", async () => {
    const inner = createRepositoryMock();
    inner.refresh.mockResolvedValue(refreshed("access-2"));
    const repository = new SingleFlightAuthRepository(inner);

    await Promise.all([
      repository.refresh("refresh-1", "device-a"),
      repository.refresh("refresh-1", "device-b"),
    ]);

    expect(inner.refresh).toHaveBeenCalledTimes(2);
  });

  it("entrega el mismo resultado a las peticiones rezagadas durante 10 segundos", async () => {
    const inner = createRepositoryMock();
    inner.refresh.mockResolvedValue(refreshed("access-2"));
    const repository = new SingleFlightAuthRepository(inner);

    const first = await repository.refresh("refresh-1", "device-1");
    vi.advanceTimersByTime(9_999);
    const late = await repository.refresh("refresh-1", "device-1");

    expect(late).toBe(first);
    expect(inner.refresh).toHaveBeenCalledTimes(1);
  });

  it("vuelve a llamar a Ecomoda cuando el resultado en caché venció", async () => {
    const inner = createRepositoryMock();
    inner.refresh.mockResolvedValue(refreshed("access-2"));
    const repository = new SingleFlightAuthRepository(inner);

    await repository.refresh("refresh-1", "device-1");
    vi.advanceTimersByTime(10_001);
    await repository.refresh("refresh-1", "device-1");

    expect(inner.refresh).toHaveBeenCalledTimes(2);
  });

  it("no cachea los fallos: el siguiente intento puede volver a probar", async () => {
    const inner = createRepositoryMock();
    inner.refresh
      .mockRejectedValueOnce(new Error("red caída"))
      .mockResolvedValueOnce(refreshed("access-2"));
    const repository = new SingleFlightAuthRepository(inner);

    await expect(repository.refresh("refresh-1", "device-1")).rejects.toThrow(
      "red caída",
    );
    await expect(repository.refresh("refresh-1", "device-1")).resolves.toEqual(
      refreshed("access-2"),
    );
    expect(inner.refresh).toHaveBeenCalledTimes(2);
  });

  it("no agrupa login, MFA, logout ni cambio de contraseña", async () => {
    const inner = createRepositoryMock();
    inner.login.mockResolvedValue({ kind: "invalid-credentials" });
    inner.verifyMfa.mockResolvedValue({ kind: "invalid-code" });
    inner.changePassword.mockResolvedValue({ kind: "wrong-current-password" });
    const repository = new SingleFlightAuthRepository(inner);
    const credentials = {
      phone: "+525500000001",
      password: "x",
      portal: "employee",
    } as const;

    await repository.login(credentials, "device-1");
    await repository.login(credentials, "device-1");
    await repository.verifyMfa("mfa", "123456", "device-1");
    await repository.verifyMfa("mfa", "123456", "device-1");
    await repository.logout("refresh-1");
    await repository.logout("refresh-1");
    await repository.changePassword("token", "a", "b");
    await repository.changePassword("token", "a", "b");

    expect(inner.login).toHaveBeenCalledTimes(2);
    expect(inner.verifyMfa).toHaveBeenCalledTimes(2);
    expect(inner.logout).toHaveBeenCalledTimes(2);
    expect(inner.changePassword).toHaveBeenCalledTimes(2);
  });
});
