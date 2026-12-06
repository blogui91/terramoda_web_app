import { LogoutButton, requireUser } from "@terramoda/features/auth/server";

export default async function Home() {
  const user = await requireUser();

  return (
    <main>
      <h1>Sesión iniciada</h1>
      <p>Rol: {user.role}</p>
      <LogoutButton />
    </main>
  );
}
