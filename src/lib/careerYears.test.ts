import { expect, test } from "bun:test";
import { careerExperiencePhrase } from "./careerYears";

test("careerExperiencePhrase counts whole years since 2019", () => {
  const at = (year: number) =>
    careerExperiencePhrase(new Date(`${year}-06-15T12:00:00Z`));
  expect(at(2026)).toBe("over 7 years");
  expect(at(2028)).toBe("over 9 years");
  expect(at(2029)).toBe("10+ years");
  expect(at(2033)).toBe("10+ years");
  expect(at(2034)).toBe("15+ years");
});
