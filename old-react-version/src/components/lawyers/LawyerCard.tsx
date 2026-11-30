import { Briefcase, MapPin } from 'lucide-react'
import { WEIGHTS } from '../../services/lawyerScoring'
import type { Lawyer, LawyerScore } from '../../types'
import { Badge } from '../ui/Badge'
import { Card } from '../ui/Card'

interface LawyerCardProps {
  rank: number
  lawyer: Lawyer
  score: LawyerScore
}

// One recommended lawyer: their details, the four criterion scores and the final score.
export function LawyerCard({ rank, lawyer, score }: LawyerCardProps) {
  // The four rows of the score table. "points" = weight × score, i.e. what it adds to the final score.
  const rows = [
    { name: 'Specialization', weight: WEIGHTS.specialization, value: score.specialization },
    { name: 'Location', weight: WEIGHTS.location, value: score.location },
    { name: 'Experience', weight: WEIGHTS.experience, value: score.experience },
    { name: 'Success Score', weight: WEIGHTS.success, value: score.success },
  ]

  return (
    <Card className="p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        {/* Lawyer details */}
        <div className="min-w-0">
          <p className="text-xs font-medium text-ink-muted">#{rank}</p>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-semibold text-ink">{lawyer.name}</h3>
            <Badge>Sample</Badge>
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {lawyer.specializations.map((specialization, index) => (
              <Badge key={specialization} tone={index === 0 ? 'accent' : 'neutral'}>
                {specialization}
                {index === 0 ? ' (main)' : ''}
              </Badge>
            ))}
          </div>
          <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-soft">
            <span className="inline-flex items-center gap-1">
              <MapPin className="size-3.5 text-ink-muted" aria-hidden /> {lawyer.area}, {lawyer.city}
            </span>
            <span className="inline-flex items-center gap-1">
              <Briefcase className="size-3.5 text-ink-muted" aria-hidden /> {lawyer.experienceYears} years
            </span>
            <span>Success Score: {lawyer.successScore}/100</span>
          </p>
        </div>

        {/* Final score */}
        <div className="shrink-0 rounded-xl bg-accent-soft px-4 py-3 text-center sm:min-w-28">
          <p className="text-xs font-medium text-accent-strong">Final score</p>
          <p className="text-2xl font-semibold text-accent-strong tabular-nums">{score.finalScore.toFixed(1)}</p>
          <p className="text-xs text-accent-strong/80">out of 100</p>
        </div>
      </div>

      {/* Score breakdown */}
      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-line text-left text-xs text-ink-muted">
              <th className="py-2 pr-3 font-medium">Criterion</th>
              <th className="px-3 py-2 text-right font-medium">Score (0–100)</th>
              <th className="px-3 py-2 text-right font-medium">Weight</th>
              <th className="py-2 pl-3 text-right font-medium">Points</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.name} className="border-b border-line last:border-0">
                <td className="py-2 pr-3 text-ink-soft">{row.name}</td>
                <td className="px-3 py-2 text-right text-ink tabular-nums">{row.value.toFixed(0)}</td>
                <td className="px-3 py-2 text-right text-ink-muted tabular-nums">× {row.weight}</td>
                <td className="py-2 pl-3 text-right text-ink tabular-nums">{(row.weight * row.value).toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  )
}
