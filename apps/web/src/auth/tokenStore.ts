export type TokenGetter = (options?: { skipCache?: boolean }) => Promise<string | null>;

let tokenGetter: TokenGetter | null = null;

export function setTokenGetter(fn: TokenGetter): void {
  tokenGetter = fn;
}

export function clearTokenGetter(): void {
  tokenGetter = null;
}

export function isTokenGetterReady(): boolean {
  return tokenGetter !== null;
}

export async function getAuthToken(options?: { skipCache?: boolean }): Promise<string | null> {
  if (!tokenGetter) return null;
  try {
    return await tokenGetter(options);
  } catch {
    return null;
  }
}
