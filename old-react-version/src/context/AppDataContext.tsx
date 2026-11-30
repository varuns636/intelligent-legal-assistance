import { createContext, useContext, useState, type ReactNode } from 'react'
import { SAMPLE_CASES, SAMPLE_HEARINGS, SAMPLE_UPDATES } from '../data/mockCases'
import { SAMPLE_DOCUMENTS } from '../data/mockDocuments'
import { usePersistentState } from '../hooks/usePersistentState'
import { clearAllStorage } from '../services/storage'
import type { CaseStatus, Hearing, LegalCase, ProgressUpdate, UploadedDocument } from '../types'
import { createId } from '../utils/format'

/*
 * WHAT IS THIS FILE?
 *
 * The app's shared "data store". It holds the data that more than one page needs:
 * the logged-in user's name, cases, hearings, progress updates and uploaded documents.
 *
 * Any component can read it with one line:
 *     const { cases, addProgressUpdate } = useAppData()
 *
 * Cases, hearings, updates and documents are saved in localStorage (see usePersistentState),
 * so they are still there after a page refresh.
 */

// Details for the "Add progress update" form.
export interface NewProgressUpdate {
  caseId: string
  note: string
  newStatus: CaseStatus
  nextHearingDate: string // '' if the user did not enter one
  nextHearingPlace: string
}

interface AppData {
  // ---- Data ----
  userName: string // '' means nobody is logged in
  cases: LegalCase[]
  hearings: Hearing[]
  updates: ProgressUpdate[]
  documents: UploadedDocument[]

  // ---- Actions ----
  login: (name: string) => void
  logout: () => void
  getCase: (caseId: string) => LegalCase | undefined
  addDocument: (document: UploadedDocument) => void
  addProgressUpdate: (details: NewProgressUpdate) => void
  resetDemoData: () => void
}

const AppDataContext = createContext<AppData | null>(null)

// The demo login is stored in sessionStorage: it lasts until the browser tab is closed.
const USER_KEY = 'ila:user'

export function AppDataProvider({ children }: { children: ReactNode }) {
  const [userName, setUserName] = useState(() => window.sessionStorage.getItem(USER_KEY) ?? '')

  // [current value, function to change it] = usePersistentState(storage key, starting sample data)
  const [cases, setCases] = usePersistentState('cases', () => SAMPLE_CASES)
  const [hearings, setHearings] = usePersistentState('hearings', () => SAMPLE_HEARINGS)
  const [updates, setUpdates] = usePersistentState('updates', () => SAMPLE_UPDATES)
  const [documents, setDocuments] = usePersistentState('documents', () => SAMPLE_DOCUMENTS)

  // ===================== Demo login =====================
  // NOTE: this is NOT real authentication. No password is checked.

  function login(name: string) {
    window.sessionStorage.setItem(USER_KEY, name)
    setUserName(name)
  }

  function logout() {
    window.sessionStorage.removeItem(USER_KEY)
    setUserName('')
  }

  // ===================== Cases =====================

  function getCase(caseId: string): LegalCase | undefined {
    return cases.find((legalCase) => legalCase.id === caseId)
  }

  // Adds a progress note. It can also change the case status and add the next hearing date.
  function addProgressUpdate(details: NewProgressUpdate) {
    // 1. Save the progress note (at the top of the list).
    const newUpdate: ProgressUpdate = {
      id: createId('upd'),
      caseId: details.caseId,
      date: new Date().toISOString(),
      note: details.note,
    }
    setUpdates([newUpdate, ...updates])

    // 2. Change the case's status. map() builds a new list where only this case is changed.
    const updatedCases = cases.map((legalCase) => {
      if (legalCase.id !== details.caseId) return legalCase
      return { ...legalCase, status: details.newStatus }
    })
    setCases(updatedCases)

    // 3. If a next hearing date was entered, add it to the hearings list.
    if (details.nextHearingDate !== '') {
      const newHearing: Hearing = {
        id: createId('hear'),
        caseId: details.caseId,
        date: new Date(details.nextHearingDate + 'T10:00:00').toISOString(), // 10 am on that day
        place: details.nextHearingPlace.trim() || 'Not specified',
        purpose: 'Next hearing',
      }
      setHearings([...hearings, newHearing])
    }
  }

  // ===================== Documents =====================

  function addDocument(document: UploadedDocument) {
    setDocuments([document, ...documents])
  }

  // ===================== Reset =====================

  function resetDemoData() {
    clearAllStorage()
    window.location.assign('/') // reload the app; it starts again with the sample data
  }

  const sharedData: AppData = {
    userName,
    cases,
    hearings,
    updates,
    documents,
    login,
    logout,
    getCase,
    addDocument,
    addProgressUpdate,
    resetDemoData,
  }

  return <AppDataContext.Provider value={sharedData}>{children}</AppDataContext.Provider>
}

// Components call this to read the shared data: const { cases } = useAppData()
export function useAppData(): AppData {
  const data = useContext(AppDataContext)
  if (data === null) {
    throw new Error('useAppData must be used inside AppDataProvider')
  }
  return data
}
