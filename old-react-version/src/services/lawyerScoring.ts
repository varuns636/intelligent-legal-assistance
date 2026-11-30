import type { Lawyer, LawyerScore } from '../types'

/*
 * LAWYER RECOMMENDATION SCORING (Module 3)
 *
 *   Final Score = (0.30 × Specialization) + (0.25 × Location) + (0.20 × Experience) + (0.25 × Success Score)
 *
 * Every criterion is scored from 0 to 100, so the final score is also between 0 and 100.
 * These are simple rules — no machine learning. The same rules are written in Python in
 * backend/scoring.py, so the future Python backend gives exactly the same results.
 */

export const WEIGHTS = {
  specialization: 0.3,
  location: 0.25,
  experience: 0.2,
  success: 0.25,
}

// Years of experience that count as the maximum (100 points).
const FULL_EXPERIENCE_YEARS = 20

// 1. Specialization (30%): how closely the lawyer's specialization matches the case category.
//    100 = it is the lawyer's MAIN specialization (the first in their list)
//     60 = it is one of their other specializations
//      0 = they do not handle this category
export function scoreSpecialization(lawyer: Lawyer, caseCategory: string): number {
  if (lawyer.specializations[0] === caseCategory) return 100
  if (lawyer.specializations.includes(caseCategory)) return 60
  return 0
}

// 2. Location (25%): how close the lawyer is to the user's preferred location.
//    100 = same city and same area
//     80 = same city, different area (or no area entered)
//     50 = different city in the same state
//      0 = different state
export function scoreLocation(lawyer: Lawyer, preferredCity: string, preferredState: string, preferredArea: string): number {
  if (lawyer.city === preferredCity) {
    const area = preferredArea.trim().toLowerCase()
    if (area !== '' && lawyer.area.toLowerCase() === area) return 100
    return 80
  }
  if (lawyer.state === preferredState) return 50
  return 0
}

// 3. Experience (20%): 5 points per year, up to 100 points at 20 years.
//    Example: 9 years -> 45 points; 22 years -> 100 points.
export function scoreExperience(lawyer: Lawyer): number {
  const years = Math.min(lawyer.experienceYears, FULL_EXPERIENCE_YEARS)
  return (years / FULL_EXPERIENCE_YEARS) * 100
}

// 4. Success Score (25%): taken directly from the lawyer's (sample) track-record score.
export function scoreSuccess(lawyer: Lawyer): number {
  return lawyer.successScore
}

// Calculates all four scores and the weighted final score for one lawyer.
export function calculateLawyerScore(
  lawyer: Lawyer,
  caseCategory: string,
  preferredCity: string,
  preferredState: string,
  preferredArea: string,
): LawyerScore {
  const specialization = scoreSpecialization(lawyer, caseCategory)
  const location = scoreLocation(lawyer, preferredCity, preferredState, preferredArea)
  const experience = scoreExperience(lawyer)
  const success = scoreSuccess(lawyer)

  const finalScore =
    WEIGHTS.specialization * specialization +
    WEIGHTS.location * location +
    WEIGHTS.experience * experience +
    WEIGHTS.success * success

  return {
    specialization: specialization,
    location: location,
    experience: experience,
    success: success,
    finalScore: Math.round(finalScore * 10) / 10, // round to 1 decimal place, e.g. 85.3
  }
}
