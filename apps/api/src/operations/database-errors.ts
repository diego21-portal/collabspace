// PostgreSQL may expose SQLSTATE directly, via Prisma raw-query metadata or
// through the pg driver adapter. Never match localized error-message strings.
function record(value: unknown): Record<string, unknown> | undefined {
  return typeof value === 'object' && value !== null ? value as Record<string, unknown> : undefined;
}
function cancelledCause(value: unknown): boolean {
  const cause = record(value);
  return cause?.originalCode === '57014' || (cause?.kind === 'postgres' && cause.code === '57014');
}
export function isStatementCancelled(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const details = record(error);
  if (details?.code === '57014' || cancelledCause(error.cause)) return true;
  if (details?.code !== 'P2010' && details?.code !== 'P2039') return false;
  const meta = record(details.meta);
  const adapter = record(meta?.driverAdapterError);
  // In Prisma 7 the raw-query path can wrap the adapter cause in metadata.
  return meta?.code === '57014' || cancelledCause(adapter?.cause);
}
