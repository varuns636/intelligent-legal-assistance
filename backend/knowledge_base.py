"""
knowledge_base.py — the RAG (Retrieval-Augmented Generation) part of Module 2.

RAG in three steps:
  1. RETRIEVE: find the passages that are most related to the user's question,
     from (a) the legal knowledge base and (b) the user's uploaded document.
  2. AUGMENT: put those passages into the prompt for the AI model.
  3. GENERATE: Gemma (through Ollama) writes the answer using those passages.
This file does step 1. Steps 2 and 3 are in ai_explainer.py.

How the search works:
  - Every text is cut into small pieces called "chunks" (about 1000 characters).
  - The Sentence Transformers model (all-MiniLM-L6-v2) turns each chunk into a
    vector: a list of 384 numbers that represents its MEANING.
  - The vectors are saved in ChromaDB, a vector database stored in backend/chroma_db/.
  - The question is turned into a vector too. ChromaDB returns the chunks whose
    vectors are closest to it, i.e. the chunks with the most similar meaning,
    even if they use different words ("snatched my phone" finds "theft").

Two ChromaDB collections (like two tables):
  - "legal_knowledge": the law books in backend/knowledge_base/pdfs/.
     Build it once (and again after adding a PDF) with:
         .venv/bin/python knowledge_base.py
  - "user_documents": the PDFs uploaded by users. A document is added when it is
     uploaded, or the first time someone asks a question about it.
"""

import os
import re

import chromadb
import pymupdf  # PyMuPDF, reads the text of PDF pages
from sentence_transformers import SentenceTransformer

BACKEND_DIR = os.path.dirname(os.path.abspath(__file__))
PDF_DIR = os.path.join(BACKEND_DIR, "knowledge_base", "pdfs")
CHROMA_DIR = os.path.join(BACKEND_DIR, "chroma_db")

EMBEDDING_MODEL_NAME = "sentence-transformers/all-MiniLM-L6-v2"
CHUNK_SIZE = 1000     # characters in one chunk
CHUNK_OVERLAP = 200   # characters shared by two neighbouring chunks, so no sentence is lost at a cut

# The law books in the knowledge base.
# "act" is a short code. It is used when the user writes, for example, "BNS 303".
# Documents that are not Acts (SOPs, judgments) have act = "".
KNOWLEDGE_SOURCES = [
    {
        "file": "bharatiya_nyaya_sanhita_2023.pdf",
        "title": "Bharatiya Nyaya Sanhita, 2023 (BNS)",
        "act": "BNS",
        "url": "https://cdtihyd.gov.in/static/download/LatestLaws/THE_BHARATIYA_NYAYA_SANHITA_2023.pdf",
    },
    {
        "file": "bharatiya_nagarik_suraksha_sanhita_2023.pdf",
        "title": "Bharatiya Nagarik Suraksha Sanhita, 2023 (BNSS)",
        "act": "BNSS",
        "url": "https://www.ncrb.mha.gov.in/uploads/SankalanPortal/DownloadPDF/BNSS2023.pdf",
        # This PDF has more than the Act itself. The sections of the Act are on pages 46-262.
        "act_pages": (46, 262),
        # Other useful parts get their own title, so the AI knows what they are.
        # (A table in the First Schedule lists BNS section numbers; without its own title
        # the AI would think those numbers are BNSS sections.)
        "other_parts": [
            (1, 45, "BNSS – index, and table of the old CrPC sections that each BNSS section replaces"),
            (263, 338, "BNSS First Schedule – table of BNS offences: cognizable or not, bailable or not, punishment"),
        ],
        # All other pages (the Second Schedule, pages 339-400, which is only blank forms) are skipped.
    },
    {
        "file": "sop_fir_registration_and_preliminary_enquiry.pdf",
        "title": "BPR&D – SOP on Registration of FIR and Preliminary Enquiry",
        "act": "",
        "url": "https://bprd.mha.gov.in/uploads/pdf/1720265696_7d2a5fcaa27d7d6f5245.pdf",
    },
    {
        "file": "sop_zero_fir_and_efir.pdf",
        "title": "BPR&D – SOP on Zero FIR and e-FIR",
        "act": "",
        "url": "https://bprd.mha.gov.in/uploads/pdf/SOP_on_Zero_FIR%20%26%20eFIR%20-%20NCL%202023.pdf",
    },
    {
        "file": "judgment_dk_basu_v_state_of_west_bengal_1996.pdf",
        "title": "Supreme Court – D.K. Basu v. State of West Bengal (1996): rights on arrest",
        "act": "",
        "url": "https://indian-supreme-court-judgments.s3.amazonaws.com/data/pdf/year%3D1996/english/S_1996_10_284_320_EN.pdf",
    },
    {
        "file": "judgment_arnesh_kumar_v_state_of_bihar_2014.pdf",
        "title": "Supreme Court – Arnesh Kumar v. State of Bihar (2014): limits on arrest",
        "act": "",
        "url": "https://indian-supreme-court-judgments.s3.ap-south-1.amazonaws.com/data/pdf/year=2014/english/2014_8_128_143_EN.pdf",
    },
]
# Not included:
#  - Bharatiya Sakshya Adhiniyam, 2023 (BSA): the PDF is a scanned image with no text, so it cannot be searched.
#  - Lalita Kumari v. Govt. of U.P. (2013): the mphc.gov.in website could not be reached to download it.
# To add a document: put the PDF in knowledge_base/pdfs/, add it to this list, and run this file again.

# Loaded only once, the first time they are needed (loading the model takes a few seconds).
_embedding_model = None
_chroma_client = None


# ---------------------------------------------------------------------------
# Basic helpers
# ---------------------------------------------------------------------------

def get_embedding_model():
    global _embedding_model
    if _embedding_model is None:
        _embedding_model = SentenceTransformer(EMBEDDING_MODEL_NAME)
    return _embedding_model


def get_collection(name):
    global _chroma_client
    if _chroma_client is None:
        _chroma_client = chromadb.PersistentClient(path=CHROMA_DIR)
    return _chroma_client.get_or_create_collection(name)


def embed(texts):
    """Turn a list of texts into a list of vectors (one vector per text)."""
    vectors = get_embedding_model().encode(texts, normalize_embeddings=True, batch_size=32)
    return vectors.tolist()


def clean_text(text):
    """Remove extra spaces and empty lines that PDFs often contain."""
    text = text.replace(" ", " ")
    text = re.sub(r"P a g e \| \d+", "", text)  # page headers in the BNSS PDF
    # Gazette page headers in the BNS PDF: "THE GAZETTE OF INDIA EXTRAORDINARY", "Sec. 1]", lines of ____, page numbers
    text = re.sub(r"(?m)^\s*(THE GAZETTE OF INDIA EXTRAORDINARY|\[?Sec\. 1\]?|PART II.*|_{5,}|\d{1,3})\s*$", "", text)
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r"\n\s*\n+", "\n", text)
    return text.strip()


def split_into_chunks(text):
    """Cut a long text into overlapping chunks of about CHUNK_SIZE characters.
    We try to cut at the end of a line so that sentences stay whole."""
    chunks = []
    start = 0
    while start < len(text):
        end = start + CHUNK_SIZE
        if end < len(text):
            last_newline = text.rfind("\n", start + CHUNK_SIZE // 2, end)
            if last_newline != -1:
                end = last_newline
        chunk = text[start:end].strip()
        if len(chunk) > 40:  # skip tiny pieces such as page numbers
            chunks.append(chunk)
        if end >= len(text):
            break
        start = end - CHUNK_OVERLAP
    return chunks


# A section in an Act starts on a new line with its number, e.g. "303. (1) Whoever ..." or "304. Theft is ..."
SECTION_START = re.compile(r"(?m)^\s*(\d{1,3})\.\s+(?:\(\d+\)\s*)?[A-Z(]")


def split_into_sections(pages):
    """Cut the pages of an Act into its sections, e.g. section "303" = the text from "303." to "304.".
    pages is a list of (page_number, text). Returns {"303": {"text": ..., "page": 79}, ...}.
    The table of contents at the start of an Act also has lines like "303. Theft." — those are short,
    so for each number we keep the LONGEST text, which is the real section."""
    sections = {}

    def keep(section):
        if section is None:
            return
        old = sections.get(section["number"])
        if old is None or len(section["text"]) > len(old["text"]):
            sections[section["number"]] = section

    current = None
    for page_number, text in pages:
        position = 0
        for match in SECTION_START.finditer(text):
            if current is not None:
                current["text"] += text[position:match.start()]
            keep(current)
            current = {"number": match.group(1), "page": page_number, "text": ""}
            position = match.start()
        if current is not None:
            current["text"] += text[position:] + "\n"
    keep(current)

    # Very long sections are shortened. We keep the beginning (the definition) and the end
    # (usually the punishment) and drop the middle (mostly explanations and illustrations).
    for section in sections.values():
        text = section["text"].strip()
        if len(text) > 4000:
            text = text[:2000] + "\n[...]\n" + text[-2000:]
        section["text"] = text
    return sections


def _add_in_batches(collection, ids, texts, metadatas):
    """Save texts with their vectors in ChromaDB, 200 at a time (faster than one by one)."""
    for i in range(0, len(texts), 200):
        collection.add(
            ids=ids[i:i + 200],
            documents=texts[i:i + 200],
            metadatas=metadatas[i:i + 200],
            embeddings=embed(texts[i:i + 200]),
        )


def page_title(source, page_number):
    """The title to show for one page of a source, or None if the page is skipped."""
    if "act_pages" not in source:
        return source["title"]  # simple PDFs: every page has the PDF's title
    first, last = source["act_pages"]
    if first <= page_number <= last:
        return source["title"]
    for part_first, part_last, part_title in source.get("other_parts", []):
        if part_first <= page_number <= part_last:
            return part_title
    return None


def build_knowledge_base():
    """Read every PDF in KNOWLEDGE_SOURCES and save it in two ChromaDB collections:
    - "legal_knowledge": chunks of every PDF, for the meaning-based search;
    - "law_sections": every section of the Acts (BNS, BNSS) as one piece, to look up "BNS 303" exactly."""
    global _chroma_client
    if _chroma_client is None:
        _chroma_client = chromadb.PersistentClient(path=CHROMA_DIR)
    # Start again from empty collections.
    for name in ("legal_knowledge", "law_sections"):
        try:
            _chroma_client.delete_collection(name)
        except Exception:
            pass
    chunk_collection = get_collection("legal_knowledge")
    section_collection = get_collection("law_sections")

    for source in KNOWLEDGE_SOURCES:
        pdf_path = os.path.join(PDF_DIR, source["file"])
        if not os.path.exists(pdf_path):
            print(f"  MISSING: {source['file']} (download it from {source['url']})")
            continue

        with pymupdf.open(pdf_path) as pdf:
            all_pages = [(number, clean_text(page.get_text("text"))) for number, page in enumerate(pdf, start=1)]

        # (a) Chunks, for the meaning-based search
        ids, texts, metadatas = [], [], []
        for page_number, page_text in all_pages:
            title = page_title(source, page_number)
            if title is None:
                continue  # a page we skip
            for chunk_number, chunk in enumerate(split_into_chunks(page_text)):
                ids.append(f"{source['file']}-p{page_number}-c{chunk_number}")
                texts.append(chunk)
                metadatas.append({"title": title, "act": source["act"], "page": page_number})
        _add_in_batches(chunk_collection, ids, texts, metadatas)
        message = f"  {source['title']}: {len(texts)} chunks"

        # (b) Whole sections, only for Acts
        if source["act"]:
            first, last = source.get("act_pages", (1, len(all_pages)))
            act_pages = [(number, text) for number, text in all_pages if first <= number <= last]
            sections = split_into_sections(act_pages)
            ids, texts, metadatas = [], [], []
            for number, section in sections.items():
                ids.append(f"{source['act']}-{number}")
                texts.append(section["text"])
                metadatas.append({"title": source["title"], "act": source["act"],
                                  "section": number, "page": section["page"]})
            _add_in_batches(section_collection, ids, texts, metadatas)
            message += f", {len(sections)} sections"
        print(message)

    print(f"Done. Saved in {CHROMA_DIR}")


def knowledge_base_is_ready():
    return get_collection("legal_knowledge").count() > 0


# ---------------------------------------------------------------------------
# Searching the legal knowledge base
# ---------------------------------------------------------------------------

# How far apart two meanings may be and still count as "related".
# 0 = same meaning; about 0.5-1.2 = related; above about 1.3 = unrelated (found by testing).
MAX_DISTANCE = 1.3


def _to_passages(result):
    """Turn a ChromaDB query result into a simple list of dictionaries."""
    passages = []
    for text, meta, distance in zip(result["documents"][0], result["metadatas"][0], result["distances"][0]):
        passages.append({"text": text, "distance": distance, **meta})
    return passages


def search_knowledge(query, top_k=4):
    """Return up to top_k law passages whose meaning is closest to the query.
    Both collections are searched: small chunks (good for SOPs and judgments) and
    whole Act sections (good for "what does the law say about ..."). Passages that are
    not related enough (distance above MAX_DISTANCE) are left out, so for a question the
    knowledge base does not cover, nothing is returned and the AI does not use wrong extracts."""
    query_vector = embed([query])
    passages = []
    for name in ("legal_knowledge", "law_sections"):
        collection = get_collection(name)
        if collection.count() > 0:
            passages += _to_passages(collection.query(query_embeddings=query_vector, n_results=top_k))
    passages = [p for p in passages if p["distance"] <= MAX_DISTANCE]
    passages.sort(key=lambda p: p["distance"])  # closest first
    return passages[:top_k]


# "BNS 303", "BNSS section 173", "Section 303 of BNS", "s. 115(2) BNS" ...
SECTION_MENTION = re.compile(
    r"\b(BNSS|BNS|BSA)\s*(?:section|sec\.?|s\.)?\s*(\d{1,3})"
    r"|\b(?:section|sec\.?)\s*(\d{1,3})(?:\s*\(\d+\))?\s*(?:of\s*(?:the\s*)?)?(BNSS|BNS|BSA)?",
    re.IGNORECASE,
)


def find_section_mentions(text):
    """Find the sections mentioned in a text. Returns pairs like [("BNS", "303"), ("BNSS", "173")].
    "Section 303" without an Act name is treated as BNS (the main criminal law)."""
    found = []
    for match in SECTION_MENTION.finditer(text):
        act = (match.group(1) or match.group(4) or "BNS").upper()
        number = match.group(2) or match.group(3)
        if (act, number) not in found:
            found.append((act, number))
    return found


# Shortcuts for the most common topics. If the question contains one of these words, the matching
# section is always given to the AI, even if the meaning-based search misses it.
# (A word ending in * also matches longer words: "cheat*" matches "cheated" and "cheating".)
COMMON_TOPICS = [
    (["murder*", "killed"], "BNS", "103"),
    (["hurt", "beat*", "assault*", "attacked", "injur*"], "BNS", "115"),
    (["theft", "stolen", "stole", "steal*"], "BNS", "303"),
    (["snatch*"], "BNS", "304"),
    (["extortion", "blackmail*"], "BNS", "308"),
    (["robbery", "robbed"], "BNS", "309"),
    (["breach of trust"], "BNS", "316"),
    (["cheat*", "fraud*", "scam*", "deceiv*"], "BNS", "318"),
    (["trespass*"], "BNS", "329"),
    (["threat*", "intimidat*"], "BNS", "351"),
    (["defam*"], "BNS", "356"),
    (["rape*"], "BNS", "64"),
    (["sexual harassment", "harass*"], "BNS", "75"),
    (["stalk*"], "BNS", "78"),
    (["dowry"], "BNS", "80"),
    (["cruelty", "domestic violence"], "BNS", "85"),
    (["forg*", "fake document*"], "BNS", "336"),
    (["fir", "firs", "first information report"], "BNSS", "173"),
    (["arrest*"], "BNSS", "35"),
    (["bail"], "BNSS", "480"),
]


def find_topic_sections(text):
    """Return the sections for the common topics found in a text, e.g. "I was cheated" -> [("BNS", "318")]."""
    found = []
    for words, act, number in COMMON_TOPICS:
        for word in words:
            pattern = r"\b" + re.escape(word.rstrip("*")) + (r"\w*" if word.endswith("*") else r"\b")
            if re.search(pattern, text, flags=re.IGNORECASE):
                found.append((act, number))
                break
    return found


def get_section_text(act, number):
    """Return the passage of one section, e.g. get_section_text("BNS", "303"), or None if not found."""
    result = get_collection("law_sections").get(ids=[f"{act}-{number}"], include=["documents", "metadatas"])
    if not result["ids"]:
        return None
    return {"text": result["documents"][0], **result["metadatas"][0]}


# ---------------------------------------------------------------------------
# The user's uploaded documents
# ---------------------------------------------------------------------------

def split_document_pages(extracted_text):
    """The extracted text of an upload looks like "--- Page 1 ---\\n...\\n\\n--- Page 2 ---\\n...".
    Return a list of (page_number, page_text). Text without page markers counts as page 1."""
    parts = re.split(r"---\s*Page\s*(\d+)\s*---", extracted_text)
    if len(parts) == 1:
        return [(1, extracted_text)]
    pages = []
    for i in range(1, len(parts), 2):
        pages.append((int(parts[i]), parts[i + 1].strip()))
    return pages


def add_user_document(doc_id, user_id, extracted_text):
    """Cut an uploaded document into chunks and save them in ChromaDB."""
    collection = get_collection("user_documents")
    remove_user_document(doc_id)  # avoid duplicates if it was added before

    ids, texts, metadatas = [], [], []
    for page_number, page_text in split_document_pages(extracted_text):
        for chunk_number, chunk in enumerate(split_into_chunks(clean_text(page_text))):
            ids.append(f"{doc_id}-p{page_number}-c{chunk_number}")
            texts.append(chunk)
            metadatas.append({"doc_id": doc_id, "user_id": user_id, "page": page_number})
    if texts:
        collection.add(ids=ids, documents=texts, metadatas=metadatas, embeddings=embed(texts))


def user_document_is_indexed(doc_id):
    result = get_collection("user_documents").get(where={"doc_id": doc_id}, limit=1)
    return len(result["ids"]) > 0


def search_user_document(doc_id, query, top_k=4):
    """Return the top_k chunks of ONE uploaded document that are closest to the query."""
    collection = get_collection("user_documents")
    result = collection.query(
        query_embeddings=embed([query]),
        n_results=top_k,
        where={"doc_id": doc_id},
    )
    return _to_passages(result)


def remove_user_document(doc_id):
    get_collection("user_documents").delete(where={"doc_id": doc_id})


def remove_all_user_documents(user_id):
    get_collection("user_documents").delete(where={"user_id": user_id})


# Run this file directly to build (or rebuild) the legal knowledge base.
if __name__ == "__main__":
    print("Building the legal knowledge base (the first run also downloads the embedding model)...")
    build_knowledge_base()
