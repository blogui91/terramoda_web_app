import "server-only";

import type { NextRequest, NextResponse } from "next/server";
import { baseCookieOptions } from "./auth-cookies";
import type { CookieJar, CookieOptions } from "./cookie-jar";

type PendingCookie = {
  readonly value: string;
  readonly options: CookieOptions;
};

export class ProxyCookieJar implements CookieJar {
  private readonly pending = new Map<string, PendingCookie>();

  constructor(private readonly request: NextRequest) {}

  get(name: string) {
    const written = this.pending.get(name);

    if (written) {
      return written.options.maxAge === 0 ? undefined : written.value;
    }

    return this.request.cookies.get(name)?.value;
  }

  set(name: string, value: string, options: CookieOptions) {
    this.pending.set(name, { value, options });
  }

  delete(name: string): void {
    this.set(name, "", { ...baseCookieOptions(), maxAge: 0 });
  }

  applyTo(response: NextResponse): NextResponse {
    for (const [name, { value, options }] of this.pending) {
      response.cookies.set(name, value, options);
    }

    return response;
  }
}
