import "server-only";

import { redirect } from "next/navigation";
import { cache } from "react";
import { createReadSessionUseCase } from "../../composition";
import type { AuthenticatedUser } from "../../domain/authenticated-user";

export const getCurrentUser = cache(
  async (): Promise<AuthenticatedUser | null> =>
    createReadSessionUseCase().execute(),
);

export async function requireUser(): Promise<AuthenticatedUser> {
  const user = await getCurrentUser();

  if (!user) redirect("/login");

  return user;
}
