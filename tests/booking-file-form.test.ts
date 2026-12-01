import assert from "node:assert/strict";
import { test } from "node:test";
import { hotelNightDates } from "../src/lib/booking-file-form";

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


test("flight datetime-local values are serialized as explicit ISO timestamps", () => {
  const value = "2026-12-01T10:30";
  assert.equal(flightDateTimeToIso(value), new Date(value).toISOString());
  assert.ok(flightDateTimeToIso(value)?.endsWith("Z"));
});

test("flight datetime conversion rejects empty and invalid values", () => {
  assert.equal(flightDateTimeToIso(""), null);
  assert.equal(flightDateTimeToIso("not-a-date"), null);
});
