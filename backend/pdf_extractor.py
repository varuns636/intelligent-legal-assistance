"""PDF text and legal-detail extraction (PyMuPDF if available, pure-Python fallback)."""

import re
import zlib


def _extract_pages_pymupdf(file_path):
    import pymupdf

    pages = []
    with pymupdf.open(file_path) as doc:
        for idx, page in enumerate(doc, start=1):
            text = page.get_text("text").strip()
            if text:
                pages.append((idx, text))
    return pages


def _unescape_pdf_string(raw_bytes):
    text = raw_bytes.decode("latin-1", errors="ignore")
    text = (
        text.replace("\\n", "\n")
        .replace("\\r", "\r")
        .replace("\\t", "\t")
        .replace("\\(", "(")
        .replace("\\)", ")")
        .replace("\\\\", "\\")
    )
    return text


def _extract_pdf_paren_strings(data):
    """Extract PDF literal strings (...) handling escapes and nested parentheses."""
    results = []
    i = 0
    n = len(data)
    while i < n:
        if data[i] == ord("("):
            depth = 1
            start = i + 1
            i += 1
            while i < n and depth > 0:
                if data[i] == ord("\\"):
                    i += 2
                    continue
                if data[i] == ord("("):
                    depth += 1
                elif data[i] == ord(")"):
                    depth -= 1
                i += 1
            if depth == 0:
                results.append(_unescape_pdf_string(data[start : i - 1]))
        else:
            i += 1
    return results


def _extract_text_from_stream(stream_bytes):
    # Try FlateDecode decompression if zlib header is present
    data = stream_bytes
    for wbits in (zlib.MAX_WBITS, -zlib.MAX_WBITS):
        try:
            data = zlib.decompress(stream_bytes, wbits)
            break
        except Exception:
            pass

    # Extract text inside PDF Tj / TJ operators
    chunks = []
    for block in re.findall(rb"BT\b(.*?)\bET", data, flags=re.S):
        extracted = _extract_pdf_paren_strings(block)
        if extracted:
            chunks.append("".join(extracted))

    if not chunks:
        chunks = _extract_pdf_paren_strings(data)

    joined = "\n".join(c.strip() for c in chunks if c.strip())
    return joined


def _extract_pages_pure_python(file_path):
    with open(file_path, "rb") as f:
        raw = f.read()

    pages = []
    page_num = 1
    for match in re.finditer(rb"stream\r?\n(.*?)\r?\nendstream", raw, flags=re.S):
        extracted = _extract_text_from_stream(match.group(1))
        if extracted and any(ch.isalpha() for ch in extracted):
            pages.append((page_num, extracted))
            page_num += 1

    if not pages:
        # Fallback: extract printable ASCII/UTF-8 runs if PDF uses non-standard encoding
        ascii_runs = re.findall(rb"[A-Za-z0-9][A-Za-z0-9 ,.:;/@()\-'\n]{8,}", raw)
        cleaned = "\n".join(
            r.decode("utf-8", errors="ignore").strip()
            for r in ascii_runs
            if not r.startswith((b"obj", b"endobj", b"Type", b"Filter", b"Length"))
        )
        if cleaned:
            pages.append((1, cleaned[:6000]))

    return pages


def extract_pdf(file_path, category="FIR", filename="document.pdf"):
    """Return (full_text, details_list) extracted from a PDF file."""
    pages = []
    try:
        pages = _extract_pages_pymupdf(file_path)
    except ImportError:
        pages = _extract_pages_pure_python(file_path)
    except Exception:
        pages = _extract_pages_pure_python(file_path)

    if not pages:
        full_text = (
            f"Uploaded file: {filename} ({category}).\n"
            "No selectable text stream was found in this PDF (it may be a scanned image PDF)."
        )
        details = [
            {"label": "File name", "value": filename, "page": 1},
            {"label": "Category", "value": category, "page": 1},
            {"label": "Extraction note", "value": "No embedded text found (scanned/image PDF).", "page": 1},
        ]
        return full_text, details

    full_text = "\n\n".join(f"--- Page {p} ---\n{txt}" for p, txt in pages)
    details = extract_structured_details(pages, category, filename)
    return full_text, details


def extract_structured_details(pages, category, filename):
    """Extract key legal fields and their page numbers using regex heuristics."""
    patterns = [
        ("FIR / Reference No.", r"(?:FIR\s*No\.?|Reference\s*No\.?|Case\s*No\.?)\s*[:\-]?\s*([^\n]{3,60})"),
        ("Legal sections", r"(?:Acts?\s*&?\s*Sections?|Sections?|BNS|IPC)\s*[:\-]?\s*([^\n]{3,80})"),
        ("Date / Time", r"(?:Date(?:\s*and\s*time)?(?:\s*of\s*(?:incident|occurrence|purchase))?|Occurrence)\s*[:\-]?\s*([^\n]{3,60})"),
        ("Place / Location", r"(?:Place(?:\s*of\s*(?:incident|occurrence))?|Location|Address|P\.S\.)\s*[:\-]?\s*([^\n]{3,80})"),
        ("Complainant / Buyer", r"(?:Complainant|Applicant|Buyer|Petitioner)\s*[:\-]?\s*([^\n]{2,60})"),
        ("Accused / Respondent", r"(?:Accused|Respondent|Seller)\s*[:\-]?\s*([^\n]{2,60})"),
        ("Property / Amount", r"(?:Property\s*stolen|Amount(?:\s*paid)?|Item)\s*[:\-]?\s*([^\n]{2,80})"),
        ("Witness / Evidence", r"(?:Witness|Evidence)\s*[:\-]?\s*([^\n]{2,80})"),
        ("Investigating officer", r"(?:Investigating\s*officer|Action\s*taken|Officer)\s*[:\-]?\s*([^\n]{2,80})"),
    ]

    details = []
    seen_labels = set()
    for page_num, text in pages:
        for label, pattern in patterns:
            if label in seen_labels:
                continue
            m = re.search(pattern, text, flags=re.IGNORECASE)
            if m:
                val = m.group(1).strip(" .:-")
                if val:
                    details.append({"label": label, "value": val, "page": page_num})
                    seen_labels.add(label)

    if not details:
        first_line = pages[0][1].splitlines()[0][:100] if pages[0][1].splitlines() else filename
        details = [
            {"label": "Document", "value": filename, "page": 1},
            {"label": "Category", "value": category, "page": 1},
            {"label": "Pages extracted", "value": str(len(pages)), "page": 1},
            {"label": "Opening text", "value": first_line, "page": 1},
        ]

    return details
