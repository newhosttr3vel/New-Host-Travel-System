/**
 * Returns the stay dates that need a nightly rate for a hotel booking.
 * Date-only values are interpreted in UTC to avoid local DST shifts.
 */
export function hotelNightDates(startDate: string, endDate: string): string[] {
  const datePattern = /^\d{4}-\d{2}-\d{2}$/;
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


/**
 * Converts a browser-local datetime-local value to an ISO timestamp with an
 * explicit UTC offset for the flight API contract.
 */
export function flightDateTimeToIso(value: string, utcOffset: string): string | null {
  if (!/^(?:[+-](?:0[0-9]|1[0-4]):[0-5][0-9])$/.test(utcOffset)) return null;
  const hours = Number(utcOffset.slice(1, 3));
  const minutes = Number(utcOffset.slice(4, 6));
  if (hours > 14 || (hours === 14 && minutes !== 0)) return null;

  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?$/.exec(value);
  if (!match) return null;
  const [, datePart, hourPart, minutePart, secondPart = "0"] = match;
  const calendarDate = new Date(datePart + "T00:00:00.000Z");
  if (
    !Number.isFinite(calendarDate.getTime()) ||
    calendarDate.toISOString().slice(0, 10) !== datePart ||
    Number(hourPart) > 23 ||
    Number(minutePart) > 59 ||
    Number(secondPart) > 59
  ) {
    return null;
  }

  const date = new Date(value + utcOffset);
  return Number.isFinite(date.getTime()) ? date.toISOString() : null;
}
