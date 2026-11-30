import type { DocumentCategory, DocumentExtraction, UploadedDocument } from '../types'
import { daysFromNow } from '../utils/date'

// SAMPLE DATA for Module 1 (Document Upload). Replace with backend data later.

export const SAMPLE_DOCUMENTS: UploadedDocument[] = [
  { id: 'doc-1', name: 'FIR_0412_2026_Jayanagar.pdf', category: 'FIR', sizeBytes: 482113, uploadedAt: daysFromNow(-36, 9) },
  { id: 'doc-2', name: 'Phone_purchase_bill.pdf', category: 'Supporting document', sizeBytes: 156320, uploadedAt: daysFromNow(-35, 18) },
]

// Sample "extracted text" and details for an FIR.
// In the real system, PyMuPDF would read this text from the PDF.
const SAMPLE_FIR_EXTRACTION: DocumentExtraction = {
  extractedText: [
    'FIRST INFORMATION REPORT (Under Section 173 BNSS)',
    'District: Bengaluru City    P.S.: Jayanagar    FIR No.: 0412/2026',
    'Acts & Sections: BNS 303(2), BNS 115(2)',
    'Occurrence of offence: Monday, approx. 8:40 PM',
    'Place of occurrence: BMTC bus stop, 9th Main Road, Jayanagar 4th Block',
    'Complainant: Ananya Rao, age 29',
    'Accused: Two unknown persons on a black two-wheeler, wearing helmets',
    'Property stolen: Mobile phone (approx. value ₹27,000), IMEI recorded',
    'Witness: Mr. Suresh K., tea-stall owner near the bus stop',
    'Details: While waiting at the bus stop, the pillion rider snatched the phone from my hand. When I resisted, I was pushed and suffered a minor injury to my left elbow. A CCTV camera is installed at the pharmacy opposite.',
    'Action taken: Case registered; investigation taken up by SI Prakash N.',
  ].join('\n'),
  details: [
    { label: 'FIR number', value: '0412/2026, Jayanagar Police Station', page: 1 },
    { label: 'Date and time of incident', value: 'Monday, approx. 8:40 PM', page: 1 },
    { label: 'Place of incident', value: 'BMTC bus stop, 9th Main Road, Jayanagar 4th Block', page: 1 },
    { label: 'Legal sections', value: 'BNS 303(2) – theft; BNS 115(2) – voluntarily causing hurt', page: 1 },
    { label: 'Complainant', value: 'Ananya Rao, 29', page: 2 },
    { label: 'Accused', value: 'Two unknown persons on a black two-wheeler', page: 2 },
    { label: 'Property', value: 'Mobile phone worth about ₹27,000 (IMEI recorded)', page: 2 },
    { label: 'Witness and evidence', value: 'Tea-stall owner Mr. Suresh K.; CCTV at the pharmacy opposite', page: 3 },
    { label: 'Investigating officer', value: 'SI Prakash N.', page: 3 },
  ],
}

// Sample extraction for any supporting document (bill, certificate, statement…).
const SAMPLE_SUPPORTING_EXTRACTION: DocumentExtraction = {
  extractedText: [
    'TAX INVOICE',
    'Seller: City Mobiles, 4th Block, Jayanagar, Bengaluru',
    'Buyer: Ananya Rao',
    'Item: Smartphone, 128 GB',
    'IMEI: 35XXXXXXXXXXX21',
    'Amount paid: ₹27,000 (including GST)',
    'Date of purchase: 14 March 2026',
  ].join('\n'),
  details: [
    { label: 'Type of document', value: 'Purchase invoice', page: 1 },
    { label: 'Item', value: 'Smartphone, 128 GB', page: 1 },
    { label: 'Amount', value: '₹27,000', page: 1 },
    { label: 'Date', value: '14 March 2026', page: 1 },
    { label: 'Why it matters', value: 'Proves ownership and value of the stolen phone', page: 1 },
  ],
}

// Returns the sample extraction for a document, based on its category.
// NOTE: the uploaded file itself is NOT read in this frontend demo.
export function getSampleExtraction(category: DocumentCategory): DocumentExtraction {
  if (category === 'FIR') {
    return SAMPLE_FIR_EXTRACTION
  }
  return SAMPLE_SUPPORTING_EXTRACTION
}
