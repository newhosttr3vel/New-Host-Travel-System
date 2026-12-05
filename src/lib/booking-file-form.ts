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


export type VisaEntryType = "SINGLE" | "DOUBLE" | "MULTIPLE";

export type VisaApplicantDraftInput = {
  fullName: string;
  nationality: string;
  dateOfBirth: string;
};

export type VisaDetailsDraftInput = {
  destinationCountryCode: string;
  visaType: string;
  entryType: VisaEntryType;
  applicationReference: string;
  stayDurationDays: string;
  applicants: VisaApplicantDraftInput[];
};

export type VisaDetailsPayload = {
  destinationCountryCode: string;
  visaType: string;
  entryType: VisaEntryType;
  applicationReference?: string;
  stayDurationDays?: number;
  applicants: Array<{
    fullName: string;
    nationality?: string;
    dateOfBirth?: string;
  }>;
};

function isValidVisaDateOnly(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T00:00:00.000Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

/**
 * Builds the least-privilege visa create payload. Passport numbers and document
 * credentials intentionally do not belong in this booking-file capture form.
 */
export function buildVisaDetailsPayload(input: VisaDetailsDraftInput): VisaDetailsPayload | null {
  const destinationCountryCode = input.destinationCountryCode.trim().toUpperCase();
  const visaType = input.visaType.trim().toUpperCase();
  const applicationReference = input.applicationReference.trim();
  const durationText = input.stayDurationDays.trim();
  const stayDurationDays = durationText ? Number(durationText) : undefined;

  if (
    !/^[A-Z]{2}$/.test(destinationCountryCode) ||
    visaType.length < 2 ||
    visaType.length > 80 ||
    applicationReference.length > 80 ||
    (stayDurationDays !== undefined && (!Number.isInteger(stayDurationDays) || stayDurationDays < 1 || stayDurationDays > 365)) ||
    input.applicants.length < 1 ||
    input.applicants.length > 20
  ) {
    return null;
  }

  const applicants: VisaDetailsPayload["applicants"] = [];
  for (const applicant of input.applicants) {
    const fullName = applicant.fullName.trim();
    const nationality = applicant.nationality.trim().toUpperCase();
    const dateOfBirth = applicant.dateOfBirth.trim();
    if (
      fullName.length < 2 ||
      fullName.length > 160 ||
      (nationality.length > 0 && !/^[A-Z]{2}$/.test(nationality)) ||
      (dateOfBirth.length > 0 && !isValidVisaDateOnly(dateOfBirth))
    ) {
      return null;
    }
    applicants.push({
      fullName,
      ...(nationality ? { nationality } : {}),
      ...(dateOfBirth ? { dateOfBirth } : {})
    });
  }

  return {
    destinationCountryCode,
    visaType,
    entryType: input.entryType,
    ...(applicationReference ? { applicationReference } : {}),
    ...(stayDurationDays !== undefined ? { stayDurationDays } : {}),
    applicants
  };
}


export type PilgrimageTravellerDraftInput = {
  fullName: string;
  travellerType: "ADULT" | "CHILD" | "INFANT";
  nationality: string;
};

export type PilgrimagePackageDraftInput = {
  packageName: string;
  departureCity: string;
  departureDate: string;
  returnDate: string;
  groupReference: string;
  accommodationLevel: "THREE_STAR" | "FOUR_STAR" | "FIVE_STAR" | "LUXURY" | "OTHER";
  mealPlan: "ROOM_ONLY" | "BREAKFAST" | "HALF_BOARD" | "FULL_BOARD";
  transportIncluded: boolean;
  includedServices: string[];
  travellers: PilgrimageTravellerDraftInput[];
};

export type PilgrimagePackagePayload = {
  packageName: string;
  departureCity: string;
  departureDate: string;
  returnDate: string;
  groupReference?: string;
  accommodationLevel: PilgrimagePackageDraftInput["accommodationLevel"];
  mealPlan: PilgrimagePackageDraftInput["mealPlan"];
  transportIncluded: boolean;
  includedServices: string[];
  travellers: Array<{
    fullName: string;
    travellerType: PilgrimageTravellerDraftInput["travellerType"];
    nationality?: string;
  }>;
};

function isValidPilgrimageDate(value: string): boolean {
  if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(value)) return false;
  const date = new Date(value + "T00:00:00.000Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

/** Builds a normalized, bounded Umrah/Hajj package payload for the existing API contract. */
export function buildPilgrimagePackagePayload(input: PilgrimagePackageDraftInput): PilgrimagePackagePayload | null {
  const packageName = input.packageName.trim();
  const departureCity = input.departureCity.trim();
  const departureDate = input.departureDate.trim();
  const returnDate = input.returnDate.trim();
  const groupReference = input.groupReference.trim();
  if (
    packageName.length < 2 || packageName.length > 160 ||
    departureCity.length < 2 || departureCity.length > 100 ||
    !isValidPilgrimageDate(departureDate) ||
    !isValidPilgrimageDate(returnDate) ||
    returnDate <= departureDate ||
    groupReference.length > 80 ||
    input.includedServices.length > 20 ||
    input.travellers.length < 1 || input.travellers.length > 50
  ) return null;

  const includedServices = input.includedServices.map((item) => item.trim());
  if (includedServices.some((item) => item.length < 2 || item.length > 80)) return null;

  const travellers: PilgrimagePackagePayload["travellers"] = [];
  for (const traveller of input.travellers) {
    const fullName = traveller.fullName.trim();
    const nationality = traveller.nationality.trim().toUpperCase();
    if (fullName.length < 2 || fullName.length > 160 || (nationality && !/^[A-Z]{2}$/.test(nationality))) return null;
    travellers.push({
      fullName,
      travellerType: traveller.travellerType,
      ...(nationality ? { nationality } : {})
    });
  }

  return {
    packageName,
    departureCity,
    departureDate,
    returnDate,
    ...(groupReference ? { groupReference } : {}),
    accommodationLevel: input.accommodationLevel,
    mealPlan: input.mealPlan,
    transportIncluded: input.transportIncluded,
    includedServices,
    travellers
  };
}
