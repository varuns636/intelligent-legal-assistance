/* =====================================================================
   data.js — ALL SAMPLE DATA for the demo
   Nothing here is real. When the Python (Flask) backend is ready,
   this data will come from the SQLite database instead.
   ===================================================================== */

// Returns a date-time "N days from today" (negative N = in the past).
// We use it so the sample hearings are always in the future.
function daysFromNow(days, hour) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  date.setHours(hour || 10, 0, 0, 0);
  return date.toISOString(); // e.g. "2026-12-01T04:30:00.000Z"
}

// ---------------- Module 4: Case Tracking ----------------

const SAMPLE_CASES = [
  {
    id: "case-1",
    title: "Mobile phone theft at bus stop",
    category: "Criminal",
    status: "In progress",
    description: "My mobile phone was snatched by two people on a bike at the bus stop. I filed an FIR the next morning.",
    location: "Jayanagar, Bengaluru",
    referenceNumber: "FIR No. 0412/2026",
    court: "Jayanagar Police Station",
    filedOn: daysFromNow(-37)
  },
  {
    id: "case-2",
    title: "Online payment fraud (UPI)",
    category: "Cyber crime",
    status: "Awaiting documents",
    description: "A caller pretending to be from my bank made me approve a UPI request, and ₹48,500 was debited.",
    location: "Koramangala, Bengaluru",
    referenceNumber: "Cyber complaint 31207260045",
    court: "Cyber Crime Police Station, Bengaluru",
    filedOn: daysFromNow(-20)
  },
  {
    id: "case-3",
    title: "Boundary wall dispute with neighbour",
    category: "Property",
    status: "Hearing scheduled",
    description: "My neighbour built a wall about two feet into my plot. I filed a civil suit for removal of the encroachment.",
    location: "Whitefield, Bengaluru",
    referenceNumber: "O.S. No. 2218/2026",
    court: "City Civil Court, Bengaluru",
    filedOn: daysFromNow(-150)
  },
  {
    id: "case-4",
    title: "Defective refrigerator — refund not given",
    category: "Consumer",
    status: "Closed",
    description: "The refrigerator stopped cooling within two months and the seller refused a replacement. Settled with a full refund.",
    location: "Indiranagar, Bengaluru",
    referenceNumber: "CC/118/2026",
    court: "District Consumer Commission, Bengaluru",
    filedOn: daysFromNow(-230)
  }
];

const SAMPLE_HEARINGS = [
  { id: "hear-1", caseId: "case-3", date: daysFromNow(2, 10), place: "City Civil Court, Hall 14", purpose: "Appointment of court commissioner" },
  { id: "hear-2", caseId: "case-1", date: daysFromNow(5, 11), place: "Jayanagar Police Station", purpose: "Identify the recovered phone" },
  { id: "hear-3", caseId: "case-2", date: daysFromNow(9, 15), place: "Cyber Crime Police Station", purpose: "Submit bank statement and call log" },
  { id: "hear-4", caseId: "case-3", date: daysFromNow(31, 10), place: "City Civil Court, Hall 14", purpose: "Next hearing (tentative)" }
];

const SAMPLE_UPDATES = [
  { id: "upd-1", caseId: "case-1", date: daysFromNow(-37, 11), note: "FIR registered at Jayanagar Police Station. Received a copy of the FIR." },
  { id: "upd-2", caseId: "case-1", date: daysFromNow(-2, 16), note: "Investigating officer called. Asked me to come and identify a recovered phone." },
  { id: "upd-3", caseId: "case-2", date: daysFromNow(-20, 9), note: "Filed a complaint on the national cyber crime portal. Got an acknowledgement number." },
  { id: "upd-4", caseId: "case-2", date: daysFromNow(-1, 12), note: "Bank asked for a copy of the FIR within 30 days." },
  { id: "upd-5", caseId: "case-3", date: daysFromNow(-150, 10), note: "Civil suit filed through advocate." },
  { id: "upd-6", caseId: "case-3", date: daysFromNow(-95, 11), note: "First hearing. Court issued summons to the neighbour." },
  { id: "upd-7", caseId: "case-3", date: daysFromNow(-4, 15), note: "Neighbour filed written statement. Advocate is preparing a reply." },
  { id: "upd-8", caseId: "case-4", date: daysFromNow(-230, 14), note: "Consumer complaint filed." },
  { id: "upd-9", caseId: "case-4", date: daysFromNow(-30, 11), note: "Settlement reached. Full refund of ₹32,990 received. Case closed." }
];

const CASE_STATUSES = ["In progress", "Hearing scheduled", "Awaiting documents", "Closed"];

// ---------------- Module 1: Document Upload ----------------

const SAMPLE_DOCUMENTS = [
  { id: "doc-1", name: "FIR_0412_2026_Jayanagar.pdf", category: "FIR", sizeBytes: 482113, uploadedAt: daysFromNow(-36, 9) },
  { id: "doc-2", name: "Phone_purchase_bill.pdf", category: "Supporting document", sizeBytes: 156320, uploadedAt: daysFromNow(-35, 18) }
];

// What the "extracted" text and details look like for each document type.
// In the real system, PyMuPDF will read this text from the PDF.
const SAMPLE_EXTRACTIONS = {
  "FIR": {
    text:
      "FIRST INFORMATION REPORT (Under Section 173 BNSS)\n" +
      "District: Bengaluru City    P.S.: Jayanagar    FIR No.: 0412/2026\n" +
      "Acts & Sections: BNS 303(2), BNS 115(2)\n" +
      "Occurrence of offence: Monday, approx. 8:40 PM\n" +
      "Place of occurrence: BMTC bus stop, 9th Main Road, Jayanagar 4th Block\n" +
      "Complainant: Ananya Rao, age 29\n" +
      "Accused: Two unknown persons on a black two-wheeler, wearing helmets\n" +
      "Property stolen: Mobile phone (approx. value ₹27,000), IMEI recorded\n" +
      "Witness: Mr. Suresh K., tea-stall owner near the bus stop\n" +
      "Details: The pillion rider snatched the phone from my hand. When I resisted, I was pushed and hurt my left elbow. A CCTV camera is installed at the pharmacy opposite.\n" +
      "Action taken: Case registered; investigation taken up by SI Prakash N.",
    details: [
      { label: "FIR number", value: "0412/2026, Jayanagar Police Station", page: 1 },
      { label: "Date and time of incident", value: "Monday, approx. 8:40 PM", page: 1 },
      { label: "Place of incident", value: "BMTC bus stop, 9th Main Road, Jayanagar 4th Block", page: 1 },
      { label: "Legal sections", value: "BNS 303(2) – theft; BNS 115(2) – voluntarily causing hurt", page: 1 },
      { label: "Complainant", value: "Ananya Rao, 29", page: 2 },
      { label: "Accused", value: "Two unknown persons on a black two-wheeler", page: 2 },
      { label: "Property", value: "Mobile phone worth about ₹27,000 (IMEI recorded)", page: 2 },
      { label: "Witness and evidence", value: "Tea-stall owner Mr. Suresh K.; CCTV at the pharmacy opposite", page: 3 },
      { label: "Investigating officer", value: "SI Prakash N.", page: 3 }
    ]
  },
  "Supporting document": {
    text:
      "TAX INVOICE\n" +
      "Seller: City Mobiles, 4th Block, Jayanagar, Bengaluru\n" +
      "Buyer: Ananya Rao\n" +
      "Item: Smartphone, 128 GB\n" +
      "Amount paid: ₹27,000 (including GST)\n" +
      "Date of purchase: 14 March 2026",
    details: [
      { label: "Type of document", value: "Purchase invoice", page: 1 },
      { label: "Item", value: "Smartphone, 128 GB", page: 1 },
      { label: "Amount", value: "₹27,000", page: 1 },
      { label: "Date", value: "14 March 2026", page: 1 },
      { label: "Why it matters", value: "Proves ownership and value of the stolen phone", page: 1 }
    ]
  }
};

// ---------------- Module 2: AI Explanation ----------------

const SUGGESTED_QUESTIONS = [
  "Explain this document in simple words.",
  "What legal sections are mentioned?",
  "Who are the people involved?",
  "What should I do next?"
];

// Pre-written answers. If the question contains one of the keywords, that answer is used.
// In the real system, Gemma (through Ollama) will write the answer using ChromaDB search results.
const SAMPLE_ANSWERS = [
  {
    keywords: ["section", "law", "bns"],
    text:
      "The FIR mentions two legal sections:\n\n" +
      "• BNS 303(2) – Theft: taking someone's property (your phone) without consent.\n" +
      "• BNS 115(2) – Voluntarily causing hurt: deliberately causing a minor injury (you were pushed and hurt your elbow).\n\n" +
      "These sections show which offence the police are investigating. They do not mean anyone has been found guilty yet.",
    sources: [{ page: 1, section: "Acts & Sections" }, { page: 3, section: "Details of incident" }]
  },
  {
    keywords: ["who", "people", "person", "accused", "witness"],
    text:
      "People mentioned in the FIR:\n\n" +
      "• Complainant (the person who reported it): Ananya Rao, 29.\n" +
      "• Accused: two unknown persons on a black two-wheeler.\n" +
      "• Witness: Mr. Suresh K., who runs a tea stall near the bus stop.\n" +
      "• Investigating officer: SI Prakash N.",
    sources: [{ page: 2, section: "Complainant and accused" }, { page: 3, section: "Witness and action taken" }]
  },
  {
    keywords: ["next", "should", "step"],
    text:
      "Things you can do next:\n\n" +
      "• Keep a copy of the FIR and your phone's purchase bill safely.\n" +
      "• Use your FIR number (0412/2026) to ask the police station for updates.\n" +
      "• Tell the officer about the CCTV camera at the pharmacy opposite the bus stop.\n" +
      "• Keep any medical certificate for your elbow injury.\n\n" +
      "For advice on your situation, consult a lawyer (see Lawyer Recommendation).",
    sources: [{ page: 2, section: "Property stolen" }, { page: 3, section: "Details of incident" }]
  }
];

// Used for an FIR when no keyword matches.
const GENERAL_FIR_ANSWER = {
  text:
    "In simple words: this FIR records that your phone was snatched at a bus stop in Jayanagar by two unknown people on a bike, and that you were pushed and slightly hurt.\n\n" +
    "The police registered the case under theft and causing hurt, and SI Prakash N. is investigating. A tea-stall owner saw the incident, and a CCTV camera nearby may help identify the people.",
  sources: [{ page: 1, section: "FIR details" }, { page: 3, section: "Details of incident" }]
};

// Used for every supporting document.
const SUPPORTING_DOCUMENT_ANSWER = {
  text:
    "This is a supporting document: a purchase invoice for a smartphone costing ₹27,000, bought on 14 March 2026.\n\n" +
    "It is useful because it proves you owned the phone and shows its value. Keep the original safe and share a copy with the police or your lawyer.",
  sources: [{ page: 1, section: "Invoice details" }]
};

// ---------------- Module 3: Lawyer Recommendation ----------------
// FICTIONAL lawyers. The first specialization in each list is the lawyer's MAIN one.
// successScore (0–100) is a made-up sample track-record score.

const LAWYERS = [
  { id: "law-1", name: "Adv. Meera Raghunath", specializations: ["Property", "Civil"], city: "Bengaluru", area: "Whitefield", state: "Karnataka", experienceYears: 14, successScore: 82 },
  { id: "law-2", name: "Adv. Arjun Shetty", specializations: ["Criminal", "Cyber crime"], city: "Bengaluru", area: "Jayanagar", state: "Karnataka", experienceYears: 9, successScore: 76 },
  { id: "law-3", name: "Adv. Farah Siddiqui", specializations: ["Cyber crime", "Criminal"], city: "Bengaluru", area: "Koramangala", state: "Karnataka", experienceYears: 7, successScore: 81 },
  { id: "law-4", name: "Adv. Kiran Hegde", specializations: ["Criminal"], city: "Mysuru", area: "Saraswathipuram", state: "Karnataka", experienceYears: 22, successScore: 88 },
  { id: "law-5", name: "Adv. Rohan Deshpande", specializations: ["Consumer", "Civil"], city: "Pune", area: "Shivajinagar", state: "Maharashtra", experienceYears: 11, successScore: 74 },
  { id: "law-6", name: "Adv. Lakshmi Narayanan", specializations: ["Family", "Civil"], city: "Chennai", area: "T. Nagar", state: "Tamil Nadu", experienceYears: 18, successScore: 79 },
  { id: "law-7", name: "Adv. Priya Menon", specializations: ["Civil", "Property", "Consumer"], city: "Bengaluru", area: "HSR Layout", state: "Karnataka", experienceYears: 6, successScore: 70 }
];

const CASE_CATEGORIES = ["Criminal", "Cyber crime", "Civil", "Property", "Consumer", "Family"];

const CITIES = [
  { city: "Bengaluru", state: "Karnataka" },
  { city: "Mysuru", state: "Karnataka" },
  { city: "Pune", state: "Maharashtra" },
  { city: "Chennai", state: "Tamil Nadu" }
];
