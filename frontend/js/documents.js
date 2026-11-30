/* =====================================================================
   documents.js — MODULE 1: Document Upload (documents.html)

   1. The user chooses the type (FIR / Supporting) and a PDF file.
   2. We check that it is a PDF (validatePdf).
   3. "Upload" saves the document's NAME, TYPE and SIZE (not the file itself).
   4. We show the "extracted" details. These are SAMPLE data:
      the PDF is NOT read in this frontend demo (PyMuPDF will do this in the backend).
   ===================================================================== */

requireLogin();
renderLayout("documents", "Module 1 · Document Upload");

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB in bytes

let documents = loadData("documents", SAMPLE_DOCUMENTS);
let chosenFile = null;          // the File the user picked (before uploading)
let selectedDocumentId = null;  // the document whose details are shown

// ---------- Choosing a file ----------

function openFilePicker() {
  document.getElementById("file-input").click();
}

// Returns an error message, or "" if the file is fine.
function validatePdf(file) {
  const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
  if (!isPdf) return "Only PDF files can be uploaded. Please choose a PDF.";
  if (file.size > MAX_FILE_SIZE) return "This file is larger than 10 MB. Please choose a smaller PDF.";
  return "";
}

// Runs when a file is picked or dropped.
function handleFile(file) {
  const errorMessage = validatePdf(file);
  document.getElementById("upload-error").textContent = errorMessage;
  if (errorMessage !== "") {
    clearChosenFile();
    return;
  }
  chosenFile = file;
  document.getElementById("chosen-file-name").textContent = "📄 " + file.name + " (" + formatFileSize(file.size) + ")";
  document.getElementById("chosen-file").classList.remove("hidden");
  document.getElementById("dropzone").classList.add("hidden");
  document.getElementById("upload-button").disabled = false;
}

function clearChosenFile() {
  chosenFile = null;
  document.getElementById("chosen-file").classList.add("hidden");
  document.getElementById("dropzone").classList.remove("hidden");
  document.getElementById("upload-button").disabled = true;
}

// "Browse files" -> the hidden <input type="file"> changes
document.getElementById("file-input").addEventListener("change", function (event) {
  if (event.target.files.length > 0) {
    handleFile(event.target.files[0]);
  }
  event.target.value = ""; // reset so the same file can be picked again
});

// Drag and drop
const dropzone = document.getElementById("dropzone");
dropzone.addEventListener("dragover", function (event) {
  event.preventDefault(); // needed to allow dropping
  dropzone.classList.add("dragging");
});
dropzone.addEventListener("dragleave", function () {
  dropzone.classList.remove("dragging");
});
dropzone.addEventListener("drop", function (event) {
  event.preventDefault(); // stop the browser from opening the PDF
  dropzone.classList.remove("dragging");
  if (event.dataTransfer.files.length > 0) {
    handleFile(event.dataTransfer.files[0]);
  }
});

// ---------- Uploading ----------

function uploadDocument() {
  if (chosenFile === null) return;

  const newDocument = {
    id: createId("doc"),
    name: chosenFile.name,
    category: document.getElementById("category").value,
    sizeBytes: chosenFile.size,
    uploadedAt: new Date().toISOString()
  };

  documents.unshift(newDocument);   // add to the start of the list
  saveData("documents", documents); // remember it after a refresh
  showToast("“" + newDocument.name + "” uploaded");

  clearChosenFile();
  renderDocumentList();
  showDocument(newDocument.id);
}

// ---------- List of uploaded documents ----------

function renderDocumentList() {
  document.getElementById("document-count").textContent = "Uploaded documents (" + documents.length + ")";

  if (documents.length === 0) {
    document.getElementById("document-list").innerHTML = `<p class="empty">No documents uploaded yet.</p>`;
    return;
  }

  let html = "";
  for (const doc of documents) {
    const selectedClass = doc.id === selectedDocumentId ? "selected" : "";
    const badgeColour = doc.category === "FIR" ? "badge-blue" : "badge-grey";
    const shortType = doc.category === "FIR" ? "FIR" : "Supporting";
    html += `
      <button class="doc-item ${selectedClass}" onclick="showDocument('${doc.id}')">
        <span>📄</span>
        <span class="doc-name">${escapeHtml(doc.name)}</span>
        <span class="badge ${badgeColour}">${shortType}</span>
      </button>`;
  }
  document.getElementById("document-list").innerHTML = html;
}

// ---------- Showing the (sample) extracted details ----------

function showDocument(documentId) {
  selectedDocumentId = documentId;
  renderDocumentList(); // to highlight the selected one

  const doc = documents.find((item) => item.id === documentId);
  const detailsArea = document.getElementById("details-area");

  // Show "Extracting…" for one second, to imitate reading the PDF.
  detailsArea.innerHTML = `
    <div class="card loading"><div class="spinner"></div> Extracting text from ${escapeHtml(doc.name)}…</div>`;

  setTimeout(function () {
    const extraction = SAMPLE_EXTRACTIONS[doc.category]; // sample data for this document type

    let rowsHtml = "";
    for (const detail of extraction.details) {
      rowsHtml += `
        <tr>
          <td>${detail.label}</td>
          <td>${detail.value} <span class="muted small">(page ${detail.page})</span></td>
        </tr>`;
    }

    detailsArea.innerHTML = `
      <div class="notice notice-warning">
        ⚠ Sample data: the PDF is not read in this demo. Always check details against your original document.
      </div>
      <div class="card" style="margin-bottom: 20px;">
        <div class="card-header">
          <div>
            <h2>Important details</h2>
            <p>${escapeHtml(doc.name)} · ${doc.category}</p>
          </div>
          <a class="btn btn-light btn-small" href="explanation.html?doc=${doc.id}">Ask AI about this</a>
        </div>
        <table class="details-table">${rowsHtml}</table>
      </div>
      <div class="card">
        <h2 style="margin-bottom: 12px;">Extracted text</h2>
        <div class="extracted-text">${extraction.text}</div>
      </div>`;
  }, 1000);
}

// ---------- When the page opens ----------
renderDocumentList();
