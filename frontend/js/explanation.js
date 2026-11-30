/* =====================================================================
   explanation.js — MODULE 2: AI Explanation (explanation.html)

   SIMULATED: no AI model is used yet.
   1. The user picks one of their uploaded documents.
   2. They type a question (or click a suggested one).
   3. getSampleAnswer() looks for keywords in the question and picks a
      pre-written answer from data.js, together with its sources.
   Later, the Flask backend will answer using ChromaDB + Gemma (Ollama).
   ===================================================================== */

requireLogin();
renderLayout("explanation", "Module 2 · AI Explanation");

const documents = loadData("documents", SAMPLE_DOCUMENTS);
let messages = [];       // the conversation: [{ role: "user" | "assistant", text, sources }]
let isWaiting = false;   // true while the "AI" is preparing an answer

// ---------- Fill the document dropdown ----------
const documentSelect = document.getElementById("document-select");
for (const doc of documents) {
  const option = document.createElement("option");
  option.value = doc.id;
  option.textContent = doc.name + " (" + doc.category + ")";
  documentSelect.appendChild(option);
}

// If the page was opened as explanation.html?doc=doc-1, select that document.
const urlParams = new URLSearchParams(window.location.search);
if (urlParams.get("doc")) {
  documentSelect.value = urlParams.get("doc");
}

function getSelectedDocument() {
  return documents.find((doc) => doc.id === documentSelect.value);
}

// A different document starts a new conversation.
function changeDocument() {
  messages = [];
  renderMessages();
}

// ---------- Choosing the sample answer ----------
function getSampleAnswer(question, doc) {
  // Supporting documents always get the same sample answer.
  if (doc.category !== "FIR") {
    return SUPPORTING_DOCUMENT_ANSWER;
  }

  const lowerQuestion = question.toLowerCase();

  // Return the first answer that has one of its keywords in the question.
  for (const answer of SAMPLE_ANSWERS) {
    for (const keyword of answer.keywords) {
      if (lowerQuestion.includes(keyword)) {
        return answer;
      }
    }
  }
  return GENERAL_FIR_ANSWER; // nothing matched
}

// ---------- Asking a question ----------
function askQuestion(question) {
  question = question.trim();
  const doc = getSelectedDocument();
  if (question === "" || isWaiting || !doc) return;

  // 1. Show the user's question
  messages.push({ role: "user", text: question, sources: [] });
  document.getElementById("question-input").value = "";
  isWaiting = true;
  renderMessages();

  // 2. After one second, show the sample answer (imitates the AI thinking)
  setTimeout(function () {
    const answer = getSampleAnswer(question, doc);
    messages.push({ role: "assistant", text: answer.text, sources: answer.sources });
    isWaiting = false;
    renderMessages();
  }, 1000);
}

document.getElementById("chat-form").addEventListener("submit", function (event) {
  event.preventDefault(); // stop the page from reloading
  askQuestion(document.getElementById("question-input").value);
});

// ---------- Drawing the chat ----------
function renderMessages() {
  const box = document.getElementById("chat-messages");
  const doc = getSelectedDocument();

  if (!doc) {
    box.innerHTML = `<p class="empty">Please upload a document first in <a href="documents.html">Document Upload</a>.</p>`;
    return;
  }

  let html = "";

  // Before the first question, show the suggested questions.
  if (messages.length === 0) {
    let buttons = "";
    for (const suggestion of SUGGESTED_QUESTIONS) {
      buttons += `<button class="suggestion" onclick="askQuestion('${suggestion}')">${suggestion}</button>`;
    }
    html += `<p class="muted">Try one of these questions about <strong>${escapeHtml(doc.name)}</strong>:</p>
             <div class="suggestions">${buttons}</div>`;
  }

  for (const message of messages) {
    let sourcesHtml = "";
    if (message.sources.length > 0) {
      sourcesHtml = `<div class="sources"><strong>Sources</strong>`;
      for (const source of message.sources) {
        sourcesHtml += `<br>📄 ${escapeHtml(doc.name)} — page ${source.page}, ${source.section}`;
      }
      sourcesHtml += `</div>`;
    }
    html += `
      <div class="message ${message.role}">
        <div class="bubble">${escapeHtml(message.text)}${sourcesHtml}</div>
      </div>`;
  }

  if (isWaiting) {
    html += `<div class="loading"><div class="spinner"></div> Preparing an explanation…</div>`;
  }

  box.innerHTML = html;
  box.scrollTop = box.scrollHeight; // scroll to the newest message
  document.getElementById("ask-button").disabled = isWaiting;
}

// ---------- When the page opens ----------
renderMessages();
