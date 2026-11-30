import { Card } from '../ui/Card'
import { Notice } from '../ui/Notice'

// Explains how the recommendation score is calculated, in plain words.
export function ScoringExplanation() {
  return (
    <Card className="p-5">
      <h2 className="text-base font-semibold text-ink">How the recommendation score works</h2>
      <p className="mt-2 rounded-lg bg-subtle px-3 py-2 font-mono text-xs text-ink sm:text-sm">
        Final Score = (0.3 × Specialization) + (0.25 × Location) + (0.2 × Experience) + (0.25 × Success Score)
      </p>
      <p className="mt-2 text-sm text-ink-muted">Each criterion is scored from 0 to 100, so the final score is also out of 100.</p>

      <ol className="mt-4 space-y-3 text-sm">
        <li>
          <span className="font-semibold text-ink">1. Specialization (30%)</span>
          <span className="text-ink-soft"> – how closely the lawyer’s specialization matches your case category. </span>
          <span className="text-ink-muted">Main specialization = 100, other specialization = 60, not handled = 0.</span>
        </li>
        <li>
          <span className="font-semibold text-ink">2. Location (25%)</span>
          <span className="text-ink-soft"> – how close the lawyer is to your preferred location. </span>
          <span className="text-ink-muted">Same city and area = 100, same city = 80, same state = 50, other state = 0.</span>
        </li>
        <li>
          <span className="font-semibold text-ink">3. Experience (20%)</span>
          <span className="text-ink-soft"> – the lawyer’s years of practice. </span>
          <span className="text-ink-muted">5 points per year, up to 100 at 20 years or more.</span>
        </li>
        <li>
          <span className="font-semibold text-ink">4. Success Score (25%)</span>
          <span className="text-ink-soft"> – an indicative score based on the lawyer’s recorded track record in relevant cases.</span>
        </li>
      </ol>

      <Notice tone="warning" className="mt-4">
        The Success Score is only an indicative track-record measure. It does not guarantee a successful outcome in your case.
        All lawyers and scores shown here are sample data for demonstration.
      </Notice>
    </Card>
  )
}
