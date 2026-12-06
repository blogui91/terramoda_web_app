import { logoutAction } from "../actions/logout.action";

export function LogoutButton() {
  return (
    <form action={logoutAction}>
      <button type="submit">Cerrar sesión</button>
    </form>
  );
}
