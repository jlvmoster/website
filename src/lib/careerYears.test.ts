import { expect, test } from "bun:test";
import { careerExperiencePhrase } from "./careerYears";

test("careerExperiencePhrase counts whole years since 2019", () => {
  expect(careerExperiencePhrase(new Date("2026-06-15T12:00:00Z"))).toBe(
    "over 7 years",
  );
  expect(careerExperiencePhrase(new Date("2028-06-15T12:00:00Z"))).toBe(
    "over 9 years",
  );
  expect(careerExperiencePhrase(new Date("2029-06-15T12:00:00Z"))).toBe(
    "10+ years",
  );
  expect(careerExperiencePhrase(new Date("2033-06-15T12:00:00Z"))).toBe(
    "10+ years",
  );
  expect(careerExperiencePhrase(new Date("2034-06-15T12:00:00Z"))).toBe(
    "15+ years",
  );
});
