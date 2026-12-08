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

let documents = [];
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

async function uploadDocument() {
  if (chosenFile === null) return;

  const uploadBtn = document.getElementById("upload-button");
  uploadBtn.disabled = true;
  document.getElementById("upload-error").textContent = "";

  const formData = new FormData();
  formData.append("file", chosenFile);
  formData.append("category", document.getElementById("category").value);

  try {
    const data = await apiFetch("/api/documents", {
      method: "POST",
      body: formData
    });
    const newDocument = data.document;
    documents.unshift(newDocument);
    showToast("“" + newDocument.name + "” uploaded and extracted");

    clearChosenFile();
    renderDocumentList();
    showDocument(newDocument.id);
  } catch (err) {
    document.getElementById("upload-error").textContent = err.message;
    uploadBtn.disabled = false;
  }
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

async function showDocument(documentId) {
  selectedDocumentId = documentId;
  renderDocumentList(); // to highlight the selected one

  let doc = documents.find((item) => item.id === documentId);
  const detailsArea = document.getElementById("details-area");

  detailsArea.innerHTML = `
    <div class="card loading"><div class="spinner"></div> Loading extracted text from ${escapeHtml(doc.name)}…</div>`;

  try {
    if (!doc.text || !doc.details) {
      const data = await apiFetch("/api/documents/" + encodeURIComponent(documentId));
      doc = data.document;
    }

    let rowsHtml = "";
    for (const detail of doc.details || []) {
      rowsHtml += `
        <tr>
          <td>${escapeHtml(detail.label)}</td>
          <td>${escapeHtml(detail.value)} <span class="muted small">(page ${detail.page})</span></td>
        </tr>`;
    }

    detailsArea.innerHTML = `
      <div class="card" style="margin-bottom: 20px;">
        <div class="card-header">
          <div>
            <h2>Important details</h2>
            <p>${escapeHtml(doc.name)} · ${escapeHtml(doc.category)}</p>
          </div>
          <a class="btn btn-light btn-small" href="explanation.html?doc=${encodeURIComponent(doc.id)}">Ask AI about this</a>
        </div>
        <table class="details-table">${rowsHtml}</table>
      </div>
      <div class="card">
        <h2 style="margin-bottom: 12px;">Extracted text</h2>
        <div class="extracted-text">${escapeHtml(doc.text || "")}</div>
      </div>`;
  } catch (err) {
    detailsArea.innerHTML = `<div class="card"><p class="error">${escapeHtml(err.message)}</p></div>`;
  }
}

// ---------- When the page opens ----------
async function initDocuments() {
  try {
    const data = await apiFetch("/api/documents");
    documents = data.documents || [];
    renderDocumentList();
  } catch (err) {
    showToast(err.message);
  }
}

initDocuments();
