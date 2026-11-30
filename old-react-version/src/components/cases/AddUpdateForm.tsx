import { useState, type FormEvent } from 'react'
import { useAppData } from '../../context/AppDataContext'
import { useToast } from '../../context/ToastContext'
import type { CaseStatus, LegalCase } from '../../types'
import { Button } from '../ui/Button'
import { Card, SectionHeader } from '../ui/Card'
import { Field, Input, Select, Textarea } from '../ui/Field'

const STATUSES: CaseStatus[] = ['In progress', 'Hearing scheduled', 'Awaiting documents', 'Closed']

// Form to add a manual progress update. It can also change the status and add a next hearing date.
export function AddUpdateForm({ legalCase }: { legalCase: LegalCase }) {
  const { addProgressUpdate } = useAppData()
  const { notify } = useToast()

  const [note, setNote] = useState('')
  const [status, setStatus] = useState<CaseStatus>(legalCase.status)
  const [hearingDate, setHearingDate] = useState('')
  const [hearingPlace, setHearingPlace] = useState('')
  const [errorMessage, setErrorMessage] = useState('')

  function handleSubmit(event: FormEvent) {
    event.preventDefault() // stop the browser from reloading the page

    if (note.trim().length < 5) {
      setErrorMessage('Please describe the update (at least 5 characters).')
      return
    }

    addProgressUpdate({
      caseId: legalCase.id,
      note: note.trim(),
      newStatus: status,
      nextHearingDate: hearingDate,
      nextHearingPlace: hearingPlace,
    })
    notify('Progress update added.')

    // Clear the form (the status stays as the newly chosen one).
    setNote('')
    setHearingDate('')
    setHearingPlace('')
    setErrorMessage('')
  }

  return (
    <Card className="p-5">
      <SectionHeader title="Add a progress update" />
      <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-4">
        <Field label="What happened?" htmlFor="update-note" error={errorMessage} hint="Example: “Police recorded my statement.”">
          <Textarea id="update-note" rows={3} value={note} onChange={(e) => setNote(e.target.value)} invalid={errorMessage !== ''} maxLength={500} />
        </Field>

        <Field label="Case status" htmlFor="update-status">
          <Select id="update-status" value={status} onChange={(e) => setStatus(e.target.value as CaseStatus)}>
            {STATUSES.map((option) => (
              <option key={option}>{option}</option>
            ))}
          </Select>
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Next hearing date" htmlFor="update-hearing-date" optional>
            <Input id="update-hearing-date" type="date" value={hearingDate} onChange={(e) => setHearingDate(e.target.value)} />
          </Field>
          <Field label="Hearing place" htmlFor="update-hearing-place" optional>
            <Input id="update-hearing-place" value={hearingPlace} onChange={(e) => setHearingPlace(e.target.value)} />
          </Field>
        </div>

        <Button type="submit">Add update</Button>
      </form>
    </Card>
  )
}
