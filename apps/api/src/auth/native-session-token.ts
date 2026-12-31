export function readNativeSessionToken(authorization: string | undefined,): string | undefined {
  const match = /^Bearer ([a-f0-9]{64})$/.exec(authorization ?? '',);

  return match?.[1];
}