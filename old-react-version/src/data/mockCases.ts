import type { Hearing, LegalCase, ProgressUpdate } from '../types'
import { daysFromNow } from '../utils/date'

// SAMPLE DATA for Module 4 (Case Tracking). Replace with backend data later.
// Dates are created relative to today, so the hearings are always in the future.

export const SAMPLE_CASES: LegalCase[] = [
  {
    id: 'case-1',
    title: 'Mobile phone theft at bus stop',
    category: 'Criminal',
    status: 'In progress',
    description: 'My mobile phone was snatched by two people on a bike at the bus stop. I filed an FIR the next morning.',
    location: 'Jayanagar, Bengaluru',
    referenceNumber: 'FIR No. 0412/2026',
    court: 'Jayanagar Police Station',
    filedOn: daysFromNow(-37),
  },
  {
    id: 'case-2',
    title: 'Online payment fraud (UPI)',
    category: 'Cyber crime',
    status: 'Awaiting documents',
    description: 'A caller pretending to be from my bank made me approve a UPI request, and ₹48,500 was debited.',
    location: 'Koramangala, Bengaluru',
    referenceNumber: 'Cyber complaint 31207260045',
    court: 'Cyber Crime Police Station, Bengaluru',
    filedOn: daysFromNow(-20),
  },
  {
    id: 'case-3',
    title: 'Boundary wall dispute with neighbour',
    category: 'Property',
    status: 'Hearing scheduled',
    description: 'My neighbour built a wall about two feet into my plot. I filed a civil suit for removal of the encroachment.',
    location: 'Whitefield, Bengaluru',
    referenceNumber: 'O.S. No. 2218/2026',
    court: 'City Civil Court, Bengaluru',
    filedOn: daysFromNow(-150),
  },
  {
    id: 'case-4',
    title: 'Defective refrigerator — refund not given',
    category: 'Consumer',
    status: 'Closed',
    description: 'The refrigerator stopped cooling within two months and the seller refused a replacement. Settled with a full refund.',
    location: 'Indiranagar, Bengaluru',
    referenceNumber: 'CC/118/2026',
    court: 'District Consumer Commission, Bengaluru',
    filedOn: daysFromNow(-230),
  },
]

export const SAMPLE_HEARINGS: Hearing[] = [
  { id: 'hear-1', caseId: 'case-3', date: daysFromNow(2, 10, 30), place: 'City Civil Court, Hall 14', purpose: 'Appointment of court commissioner to measure the boundary' },
  { id: 'hear-2', caseId: 'case-1', date: daysFromNow(5, 11, 0), place: 'Jayanagar Police Station', purpose: 'Identify the recovered phone' },
  { id: 'hear-3', caseId: 'case-2', date: daysFromNow(9, 15, 30), place: 'Cyber Crime Police Station', purpose: 'Submit bank statement and call log' },
  { id: 'hear-4', caseId: 'case-3', date: daysFromNow(31, 10, 30), place: 'City Civil Court, Hall 14', purpose: 'Next hearing (tentative)' },
]

export const SAMPLE_UPDATES: ProgressUpdate[] = [
  { id: 'upd-1', caseId: 'case-1', date: daysFromNow(-37, 11), note: 'FIR registered at Jayanagar Police Station. Received a copy of the FIR.' },
  { id: 'upd-2', caseId: 'case-1', date: daysFromNow(-2, 16), note: 'Investigating officer called. Asked me to come and identify a recovered phone.' },
  { id: 'upd-3', caseId: 'case-2', date: daysFromNow(-20, 9), note: 'Filed complaint on the national cyber crime portal. Got an acknowledgement number.' },
  { id: 'upd-4', caseId: 'case-2', date: daysFromNow(-1, 12), note: 'Bank asked for a copy of the FIR within 30 days.' },
  { id: 'upd-5', caseId: 'case-3', date: daysFromNow(-150, 10), note: 'Civil suit filed through advocate.' },
  { id: 'upd-6', caseId: 'case-3', date: daysFromNow(-95, 11), note: 'First hearing. Court issued summons to the neighbour.' },
  { id: 'upd-7', caseId: 'case-3', date: daysFromNow(-4, 15), note: 'Neighbour filed written statement. Advocate is preparing a reply.' },
  { id: 'upd-8', caseId: 'case-4', date: daysFromNow(-230, 14), note: 'Consumer complaint filed.' },
  { id: 'upd-9', caseId: 'case-4', date: daysFromNow(-30, 11), note: 'Settlement reached. Full refund of ₹32,990 received. Case closed.' },
]
