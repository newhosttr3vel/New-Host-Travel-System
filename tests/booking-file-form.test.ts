import assert from "node:assert/strict";
import { test } from "node:test";
import { buildPilgrimagePackagePayload, buildVisaDetailsPayload, flightDateTimeToIso, hotelNightDates } from "../src/lib/booking-file-form";

test("hotel night dates include check-in and exclude check-out", () => {
  assert.deepEqual(
    hotelNightDates("2026-12-01", "2026-12-04"),
    ["2026-12-01", "2026-12-02", "2026-12-03"]
  );
});

test("hotel night dates are stable across month and year boundaries", () => {
  assert.deepEqual(
    hotelNightDates("2026-12-31", "2027-01-02"),
    ["2026-12-31", "2027-01-01"]
  );
});

test("hotel night dates reject invalid or reversed date ranges", () => {
  assert.deepEqual(hotelNightDates("2026-02-30", "2026-03-02"), []);
  assert.deepEqual(hotelNightDates("2026-12-04", "2026-12-04"), []);
  assert.deepEqual(hotelNightDates("2026-12-05", "2026-12-04"), []);
  assert.deepEqual(hotelNightDates("not-a-date", "2026-12-04"), []);
});

test("hotel night dates enforce the 365-night service limit", () => {
  assert.equal(hotelNightDates("2026-01-01", "2027-01-01").length, 365);
  assert.deepEqual(hotelNightDates("2026-01-01", "2027-01-02"), []);
});


test("flight local departure and arrival times honor their separate airport UTC offsets", () => {
  assert.equal(flightDateTimeToIso("2026-12-01T10:30", "+02:00"), "2026-12-01T08:30:00.000Z");
  assert.equal(flightDateTimeToIso("2026-12-01T10:30", "+03:00"), "2026-12-01T07:30:00.000Z");
});

test("flight datetime conversion rejects empty, invalid and out-of-range UTC offsets", () => {
  assert.equal(flightDateTimeToIso("", "+02:00"), null);
  assert.equal(flightDateTimeToIso("not-a-date", "+02:00"), null);
  assert.equal(flightDateTimeToIso("2026-12-01T10:30", "+14:30"), null);
  assert.equal(flightDateTimeToIso("2026-12-01T10:30", "UTC"), null);
  assert.equal(flightDateTimeToIso("2026-02-30T10:30", "+02:00"), null);
  assert.equal(flightDateTimeToIso("2026-12-01T25:30", "+02:00"), null);
});


test("visa payload normalizes country, visa type and applicant data without passport credentials", () => {
  const payload = buildVisaDetailsPayload({
    destinationCountryCode: "sa",
    visaType: " umrah ",
    entryType: "MULTIPLE",
    applicationReference: " APP-123 ",
    stayDurationDays: "30",
    applicants: [
      { fullName: "  SAMPLE PILGRIM  ", nationality: "eg", dateOfBirth: "1990-01-02" },
      { fullName: "ANOTHER PILGRIM", nationality: "", dateOfBirth: "" }
    ]
  });

  assert.deepEqual(payload, {
    destinationCountryCode: "SA",
    visaType: "UMRAH",
    entryType: "MULTIPLE",
    applicationReference: "APP-123",
    stayDurationDays: 30,
    applicants: [
      { fullName: "SAMPLE PILGRIM", nationality: "EG", dateOfBirth: "1990-01-02" },
      { fullName: "ANOTHER PILGRIM" }
    ]
  });
});

test("visa payload rejects invalid country codes, applicant data and stay durations", () => {
  const base = {
    destinationCountryCode: "SA",
    visaType: "TOURISM",
    entryType: "SINGLE" as const,
    applicationReference: "",
    stayDurationDays: "30",
    applicants: [{ fullName: "SAMPLE PILGRIM", nationality: "EG", dateOfBirth: "1990-01-02" }]
  };

  assert.equal(buildVisaDetailsPayload({ ...base, destinationCountryCode: "SAU" }), null);
  assert.equal(buildVisaDetailsPayload({ ...base, stayDurationDays: "0" }), null);
  assert.equal(buildVisaDetailsPayload({ ...base, stayDurationDays: "366" }), null);
  assert.equal(buildVisaDetailsPayload({ ...base, applicants: [] }), null);
  assert.equal(buildVisaDetailsPayload({ ...base, applicants: [{ fullName: "A", nationality: "EG", dateOfBirth: "" }] }), null);
  assert.equal(buildVisaDetailsPayload({ ...base, applicants: [{ fullName: "SAMPLE PILGRIM", nationality: "EGY", dateOfBirth: "" }] }), null);
  assert.equal(buildVisaDetailsPayload({ ...base, applicants: [{ fullName: "SAMPLE PILGRIM", nationality: "EG", dateOfBirth: "2026-02-30" }] }), null);
});


test("pilgrimage package payload normalizes package and traveller data", () => {
  const payload = buildPilgrimagePackagePayload({
    packageName: "  Ramadan Umrah  ",
    departureCity: " Cairo ",
    departureDate: "2027-03-01",
    returnDate: "2027-03-15",
    groupReference: " GROUP-01 ",
    accommodationLevel: "FIVE_STAR",
    mealPlan: "FULL_BOARD",
    transportIncluded: true,
    includedServices: ["  Makkah hotel ", "Madinah transfer"],
    travellers: [
      { fullName: "  SAMPLE PILGRIM ", travellerType: "ADULT", nationality: "eg" },
      { fullName: "CHILD PILGRIM", travellerType: "CHILD", nationality: "" }
    ]
  });
  assert.deepEqual(payload, {
    packageName: "Ramadan Umrah",
    departureCity: "Cairo",
    departureDate: "2027-03-01",
    returnDate: "2027-03-15",
    groupReference: "GROUP-01",
    accommodationLevel: "FIVE_STAR",
    mealPlan: "FULL_BOARD",
    transportIncluded: true,
    includedServices: ["Makkah hotel", "Madinah transfer"],
    travellers: [
      { fullName: "SAMPLE PILGRIM", travellerType: "ADULT", nationality: "EG" },
      { fullName: "CHILD PILGRIM", travellerType: "CHILD" }
    ]
  });
});

test("pilgrimage package payload rejects invalid dates, names, nationalities and bounds", () => {
  const base = {
    packageName: "Umrah Package",
    departureCity: "Cairo",
    departureDate: "2027-03-01",
    returnDate: "2027-03-15",
    groupReference: "",
    accommodationLevel: "FOUR_STAR" as const,
    mealPlan: "BREAKFAST" as const,
    transportIncluded: false,
    includedServices: [],
    travellers: [{ fullName: "SAMPLE PILGRIM", travellerType: "ADULT" as const, nationality: "EG" }]
  };
  assert.equal(buildPilgrimagePackagePayload({ ...base, returnDate: "2027-02-28" }), null);
  assert.equal(buildPilgrimagePackagePayload({ ...base, departureDate: "2027-02-30" }), null);
  assert.equal(buildPilgrimagePackagePayload({ ...base, travellers: [] }), null);
  assert.equal(buildPilgrimagePackagePayload({ ...base, travellers: [{ fullName: "A", travellerType: "ADULT", nationality: "EG" }] }), null);
  assert.equal(buildPilgrimagePackagePayload({ ...base, travellers: [{ fullName: "SAMPLE PILGRIM", travellerType: "ADULT", nationality: "EGY" }] }), null);
  assert.equal(buildPilgrimagePackagePayload({ ...base, includedServices: ["x"] }), null);
});
