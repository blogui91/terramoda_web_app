"use server";

import { redirect } from "next/navigation";
import { createLogoutUseCase } from "../../composition";

export async function logoutAction(): Promise<void> {
  await createLogoutUseCase().execute();

  redirect("/login");
}
