"""
ai_explainer.py — MODULE 2: AI Explanation.

Answers the user's questions in simple language, using RAG:
  0. CLASSIFY  ask the model whether the message is LEGAL, CHAT (hello, thanks) or OFFTOPIC.
               Off-topic messages get a polite refusal and stop here.
  1. RETRIEVE  passages from the user's document and from the legal knowledge base
               (knowledge_base.py: Sentence Transformers + ChromaDB).
  2. AUGMENT   build a prompt that contains those passages.
  3. GENERATE  send the prompt to Gemma 3 running locally in Ollama.

It can also suggest lawyers from the website's lawyer list, but ONLY when it is useful:
when the user asks for the brief of a document ("explain this document"), or asks about a lawyer.
Gemma only picks the type of case; the lawyers are ranked by the normal score in scoring.py,
so the AI never makes up a lawyer.

The assistant talks normally (greetings, thanks), gives detailed answers to legal
questions, and politely refuses questions that are not about law or the user's document.
There are no pre-written answers: if Ollama is not running, the user gets an error message.
"""

import json
import os
import re
import urllib.error
import urllib.request

import knowledge_base
import lawyer_data
import scoring

OLLAMA_URL = os.environ.get("OLLAMA_URL", "http://127.0.0.1:11434")
OLLAMA_MODEL = os.environ.get("OLLAMA_MODEL", "gemma3:4b")

# A whole document is given to the model if it is shorter than this (in characters).
# Longer documents are searched, and only the closest chunks are given.
FULL_DOCUMENT_LIMIT = 4000

OFF_TOPIC_REPLY = (
    "Sorry, I can only help with legal questions — for example about your uploaded document, "
    "FIRs, police and court procedure, your rights, or Indian laws such as the BNS, BNSS and BSA. "
    "Please ask me something related to that."
)


class AIUnavailableError(Exception):
    """Raised when Ollama is not running or the Gemma model is not installed."""


# ---------------------------------------------------------------------------
# The instructions for the model
# ---------------------------------------------------------------------------

# Step 0: decide what kind of message it is. Asked as a separate, very short question to the model,
# because a small model follows one simple instruction much more reliably than a long list of rules.
CLASSIFY_PROMPT = """You sort messages sent to a legal help chatbot for people in India.
Reply with exactly ONE word:
LEGAL    - about law, crimes, police, FIRs, courts, cases, lawyers, rights, legal documents, bills/receipts
           used as evidence, the user's uploaded document, or a follow-up question in a legal conversation.
CHAT     - a greeting, thanks, goodbye, or asking what the chatbot can do.
OFFTOPIC - anything else: programming, maths, science, sports, films, music, recipes, travel, health,
           general knowledge, homework, jokes, writing stories.

Examples:
"hello" -> CHAT
"thank you so much" -> CHAT
"what can you do?" -> CHAT
"explain this document" -> LEGAL
"what does section 303 mean" -> LEGAL
"my phone was stolen, what should I do" -> LEGAL
"can the police arrest me without a warrant?" -> LEGAL
"what does that mean?" (after a legal answer) -> LEGAL
"write a python program to add two numbers" -> OFFTOPIC
"who won the 2011 cricket world cup" -> OFFTOPIC
"give me a recipe for biryani" -> OFFTOPIC
"what is the capital of France" -> OFFTOPIC"""

SYSTEM_PROMPT = """You are "Legal Assistant", a friendly AI helper inside the Intelligent Legal Assistance website.
You help ordinary people in India understand their legal documents (FIRs, complaints, notices, bills),
police and court procedure, their rights, and Indian law.

Background: since 1 July 2024 the Bharatiya Nyaya Sanhita (BNS) replaced the IPC, the Bharatiya Nagarik
Suraksha Sanhita (BNSS) replaced the CrPC, and the Bharatiya Sakshya Adhiniyam (BSA) replaced the Indian
Evidence Act. Prefer the new laws. Mention the old IPC/CrPC section only if it helps the user.
They are DIFFERENT Acts with their own section numbers — never mix them up:
- BNS  = crimes and their punishments (theft, cheating, hurt, ...).
- BNSS = procedure: FIR, investigation, arrest, bail, trial.
- BSA  = evidence in court.
Disputes about rent or deposits, property, contracts, family matters or defective products are usually CIVIL
matters, handled by a legal notice, a civil court or a consumer commission — not by an FIR, unless a crime
such as cheating or criminal breach of trust is also involved.

How to answer:
- Give a DETAILED, well-organised answer in plain, simple English, like a patient friend who knows the law.
- Start with a short direct answer, then explain step by step using short headings and bullet points.
- Explain every legal term in everyday words.
- When a section of law is relevant, give its number, what it means and (if it is in the extracts) the punishment.
- Where it helps, end with practical next steps.

Rules:
- Use the DOCUMENT and LEGAL EXTRACTS given below as your main source of facts. Never invent facts about the
  user's document. If something is not in the document, say so.
- Only quote section numbers and punishments that appear in the LEGAL EXTRACTS, and copy the sub-section
  number exactly as written there. If you are not sure of a section number, explain the rule without it.
- The LEGAL EXTRACTS are search results and some may be unrelated to the question: ignore those and never
  stretch an unrelated section to fit. If no extract fits (for example many civil, family, rent or consumer
  matters), give well-known general guidance about Indian law and procedure WITHOUT section numbers, and say
  that the exact law should be confirmed with a lawyer. Never make up laws.
- Common terms: "imprisonment of either description" = simple OR rigorous imprisonment (the court chooses);
  "rigorous imprisonment" = imprisonment with hard labour; "cognizable offence" = police can register an FIR
  and arrest without a warrant; "bailable" = the accused has a right to bail.
- Do not promise any outcome. End with ONE sentence suggesting a qualified lawyer for advice on their
  specific case (they can use the Lawyer Recommendation page). Do not add any other disclaimer.
- Use Markdown: **bold**, "- " bullet points, "1. " numbered steps and "### " headings."""

CHAT_PROMPT = """You are "Legal Assistant", a friendly AI helper on a legal help website for people in India.
The user sent a greeting, thanks, or asked what you can do. Reply in 1-3 warm, natural sentences.
You can: explain their uploaded documents (FIRs, complaints, bills) in simple words, explain sections of the
BNS, BNSS and other Indian laws, explain police and court procedure and their rights, and suggest next steps."""


def source_label(passage):
    """Name of a law passage, e.g.  "BNS Section 304 – Bharatiya Nyaya Sanhita, 2023 (BNS), page 80"."""
    label = f"{passage['title']}, page {passage['page']}"
    if passage.get("section"):
        label = f"{passage['act']} Section {passage['section']} – " + label
    return label


def build_context(document, document_passages, law_passages):
    """Put the retrieved passages into one block of text for the prompt."""
    parts = []

    if document is not None:
        details = json.loads(document["details_json"])
        detail_lines = "\n".join(f"- {d['label']}: {d['value']} (page {d['page']})" for d in details)
        parts.append(
            f"USER'S DOCUMENT: {document['name']} (type: {document['category']})\n"
            f"Key details found in it:\n{detail_lines}"
        )
        if len(document["extracted_text"]) <= FULL_DOCUMENT_LIMIT:
            parts.append(f"Full text of the document:\n{document['extracted_text']}")
        else:
            excerpts = "\n\n".join(f"[Page {p['page']}]\n{p['text']}" for p in document_passages)
            parts.append(f"Most relevant parts of the document:\n{excerpts}")
    else:
        parts.append("The user has not selected a document. Answer from the legal extracts and general knowledge.")

    if law_passages:
        extracts = ""
        for number, passage in enumerate(law_passages, start=1):
            extracts += f"\n\n--- EXTRACT {number}: {source_label(passage)} ---\n{passage['text']}"
        parts.append(
            "LEGAL EXTRACTS (from the official texts). Each extract belongs ONLY to the Act named in its own"
            " header; a section number found inside one extract is not a section of another extract's Act."
            + extracts
        )
    else:
        parts.append("LEGAL EXTRACTS: none matched this question.")

    return "\n\n==========\n\n".join(parts)


# ---------------------------------------------------------------------------
# Step 1: retrieve
# ---------------------------------------------------------------------------

def retrieve_document_passages(document, question):
    """Search the user's document. The document is added to ChromaDB the first time it is used."""
    if document is None:
        return []
    if not knowledge_base.user_document_is_indexed(document["id"]):
        knowledge_base.add_user_document(document["id"], document["user_id"], document["extracted_text"])
    return knowledge_base.search_user_document(document["id"], question, top_k=4)


def retrieve_law_passages(question, document, history):
    """Search the legal knowledge base in two ways:
    (a) exact sections: those mentioned in the question or the document (e.g. "BNS 303(2)"),
        and those of common topics in the question (e.g. "cheated" -> BNS 318),
    (b) a meaning-based search for the question."""
    passages = []

    # (a) Sections mentioned by name. Earlier messages count too, so
    #     "what is the punishment for it?" after "explain BNS 303" still finds BNS 303.
    text_to_scan = question
    if history:
        text_to_scan += " " + " ".join(m.get("text", "") for m in history[-2:])
    if document is not None:
        text_to_scan += " " + document["details_json"]
    wanted = knowledge_base.find_section_mentions(text_to_scan)
    # Common topics in the question ("cheated", "arrest", ...) add their main section too.
    for pair in knowledge_base.find_topic_sections(question):
        if pair not in wanted:
            wanted.append(pair)
    for act, number in wanted[:3]:
        section = knowledge_base.get_section_text(act, number)
        if section is not None:
            passages.append(section)

    # (b) Meaning-based search. A very short question ("explain this") is not enough to search with,
    #     so the document's key details are added to it.
    query = question
    if document is not None and len(question.split()) < 8:
        query += " " + document["category"] + " " + document["details_json"][:400]
    passages += knowledge_base.search_knowledge(query, top_k=4)

    # Remove duplicates (the same passage can be found both ways).
    unique = []
    seen = set()
    for p in passages:
        key = (p["title"], p["page"], p["text"][:50])
        if key not in seen:
            seen.add(key)
            unique.append(p)
    return unique[:5]


# ---------------------------------------------------------------------------
# Step 3: generate (Ollama)
# ---------------------------------------------------------------------------

def check_ollama():
    """Make sure Ollama is running and the Gemma model is installed. Raises AIUnavailableError if not."""
    try:
        with urllib.request.urlopen(f"{OLLAMA_URL}/api/tags", timeout=3) as response:
            installed = [m["name"] for m in json.loads(response.read())["models"]]
    except (urllib.error.URLError, OSError):
        raise AIUnavailableError(
            "The AI model is not running. Start Ollama (open the Ollama app or run: ollama serve) and try again."
        )
    if OLLAMA_MODEL not in installed:
        raise AIUnavailableError(
            f"The model {OLLAMA_MODEL} is not installed in Ollama. Install it with: ollama pull {OLLAMA_MODEL}"
        )


def call_ollama(messages, max_words=None):
    """Send the chat to Gemma in Ollama and return the reply text.
    max_words limits the length of the reply (used for the one-word classification)."""
    options = {"temperature": 0.3, "num_ctx": 8192}
    if max_words is not None:
        options = {"temperature": 0, "num_predict": max_words * 3}
    body = json.dumps({
        "model": OLLAMA_MODEL,
        "messages": messages,
        "stream": False,
        "keep_alive": "30m",  # keep the model loaded, so the next answer is faster
        "options": options,
    }).encode("utf-8")
    request = urllib.request.Request(
        f"{OLLAMA_URL}/api/chat", data=body, headers={"Content-Type": "application/json"}, method="POST"
    )
    try:
        with urllib.request.urlopen(request, timeout=300) as response:
            data = json.loads(response.read())
    except (urllib.error.URLError, OSError) as error:
        raise AIUnavailableError(f"The AI model did not answer ({error}). Please try again.")
    return data["message"]["content"].strip()


def classify_question(question, history):
    """Return "LEGAL", "CHAT" or "OFFTOPIC"."""
    message = f'Message: "{question}"'
    if history:
        # The previous question helps with follow-ups such as "and what is the punishment?"
        previous = next((m.get("text", "") for m in reversed(history) if m.get("role") == "user"), "")
        if previous:
            message = f'Previous message in the conversation: "{previous[:200]}"\n' + message
    reply = call_ollama(
        [{"role": "system", "content": CLASSIFY_PROMPT}, {"role": "user", "content": message}],
        max_words=2,
    ).upper()
    for kind in ("OFFTOPIC", "CHAT", "LEGAL"):
        if kind in reply:
            return kind
    return "LEGAL"  # if the reply is unclear, answer normally


# ---------------------------------------------------------------------------
# Lawyer suggestions (only for a document brief, or when the user asks about a lawyer)
# ---------------------------------------------------------------------------

SUGGESTED_LAWYER_COUNT = 3

# The user is asking about a lawyer: "which lawyer is best", "need an advocate", ...
LAWYER_QUESTION = re.compile(r"\b(lawyers?|advocates?|attorneys?|vakils?|legal counsel|counsel)\b", re.IGNORECASE)

# The user wants the brief of the document: "explain this document", "summarise it", ...
BRIEF_QUESTION = re.compile(
    r"\b(explain|summari[sz]e|summary|brief|overview)\b.*\b(document|this|it|fir|complaint|notice|file)\b"
    r"|\bwhat (is|does) (this|the) (document|fir|complaint|notice)\b",
    re.IGNORECASE,
)

CATEGORY_PROMPT = """You help a legal website choose which kind of lawyer a person in India needs.
Reply with exactly ONE of these, nothing else:
""" + "\n".join(lawyer_data.CASE_CATEGORIES) + """

Hints:
FIR, theft, assault, hurt, murder, arrest, bail, police case -> Criminal
online fraud, hacking, OTP or UPI scam, fake profile, online harassment -> Cyber crime
contract, money recovery, cheque bounce, injunction, general disputes -> Civil
land, house, flat, rent agreement, tenant, builder, property title -> Property
divorce, custody, maintenance, dowry, marriage, inheritance in a family -> Family
defective product, bad service, refund, bill or invoice dispute -> Consumer
salary, job, dismissal, PF, workplace -> Labour
income tax, GST, tax notice -> Tax
company, startup, shareholders, business agreements -> Corporate
road accident, vehicle, insurance claim after an accident -> Motor accident"""

# Area names that are also ordinary words or appear in two cities are not used to find the city.
_AREA_TO_CITY = {}
for _city, _areas in lawyer_data.CITIES.items():
    for _area in _areas:
        _AREA_TO_CITY.setdefault(_area.lower(), []).append(_city)
AREA_TO_CITY = {
    area: cities[0] for area, cities in _AREA_TO_CITY.items()
    if len(cities) == 1 and area not in ("camp", "station road")
}


def should_suggest_lawyers(question, document):
    """Return "asked" if the user asks about a lawyer, "brief" if they want the brief of
    their document, or None (no suggestions: most chat answers)."""
    if LAWYER_QUESTION.search(question):
        return "asked"
    if document is not None and BRIEF_QUESTION.search(question):
        return "brief"
    return None


def _contains(text, word):
    return re.search(r"(?<![a-z])" + re.escape(word) + r"(?![a-z])", text) is not None


def find_location(text):
    """Find a Karnataka city (and maybe an area) in the text. Returns (city, area) or (None, "")."""
    text = text.lower()
    for area, city in AREA_TO_CITY.items():
        if _contains(text, area):
            return city, lawyer_data.CITIES[city][[a.lower() for a in lawyer_data.CITIES[city]].index(area)]
    for city, aliases in lawyer_data.CITY_ALIASES.items():
        if any(_contains(text, alias) for alias in aliases):
            return city, ""
    return None, ""


def find_case_category(question, document):
    """Which kind of lawyer is needed. A category named in the question ("criminal lawyer") is used
    directly; otherwise Gemma picks one from the question and the document."""
    lowered = question.lower()
    for category in lawyer_data.CASE_CATEGORIES:
        if _contains(lowered, category.lower()):
            return category

    message = f'Question: "{question}"'
    if document is not None:
        message = (
            f"Document type: {document['category']}\n"
            f"Key details: {document['details_json'][:600]}\n"
            f"Start of the document: {document['extracted_text'][:600]}\n" + message
        )
    reply = call_ollama(
        [{"role": "system", "content": CATEGORY_PROMPT}, {"role": "user", "content": message}],
        max_words=3,
    ).lower()
    for category in sorted(lawyer_data.CASE_CATEGORIES, key=len, reverse=True):  # "Cyber crime" before "Criminal"
        if category.lower() in reply:
            return category
    return "Criminal" if document is not None and document["category"] == "FIR" else "Civil"


def suggest_lawyers(question, document, history, lawyers, reason):
    """Pick the case category and the city, then rank the lawyers with the normal score."""
    category = find_case_category(question, document)

    # The city: first from the question (and the user's last messages), then from the document.
    city, area = find_location(question + " " + " ".join(m.get("text", "") for m in history[-2:] if m.get("role") == "user"))
    if city is None and document is not None:
        city, area = find_location(document["details_json"] + " " + document["extracted_text"][:3000])
    city_guessed = city is None
    if city_guessed:
        city = "Bengaluru"  # no city found: use the state capital

    results = scoring.recommend(lawyers, category, city, area, only_matching=True, limit=SUGGESTED_LAWYER_COUNT)
    return {
        "reason": reason,
        "category": category,
        "city": city,
        "area": area,
        "cityGuessed": city_guessed,
        "results": results,
    }


def lawyers_context(suggestion):
    """The suggested lawyers as text for the prompt."""
    place = (suggestion["area"] + ", " if suggestion["area"] else "") + suggestion["city"]
    lines = []
    for number, result in enumerate(suggestion["results"], start=1):
        lawyer = result["lawyer"]
        lines.append(
            f"{number}. {lawyer['name']} – {', '.join(lawyer['specializations'])}; {lawyer['area']}, {lawyer['city']};"
            f" {lawyer['experience_years']} years; website score {result['score']['final_score']}/100"
        )
    return (
        f"SUGGESTED LAWYERS (from this website's own lawyer list, for a {suggestion['category']} case near {place},"
        " ranked by the website's score). The website shows them as cards under your answer:\n" + "\n".join(lines)
    )


# ---------------------------------------------------------------------------
# The main function, called by server.py
# ---------------------------------------------------------------------------

def explain(question, document=None, history=None, lawyers=None):
    """Answer one question. document is a row from the documents table, or None.
    lawyers is the list of lawyers from the database (for the suggestions).
    Returns {"answer": str, "sources": [...], "mode": str, "lawyers": None or {...}}."""
    history = history or []
    check_ollama()

    # 0. What kind of message is it?
    kind = classify_question(question, history)
    if kind == "OFFTOPIC":
        return {"answer": OFF_TOPIC_REPLY, "sources": [], "mode": OLLAMA_MODEL, "lawyers": None}
    if kind == "CHAT":
        answer = call_ollama([{"role": "system", "content": CHAT_PROMPT}, {"role": "user", "content": question}])
        return {"answer": answer, "sources": [], "mode": OLLAMA_MODEL, "lawyers": None}

    # Lawyer suggestions: only for a document brief or a question about lawyers.
    suggestion = None
    reason = should_suggest_lawyers(question, document)
    if reason and lawyers:
        suggestion = suggest_lawyers(question, document, history, lawyers, reason)
        if not suggestion["results"]:
            suggestion = None

    # 1. Retrieve
    document_passages = retrieve_document_passages(document, question)
    law_passages = retrieve_law_passages(question, document, history)

    # 2. Augment: instructions + retrieved passages, then the last few chat messages, then the question.
    context = build_context(document, document_passages, law_passages)
    if suggestion is not None:
        context += "\n\n==========\n\n" + lawyers_context(suggestion)
    messages = [{"role": "system", "content": SYSTEM_PROMPT + "\n\n" + context}]
    for old_message in history[-6:]:
        role = "assistant" if old_message.get("role") == "assistant" else "user"
        text = (old_message.get("text") or "").strip()
        if text:
            messages.append({"role": role, "content": text})
    # A short reminder next to the question: small models follow the most recent instruction best.
    if law_passages:
        reminder = (
            "\n\n(Reminder: answer in detail and in simple words. Take section numbers only from the LEGAL"
            " EXTRACTS and name the correct Act for each. Ignore extracts that do not fit the question.)"
        )
    else:
        reminder = (
            "\n\n(Reminder: answer in detail and in simple words. No legal extract matched this question, so do"
            " NOT mention any Act or section number (no BNS, BNSS or BSA). Give general practical guidance.)"
        )
    if suggestion is not None and suggestion["reason"] == "asked":
        reminder += (
            " The user asked about lawyers: recommend the SUGGESTED LAWYERS by name, one short line each saying why"
            " they fit. Refer to each lawyer by name (not 'he' or 'she'). Never name any other lawyer and never"
            " promise a result."
        )
    elif suggestion is not None:
        reminder += (
            " End by saying that suitable lawyers for this kind of case are shown below the answer."
            " Do not name any lawyer."
        )
    messages.append({"role": "user", "content": question + reminder})

    # 3. Generate
    answer = call_ollama(messages)

    # Sources shown under a legal answer: the document pages and law extracts that were given to the model.
    sources = []
    if document is not None:
        for page in sorted({p["page"] for p in document_passages}) or [1]:
            sources.append({"type": "document", "title": document["name"], "page": page})
    for p in law_passages:
        title = p["title"] + (f", Section {p['section']}" if p.get("section") else "")
        source = {"type": "law", "title": title, "page": p["page"]}
        if source not in sources:  # two passages can come from the same page
            sources.append(source)
    return {"answer": answer, "sources": sources, "mode": OLLAMA_MODEL, "lawyers": suggestion}
