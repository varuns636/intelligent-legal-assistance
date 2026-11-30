import { useState } from 'react'
import { LawyerCard } from '../components/lawyers/LawyerCard'
import { ScoringExplanation } from '../components/lawyers/ScoringExplanation'
import { Card } from '../components/ui/Card'
import { Field, Input, Select } from '../components/ui/Field'
import { PageHeader } from '../components/ui/PageHeader'
import { CASE_CATEGORIES, CITIES, SAMPLE_LAWYERS } from '../data/mockLawyers'
import { calculateLawyerScore } from '../services/lawyerScoring'

/*
 * MODULE 3: LAWYER RECOMMENDATION
 *
 * 1. The user chooses a case category and a preferred city (and optionally an area).
 * 2. For every sample lawyer we calculate four scores and the final score (calculateLawyerScore).
 * 3. Lawyers are listed from the highest final score to the lowest.
 * The list updates straight away whenever the user changes a choice.
 */
export function LawyerRecommendationPage() {
  const [caseCategory, setCaseCategory] = useState('Criminal')
  const [city, setCity] = useState('Bengaluru')
  const [area, setArea] = useState('')

  // Find the state of the chosen city (needed for the "same state" location rule).
  const cityDetails = CITIES.find((option) => option.city === city)
  const state = cityDetails ? cityDetails.state : ''

  // Score every lawyer.
  const scoredLawyers = SAMPLE_LAWYERS.map((lawyer) => {
    return {
      lawyer: lawyer,
      score: calculateLawyerScore(lawyer, caseCategory, city, state, area),
    }
  })

  // Highest final score first.
  scoredLawyers.sort((a, b) => b.score.finalScore - a.score.finalScore)

  return (
    <>
      <PageHeader
        title="Lawyer Recommendation"
        description="Tell us about your case. We rank sample lawyers using a simple score based on four criteria."
      />

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="space-y-6 lg:col-span-2">
          <Card className="p-5">
            <h2 className="text-base font-semibold text-ink">Your case requirements</h2>
            <div className="mt-4 space-y-4">
              <Field label="Case category" htmlFor="case-category">
                <Select id="case-category" value={caseCategory} onChange={(e) => setCaseCategory(e.target.value)}>
                  {CASE_CATEGORIES.map((category) => (
                    <option key={category}>{category}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Preferred city" htmlFor="city">
                <Select id="city" value={city} onChange={(e) => setCity(e.target.value)}>
                  {CITIES.map((option) => (
                    <option key={option.city} value={option.city}>
                      {option.city}, {option.state}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Preferred area" htmlFor="area" optional hint="For example: Jayanagar">
                <Input id="area" value={area} onChange={(e) => setArea(e.target.value)} />
              </Field>
            </div>
          </Card>
          <ScoringExplanation />
        </div>

        <div className="space-y-4 lg:col-span-3">
          <p className="text-sm text-ink-muted">
            {scoredLawyers.length} sample lawyers, ranked for a <strong className="text-ink">{caseCategory}</strong> case in{' '}
            <strong className="text-ink">{area.trim() ? area.trim() + ', ' : ''}{city}</strong>
          </p>
          {scoredLawyers.map((item, index) => (
            <LawyerCard key={item.lawyer.id} rank={index + 1} lawyer={item.lawyer} score={item.score} />
          ))}
        </div>
      </div>
    </>
  )
}
