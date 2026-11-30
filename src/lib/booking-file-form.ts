/**
 * Returns the stay dates that need a nightly rate for a hotel booking.
 * Date-only values are interpreted in UTC to avoid local DST shifts.
 */
export function hotelNightDates(startDate: string, endDate: string): string[] {
  const datePattern = /^\\d{4}-\\d{2}-\\d{2}$/;
  if (!datePattern.test(startDate) || !datePattern.test(endDate)) return [];

  const start = new Date(startDate + "T00:00:00.000Z");
  const end = new Date(endDate + "T00:00:00.000Z");
  if (
    !Number.isFinite(start.getTime()) ||
    !Number.isFinite(end.getTime()) ||
    start.toISOString().slice(0, 10) !== startDate ||
    end.toISOString().slice(0, 10) !== endDate ||
    end <= start
  ) {
    return [];
  }

  const nights = Math.floor((end.getTime() - start.getTime()) / 86_400_000);
  if (nights < 1 || nights > 365) return [];

  return Array.from({ length: nights }, (_, index) => {
    return new Date(start.getTime() + index * 86_400_000).toISOString().slice(0, 10);
  });
}
