const PREFIX = process.env.NODE_ENV === "production" ? "__Host-" : "";

export const AUTH_COOKIE = {
  access: `${PREFIX}tm_access`,
  refresh: `${PREFIX}tm_refresh`,
  passwordChange: `${PREFIX}tm_pwd_change`,
  mfa: `${PREFIX}tm_mfa`,
  active: `${PREFIX}tm_active`,
  device: `${PREFIX}tm_device`,
} as const;

export function baseCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict" as const,
    path: "/",
  };
}
