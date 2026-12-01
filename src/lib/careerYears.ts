export const CAREER_START_YEAR = 2019;

/** Under 10: "over 7 years". At 10 and up, the five-year floor: "10+ years". */
export function careerExperiencePhrase(now: Date = new Date()): string {
  const years = now.getFullYear() - CAREER_START_YEAR;
  if (years < 10) return `over ${years} years`;
  return `${Math.floor(years / 5) * 5}+ years`;
}
