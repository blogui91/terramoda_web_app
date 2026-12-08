export const MAX_LINK_TOKEN_LENGTH = 512;

export function isPlausibleLinkToken(value: string): boolean {
  return value.trim() !== "" && value.length <= MAX_LINK_TOKEN_LENGTH;
}
