/* =====================================================================
   explanation.js — MODULE 2: AI Explanation (explanation.html)

   1. The user picks one of their uploaded documents, or "General legal question".
   2. They type a question (or click a suggested one).
   3. The question is sent to the backend (POST /api/explain). The backend:
        - searches the document and the legal knowledge base (ChromaDB),
        - asks Gemma 3 (Ollama) to write the answer using what it found,
        - sends back the answer and the sources it used.
   4. The answer is shown as a chat bubble, with its sources.
   ===================================================================== */

requireLogin();
renderLayout("explanation", "Module 2 · AI Explanation");

let documents = [];
let messages = [];       // the conversation: [{ role: "user" | "assistant", text, sources }]
let isWaiting = false;   // true while the AI is preparing an answer

const documentSelect = document.getElementById("document-select");

// Returns the chosen document, or undefined for "General legal question".
function getSelectedDocument() {
  return documents.find((doc) => doc.id === documentSelect.value);
}

// A different document starts a new conversation.
function changeDocument() {
  messages = [];
  renderMessages();
}

// ---------- Asking a question ----------
async function askQuestion(question) {
  question = question.trim();
  if (question === "" || isWaiting) return;

  const doc = getSelectedDocument();
  // The last few messages are sent too, so the AI understands follow-up questions.
  const history = messages.slice(-6).map((m) => ({ role: m.role, text: m.text }));

  messages.push({ role: "user", text: question, sources: [] });
  document.getElementById("question-input").value = "";
  isWaiting = true;
  renderMessages();

  try {
    const data = await apiFetch("/api/explain", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ documentId: doc ? doc.id : "", question, history })
    });
    messages.push({ role: "assistant", text: data.answer, sources: data.sources || [] });
  } catch (err) {
    messages.push({ role: "assistant", text: "⚠ " + err.message, sources: [], isError: true });
  } finally {
    isWaiting = false;
    renderMessages();
  }
}

document.getElementById("chat-form").addEventListener("submit", function (event) {
  event.preventDefault(); // stop the page from reloading
  askQuestion(document.getElementById("question-input").value);
});

// ---------- Turning the AI's answer into HTML ----------
// The AI writes simple Markdown: "### Heading", "- bullet", "1. step" and **bold**.
// We escape the text FIRST (so no HTML from the answer can run), then add our own tags.
function formatAnswer(text) {
  const lines = escapeHtml(text).split("\n");
  let html = "";
  let openList = "";  // "ul" or "ol" while we are inside a list

  function closeList() {
    if (openList !== "") {
      html += `</${openList}>`;
      openList = "";
    }
  }

  for (let line of lines) {
    line = line.trim();
    line = line.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>"); // **bold**

    if (line.startsWith("#")) {
      closeList();
      html += `<h4>${line.replace(/^#+\s*/, "")}</h4>`;
    } else if (/^[-*•]\s+/.test(line)) {
      if (openList !== "ul") { closeList(); html += "<ul>"; openList = "ul"; }
      html += `<li>${line.replace(/^[-*•]\s+/, "")}</li>`;
    } else if (/^\d+[.)]\s+/.test(line)) {
      if (openList !== "ol") { closeList(); html += "<ol>"; openList = "ol"; }
      html += `<li>${line.replace(/^\d+[.)]\s+/, "")}</li>`;
    } else if (line === "") {
      closeList();
    } else {
      closeList();
      html += `<p>${line}</p>`;
    }
  }
  closeList();
  return html;
}

function sourcesHtml(sources) {
  if (!sources || sources.length === 0) return "";
  let html = `<div class="sources"><strong>Sources</strong>`;
  for (const source of sources) {
    const icon = source.type === "law" ? "⚖️" : "📄";
    html += `<br>${icon} ${escapeHtml(source.title)} — page ${source.page}`;
  }
  return html + `</div>`;
}

// ---------- Drawing the chat ----------
function renderMessages() {
  const box = document.getElementById("chat-messages");
  const doc = getSelectedDocument();
  let html = "";

  // Before the first question, show the suggested questions.
  if (messages.length === 0) {
    const about = doc ? `<strong>${escapeHtml(doc.name)}</strong> or any legal question` : "any legal question";
    const listName = doc ? "SUGGESTED_QUESTIONS" : "GENERAL_QUESTIONS"; // both lists are in data.js
    const questions = doc ? SUGGESTED_QUESTIONS : GENERAL_QUESTIONS;
    html += `<p class="muted">Hi! I can explain ${about} in simple words. Try one of these:</p>
             <div class="suggestions">`;
    questions.forEach(function (question, index) {
      html += `<button class="suggestion" onclick="askQuestion(${listName}[${index}])">${question}</button>`;
    });
    html += `</div>`;
  }

  for (const message of messages) {
    if (message.role === "user") {
      html += `<div class="message user"><div class="bubble">${escapeHtml(message.text)}</div></div>`;
    } else {
      const errorClass = message.isError ? "error" : "";
      html += `
        <div class="message assistant">
          <div class="bubble answer ${errorClass}">${formatAnswer(message.text)}${sourcesHtml(message.sources)}</div>
        </div>`;
    }
  }

  if (isWaiting) {
    html += `<div class="loading"><div class="spinner"></div> Searching the law books and your document, then writing an answer… (this can take up to a minute)</div>`;
  }

  box.innerHTML = html;

  // Scroll: while waiting, to the bottom; when an answer arrives, to the START of that answer
  // (answers are long, and the user should read them from the top).
  const answers = box.querySelectorAll(".message.assistant");
  if (isWaiting || answers.length === 0 || messages[messages.length - 1].role === "user") {
    box.scrollTop = box.scrollHeight;
  } else {
    const lastAnswer = answers[answers.length - 1];
    box.scrollTop += lastAnswer.getBoundingClientRect().top - box.getBoundingClientRect().top - 12;
  }
  document.getElementById("ask-button").disabled = isWaiting;
}

// ---------- When the page opens ----------
async function initExplanation() {
  // The first option is always "General legal question" (value "" = no document).
  documentSelect.innerHTML = `<option value="">General legal question (no document)</option>`;
  try {
    const data = await apiFetch("/api/documents");
    documents = data.documents || [];
    for (const doc of documents) {
      const option = document.createElement("option");
      option.value = doc.id;
      option.textContent = doc.name + " (" + doc.category + ")";
      documentSelect.appendChild(option);
    }
    // Opened from "Ask AI about this" on the Documents page: documents ?doc=<id> is pre-selected.
    // Otherwise the newest document is selected, if there is one.
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get("doc")) {
      documentSelect.value = urlParams.get("doc");
    } else if (documents.length > 0) {
      documentSelect.value = documents[0].id;
    }
  } catch (err) {
    showToast(err.message);
  }
  renderMessages();
}

initExplanation();
