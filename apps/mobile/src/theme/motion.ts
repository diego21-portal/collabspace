export function entranceDelay(index: number): number {
  return Math.min(240, Math.max(0, Math.floor(Number.isFinite(index) ? index : 0)) * 60);
}
export const motion = { duration: 260, distance: 12, pressScale: 0.98 } as const;
