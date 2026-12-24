/* =====================================================================
   explanation.js — MODULE 2: AI Explanation (explanation.html)

   The page works like ChatGPT:
   - LEFT: the chat history. Every chat is saved on the server (SQLite tables "conversations" and
     "chat_messages"), so chats stay after going to another page, logging out or closing the browser.
   - "+ New chat" starts a new chat. The user picks a document for it (or "General legal question").
     Picking another document inside a saved chat starts a new chat about that document,
     so one chat is always about one document.
   - The last open chat is remembered in the browser (localStorage), so coming back to this page
     opens it again.

   Asking a question:
   1. The question is sent to the backend (POST /api/explain), with the chat id. The backend:
        - searches the document and the legal knowledge base (ChromaDB),
        - asks Gemma 3 (Ollama) to write the answer using what it found,
        - saves the question and the answer in the chat (the first question creates the chat).
   2. The answer is shown as a chat bubble, with its sources.
   3. Only for a document brief or a question about lawyers, the backend also sends the top 3
      lawyers from the website's lawyer list. They are shown as small cards under the answer.
   ===================================================================== */

requireLogin();
renderLayout("explanation", "Module 2 · AI Explanation");

const LAST_CHAT_KEY = "ila_last_chat"; // localStorage key: the id of the last open chat

let documents = [];       // the user's uploaded documents (for the dropdown)
let conversations = [];   // the chat history list: [{ id, title, documentId, documentName, updatedAt }]
let currentChatId = "";   // the open chat; "" = a new chat that has no messages yet
let messages = [];        // the open chat: [{ role: "user" | "assistant", text, sources, lawyers }]
let isWaiting = false;    // true while the AI is preparing an answer

const documentSelect = document.getElementById("document-select");

// Returns the chosen document, or undefined for "General legal question".
function getSelectedDocument() {
  return documents.find((doc) => doc.id === documentSelect.value);
}

// ---------- The chat history list (left side) ----------
async function loadChatList() {
  try {
    const data = await apiFetch("/api/conversations");
    conversations = data.conversations || [];
  } catch (err) {
    showToast(err.message);
  }
  renderChatList();
}

function renderChatList() {
  const list = document.getElementById("chat-list");
  if (conversations.length === 0) {
    list.innerHTML = `<p class="muted small">No chats yet. Ask a question to start one.</p>`;
    return;
  }
  let html = "";
  for (const chat of conversations) {
    const active = chat.id === currentChatId ? "active" : "";
    const about = chat.documentId === "" ? "General question" : (chat.documentName || "Deleted document");
    html += `
      <button type="button" class="chat-item ${active}" onclick="openChat('${escapeHtml(chat.id)}')">
        <span class="chat-item-title">${escapeHtml(chat.title)}</span>
        <span class="chat-item-meta">${escapeHtml(about)} · ${formatShortDate(chat.updatedAt)}</span>
      </button>`;
  }
  list.innerHTML = html;
}

// "15 Dec" for older chats, the time for today's chats.
function formatShortDate(iso) {
  const date = new Date(iso);
  if (date.toDateString() === new Date().toDateString()) {
    return date.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
  }
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

// ---------- Opening a chat, starting a new one, deleting one ----------
let openNumber = 0; // used to ignore an old chat that arrives after the user opened another one

async function openChat(chatId) {
  if (isWaiting) return;
  const thisOpen = ++openNumber;
  try {
    const data = await apiFetch("/api/conversations/" + encodeURIComponent(chatId));
    if (thisOpen !== openNumber) return;
    currentChatId = data.id;
    messages = data.messages || [];
    documentSelect.value = data.documentId;
    localStorage.setItem(LAST_CHAT_KEY, currentChatId);
  } catch (err) {
    // The chat was deleted (or belongs to another account): start a new chat instead.
    localStorage.removeItem(LAST_CHAT_KEY);
    newChat();
    return;
  }
  renderChatList();
  renderMessages();
}

// documentId: the document to select, or undefined to keep the current choice.
function newChat(documentId) {
  if (isWaiting) return;
  openNumber++;
  currentChatId = "";
  messages = [];
  if (documentId !== undefined) documentSelect.value = documentId;
  localStorage.removeItem(LAST_CHAT_KEY);
  renderChatList();
  renderMessages();
  document.getElementById("question-input").focus();
}

// The user picked another document in the dropdown.
// - New, empty chat: it is now about the picked document.
// - Saved chat: start a NEW chat about the picked document (the old chat stays in the list),
//   so one chat never mixes two documents and the AI never mixes up their facts.
function changeDocument() {
  if (currentChatId !== "" || messages.length > 0) {
    newChat(documentSelect.value);
  } else {
    renderMessages();
  }
}

// "Delete chat" asks for a second click, so a chat is not deleted by mistake.
let deleteArmed = false;
async function deleteChat() {
  const button = document.getElementById("delete-chat");
  if (!deleteArmed) {
    deleteArmed = true;
    button.textContent = "Click again to delete";
    setTimeout(function () {
      deleteArmed = false;
      button.textContent = "🗑 Delete";
    }, 3000);
    return;
  }
  deleteArmed = false;
  button.textContent = "🗑 Delete";
  try {
    await apiFetch("/api/conversations/" + encodeURIComponent(currentChatId), { method: "DELETE" });
    conversations = conversations.filter((chat) => chat.id !== currentChatId);
    newChat();
  } catch (err) {
    showToast(err.message);
  }
}

// ---------- Asking a question ----------
async function askQuestion(question) {
  question = question.trim();
  if (question === "" || isWaiting) return;

  const doc = getSelectedDocument();
  // The last few messages are sent too, so the AI understands follow-up questions.
  const history = messages.filter((m) => !m.isError).slice(-6).map((m) => ({ role: m.role, text: m.text }));

  messages.push({ role: "user", text: question, sources: [] });
  document.getElementById("question-input").value = "";
  isWaiting = true;
  renderMessages();

  try {
    const data = await apiFetch("/api/explain", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ conversationId: currentChatId, documentId: doc ? doc.id : "", question, history })
    });
    messages.push({ role: "assistant", text: data.answer, sources: data.sources || [], lawyers: data.lawyers || null });
    // The first answer of a new chat creates it on the server: remember its id.
    currentChatId = data.conversationId;
    localStorage.setItem(LAST_CHAT_KEY, currentChatId);
    loadChatList(); // the chat moves to the top of the history list
  } catch (err) {
    // Errors are not saved on the server: they are shown only now.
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

// The lawyers suggested by the AI (only sent for a document brief or a question about lawyers).
function lawyersHtml(suggestion) {
  if (!suggestion || !suggestion.results || suggestion.results.length === 0) return "";
  const place = (suggestion.area ? suggestion.area + ", " : "") + suggestion.city;
  const note = suggestion.cityGuessed ? " (no city found, so Bengaluru is used)" : "";
  let html = `
    <div class="suggested-lawyers">
      <strong>👩‍⚖️ Suggested lawyers for a ${escapeHtml(suggestion.category)} case near ${escapeHtml(place)}</strong>
      <div class="hint">Case type found from your question or document${note}; ranked by the website's lawyer score. Sample lawyers.</div>
      <div class="mini-lawyers">`;
  for (const result of suggestion.results) {
    const lawyer = result.lawyer;
    html += `
        <div class="mini-lawyer">
          <span class="mini-score">${result.score.finalScore.toFixed(1)}</span>
          <h5>${escapeHtml(lawyer.name)}</h5>
          <span class="muted">${escapeHtml(lawyer.specializations.join(", "))}</span>
          <span class="muted">📍 ${escapeHtml(lawyer.area)}, ${escapeHtml(lawyer.city)} · ${lawyer.experienceYears} yrs</span>
        </div>`;
  }
  const params = new URLSearchParams({ category: suggestion.category, city: suggestion.city, area: suggestion.area || "" });
  html += `
      </div>
      <a class="see-all" href="lawyers.html?${params.toString()}">See all lawyers and scores →</a>
    </div>`;
  return html;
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
    html += `<div class="chat-welcome">
               <div class="welcome-icon">⚖️</div>
               <h3>How can I help you today?</h3>
               <p class="muted">I can explain ${about} in simple words.</p>
               <div class="suggestions">`;
    questions.forEach(function (question, index) {
      html += `<button class="suggestion" onclick="askQuestion(${listName}[${index}])">${question}</button>`;
    });
    html += `</div></div>`;
  }

  for (const message of messages) {
    if (message.role === "user") {
      html += `<div class="message user"><div class="bubble">${escapeHtml(message.text)}</div></div>`;
    } else {
      const errorClass = message.isError ? "error" : "";
      html += `
        <div class="message assistant">
          <div class="avatar">AI</div>
          <div class="bubble answer ${errorClass}">${formatAnswer(message.text)}${lawyersHtml(message.lawyers)}${sourcesHtml(message.sources)}</div>
        </div>`;
    }
  }

  if (isWaiting) {
    html += `<div class="message assistant"><div class="avatar">AI</div><div class="loading"><div class="spinner"></div> Searching the law books and your document, then writing an answer… (this can take up to a minute)</div></div>`;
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
  // The document can be changed at any time, except while an answer is being written.
  documentSelect.disabled = isWaiting;
  document.getElementById("delete-chat").disabled = isWaiting || currentChatId === "";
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
  } catch (err) {
    showToast(err.message);
  }
  await loadChatList();

  // Opened from "Ask AI about this" on the Documents page (?doc=<id>): a new chat about that document.
  // Otherwise: open the last chat again, like ChatGPT. With no last chat: a new chat.
  const urlParams = new URLSearchParams(window.location.search);
  const lastChatId = localStorage.getItem(LAST_CHAT_KEY);
  if (urlParams.get("doc") && documents.some((doc) => doc.id === urlParams.get("doc"))) {
    newChat(urlParams.get("doc"));
  } else if (lastChatId && conversations.some((chat) => chat.id === lastChatId)) {
    openChat(lastChatId);
  } else {
    newChat(documents.length > 0 ? documents[0].id : "");
  }
}

initExplanation();
