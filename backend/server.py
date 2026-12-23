"""Zero-dependency HTTP + REST API server for Intelligent Legal Assistance."""

from email.parser import BytesParser
from email.policy import default as email_policy
from http import HTTPStatus
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import os
import secrets
import sys
import urllib.parse
from datetime import datetime, timezone

BACKEND_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.dirname(BACKEND_DIR)
FRONTEND_DIR = os.path.join(PROJECT_ROOT, "frontend")

if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

try:
    import ai_explainer
    import knowledge_base
except ImportError as error:
    sys.exit(
        f"Missing package: {error.name}.\n"
        "Start the server with the project's virtual environment:  backend/.venv/bin/python backend/server.py\n"
        "(First-time setup: see README.md)"
    )
import db
import lawyer_data
import pdf_extractor
import scoring

def load_lawyers(conn):
    """All lawyers from the database, as dicts for scoring.recommend()."""
    return [
        {
            "id": row["id"],
            "name": row["name"],
            "specializations": json.loads(row["specializations_json"]),
            "city": row["city"],
            "area": row["area"],
            "state": row["state"],
            "experience_years": row["experience_years"],
            "success_score": row["success_score"],
        }
        for row in conn.execute("SELECT * FROM lawyers").fetchall()
    ]


def serialize_recommendation(result):
    """One scoring.recommend() result in the camelCase shape the frontend uses."""
    lawyer, score = result["lawyer"], result["score"]
    return {
        "lawyer": {
            "id": lawyer["id"],
            "name": lawyer["name"],
            "specializations": lawyer["specializations"],
            "city": lawyer["city"],
            "area": lawyer["area"],
            "state": lawyer["state"],
            "experienceYears": lawyer["experience_years"],
            "successScore": lawyer["success_score"],
        },
        "score": {
            "specialization": score["specialization"],
            "location": score["location"],
            "experience": score["experience"],
            "success": score["success"],
            "finalScore": score["final_score"],
        },
    }


def save_chat_message(conn, conversation_id, role, text, sources=None, lawyers=None):
    """Store one chat message (Module 2), so the chat is still there later, like in ChatGPT."""
    now = _now_iso()
    conn.execute(
        """
        INSERT INTO chat_messages (conversation_id, role, text, sources_json, lawyers_json, created_at)
        VALUES (?, ?, ?, ?, ?, ?)
        """,
        (conversation_id, role, text, json.dumps(sources or []), json.dumps(lawyers), now),
    )
    conn.execute("UPDATE conversations SET updated_at = ? WHERE id = ?", (now, conversation_id))


def _now_iso():
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


def _new_id(prefix):
    return f"{prefix}-{int(datetime.now(timezone.utc).timestamp() * 1000)}-{secrets.token_hex(2)}"


def _serialize_doc(row, include_text=False):
    obj = {
        "id": row["id"],
        "name": row["name"],
        "category": row["category"],
        "sizeBytes": row["size_bytes"],
        "uploadedAt": row["uploaded_at"],
        "details": json.loads(row["details_json"]),
    }
    if include_text:
        obj["text"] = row["extracted_text"]
    return obj


def _serialize_case(row):
    return {
        "id": row["id"],
        "title": row["title"],
        "category": row["category"],
        "status": row["status"],
        "description": row["description"],
        "location": row["location"],
        "referenceNumber": row["reference_number"],
        "court": row["court"],
        "filedOn": row["filed_on"],
    }


def _serialize_hearing(row):
    return {
        "id": row["id"],
        "caseId": row["case_id"],
        "date": row["date"],
        "place": row["place"],
        "purpose": row["purpose"],
    }


def _serialize_update(row):
    return {
        "id": row["id"],
        "caseId": row["case_id"],
        "date": row["date"],
        "note": row["note"],
    }


def _serialize_request(conn, row):
    """One consultation request, with the client's and the lawyer's names added."""
    client = conn.execute("SELECT name, email FROM users WHERE id = ?", (row["client_id"],)).fetchone()
    lawyer = conn.execute("SELECT name, city, area FROM lawyers WHERE id = ?", (row["lawyer_id"],)).fetchone()
    return {
        "id": row["id"],
        "clientName": client["name"] if client else "Deleted user",
        "clientEmail": client["email"] if client else "",
        "lawyerId": row["lawyer_id"],
        "lawyerName": lawyer["name"] if lawyer else "Unknown lawyer",
        "lawyerPlace": f"{lawyer['area']}, {lawyer['city']}" if lawyer else "",
        "caseCategory": row["case_category"],
        "message": row["message"],
        "status": row["status"],
        "reply": row["reply"],
        "createdAt": row["created_at"],
        "updatedAt": row["updated_at"],
    }


class AppHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=FRONTEND_DIR, **kwargs)

    def end_headers(self):
        # Tell the browser to check for a new version of every page, script and style each time.
        # Without this, the browser can keep using an old copy of a file after it was changed.
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def log_message(self, format, *args):
        print(f"[{self.log_date_time_string()}] {format % args}")

    def _send_json(self, status, payload):
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _read_json_body(self):
        length = int(self.headers.get("Content-Length", "0"))
        if length <= 0:
            return {}
        raw = self.rfile.read(length)
        return json.loads(raw.decode("utf-8"))

    def _parse_multipart(self):
        content_type = self.headers.get("Content-Type", "")
        length = int(self.headers.get("Content-Length", "0"))
        body = self.rfile.read(length)
        header_bytes = f"Content-Type: {content_type}\r\nMIME-Version: 1.0\r\n\r\n".encode("utf-8")
        msg = BytesParser(policy=email_policy).parsebytes(header_bytes + body)
        fields = {}
        files = {}
        for part in msg.iter_parts():
            name = part.get_param("name", header="content-disposition")
            filename = part.get_filename()
            payload = part.get_payload(decode=True)
            if filename:
                files[name] = (os.path.basename(filename), payload)
            elif name:
                fields[name] = payload.decode("utf-8", errors="replace")
        return fields, files

    def _get_auth_user(self, conn):
        auth = self.headers.get("Authorization", "")
        if not auth.startswith("Bearer "):
            return None
        token = auth[7:].strip()
        if not token:
            return None
        return conn.execute(
            """
            SELECT u.id, u.name, u.email, u.role, u.lawyer_id
            FROM sessions s
            JOIN users u ON u.id = s.user_id
            WHERE s.token = ?
            """,
            (token,),
        ).fetchone()

    def _require_user(self, conn, role="client"):
        """The logged-in user, or None (an error was already sent).
        role = which kind of account may use this route: "client", "advocate", "admin", or None for any.
        So a client can never open an admin route, even by typing the address by hand."""
        user = self._get_auth_user(conn)
        if user is None:
            self._send_json(HTTPStatus.UNAUTHORIZED, {"error": "Authentication required."})
            return None
        if role is not None and user["role"] != role:
            self._send_json(HTTPStatus.FORBIDDEN, {"error": f"This page is only for {role} accounts."})
            return None
        return user

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path
        if not path.startswith("/api/"):
            return super().do_GET()

        query = urllib.parse.parse_qs(parsed.query)

        if path == "/api/health":
            return self._send_json(HTTPStatus.OK, {"status": "ok"})

        with db.get_conn() as conn:
            if path == "/api/auth/me":
                user = self._require_user(conn, role=None)
                if not user:
                    return
                return self._send_json(HTTPStatus.OK, {"user": dict(user)})

            if path == "/api/dashboard":
                user = self._require_user(conn)
                if not user:
                    return
                cases = [
                    _serialize_case(r)
                    for r in conn.execute("SELECT * FROM cases WHERE user_id = ? ORDER BY filed_on DESC", (user["id"],)).fetchall()
                ]
                hearings = [
                    _serialize_hearing(r)
                    for r in conn.execute(
                        """
                        SELECT h.* FROM hearings h
                        JOIN cases c ON c.id = h.case_id
                        WHERE c.user_id = ?
                        ORDER BY h.date ASC
                        """,
                        (user["id"],),
                    ).fetchall()
                ]
                documents = [
                    _serialize_doc(r)
                    for r in conn.execute(
                        "SELECT * FROM documents WHERE user_id = ? ORDER BY uploaded_at DESC", (user["id"],)
                    ).fetchall()
                ]
                return self._send_json(
                    HTTPStatus.OK,
                    {"cases": cases, "hearings": hearings, "documents": documents},
                )

            if path == "/api/documents":
                user = self._require_user(conn)
                if not user:
                    return
                rows = conn.execute(
                    "SELECT * FROM documents WHERE user_id = ? ORDER BY uploaded_at DESC", (user["id"],)
                ).fetchall()
                return self._send_json(HTTPStatus.OK, {"documents": [_serialize_doc(r, include_text=True) for r in rows]})

            if path.startswith("/api/documents/"):
                user = self._require_user(conn)
                if not user:
                    return
                doc_id = path.split("/api/documents/", 1)[1]
                row = conn.execute(
                    "SELECT * FROM documents WHERE id = ? AND user_id = ?", (doc_id, user["id"])
                ).fetchone()
                if not row:
                    return self._send_json(HTTPStatus.NOT_FOUND, {"error": "Document not found."})
                return self._send_json(HTTPStatus.OK, {"document": _serialize_doc(row, include_text=True)})

            if path == "/api/conversations":
                # The chat history list: all the user's chats, the most recently used first.
                user = self._require_user(conn)
                if not user:
                    return
                rows = conn.execute(
                    """
                    SELECT c.*, d.name AS document_name FROM conversations c
                    LEFT JOIN documents d ON d.id = c.document_id
                    WHERE c.user_id = ? ORDER BY c.updated_at DESC
                    """,
                    (user["id"],),
                ).fetchall()
                conversations = [
                    {
                        "id": row["id"],
                        "title": row["title"],
                        "documentId": row["document_id"],
                        "documentName": row["document_name"] or "",
                        "updatedAt": row["updated_at"],
                    }
                    for row in rows
                ]
                return self._send_json(HTTPStatus.OK, {"conversations": conversations})

            if path.startswith("/api/conversations/"):
                # One chat with all its messages, oldest first.
                user = self._require_user(conn)
                if not user:
                    return
                conversation_id = path.split("/api/conversations/", 1)[1]
                row = conn.execute(
                    "SELECT * FROM conversations WHERE id = ? AND user_id = ?", (conversation_id, user["id"])
                ).fetchone()
                if not row:
                    return self._send_json(HTTPStatus.NOT_FOUND, {"error": "Chat not found."})
                messages = [
                    {
                        "role": m["role"],
                        "text": m["text"],
                        "sources": json.loads(m["sources_json"]),
                        "lawyers": json.loads(m["lawyers_json"]),
                    }
                    for m in conn.execute(
                        "SELECT * FROM chat_messages WHERE conversation_id = ? ORDER BY id", (conversation_id,)
                    ).fetchall()
                ]
                return self._send_json(
                    HTTPStatus.OK,
                    {"id": row["id"], "title": row["title"], "documentId": row["document_id"], "messages": messages},
                )

            if path == "/api/lawyers/options":
                # The lists for the dropdowns on the Lawyer page, so they are written only once (lawyer_data.py).
                if not self._require_user(conn):
                    return
                return self._send_json(
                    HTTPStatus.OK,
                    {
                        "categories": lawyer_data.CASE_CATEGORIES,
                        "cities": [{"city": c, "areas": areas} for c, areas in lawyer_data.CITIES.items()],
                        "state": lawyer_data.STATE,
                        "weights": scoring.WEIGHTS,
                    },
                )

            if path == "/api/lawyers/recommend":
                user = self._require_user(conn)
                if not user:
                    return
                category = query.get("category", ["Criminal"])[0]
                city = query.get("city", ["Bengaluru"])[0]
                area = query.get("area", [""])[0]
                only_matching = query.get("onlyMatching", ["0"])[0] in ("1", "true")
                try:
                    min_experience = max(0, int(query.get("minExperience", ["0"])[0] or 0))
                except ValueError:
                    return self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Minimum experience must be a number."})
                if category not in lawyer_data.CASE_CATEGORIES:
                    return self._send_json(HTTPStatus.BAD_REQUEST, {"error": f"Unknown case category: {category}"})
                if city not in lawyer_data.CITIES:
                    return self._send_json(HTTPStatus.BAD_REQUEST, {"error": f"Unknown city: {city}"})
                if area and area not in lawyer_data.CITIES[city]:
                    area = ""  # an area from another city (e.g. after changing the city) is ignored

                results = scoring.recommend(load_lawyers(conn), category, city, area, min_experience, only_matching)
                return self._send_json(
                    HTTPStatus.OK,
                    {
                        "category": category,
                        "city": city,
                        "area": area,
                        "state": lawyer_data.STATE,
                        "results": [serialize_recommendation(r) for r in results],
                    },
                )

            if path == "/api/cases":
                user = self._require_user(conn)
                if not user:
                    return
                cases = [
                    _serialize_case(r)
                    for r in conn.execute("SELECT * FROM cases WHERE user_id = ?", (user["id"],)).fetchall()
                ]
                hearings = [
                    _serialize_hearing(r)
                    for r in conn.execute(
                        "SELECT h.* FROM hearings h JOIN cases c ON c.id = h.case_id WHERE c.user_id = ?",
                        (user["id"],),
                    ).fetchall()
                ]
                updates = [
                    _serialize_update(r)
                    for r in conn.execute(
                        "SELECT u.* FROM updates u JOIN cases c ON c.id = u.case_id WHERE c.user_id = ?",
                        (user["id"],),
                    ).fetchall()
                ]
                return self._send_json(HTTPStatus.OK, {"cases": cases, "hearings": hearings, "updates": updates})

            if path == "/api/consultations":
                # The client's own consultation requests (the Lawyer page marks those lawyers as "Requested").
                user = self._require_user(conn)
                if not user:
                    return
                rows = conn.execute(
                    "SELECT * FROM consultation_requests WHERE client_id = ? ORDER BY created_at DESC", (user["id"],)
                ).fetchall()
                return self._send_json(HTTPStatus.OK, {"requests": [_serialize_request(conn, r) for r in rows]})

            if path == "/api/advocate/overview":
                # Everything the Advocate page shows: the advocate's own lawyer profile and the requests sent to them.
                user = self._require_user(conn, role="advocate")
                if not user:
                    return
                lawyer = next((l for l in load_lawyers(conn) if l["id"] == user["lawyer_id"]), None)
                rows = conn.execute(
                    "SELECT * FROM consultation_requests WHERE lawyer_id = ? ORDER BY created_at DESC", (user["lawyer_id"],)
                ).fetchall()
                return self._send_json(
                    HTTPStatus.OK,
                    {"lawyer": lawyer, "requests": [_serialize_request(conn, r) for r in rows]},
                )

            if path == "/api/admin/overview":
                # Everything the Admin page shows: totals, all accounts, lawyers without an account, all requests.
                user = self._require_user(conn, role="admin")
                if not user:
                    return
                lawyers = {l["id"]: l for l in load_lawyers(conn)}
                users = []
                for row in conn.execute("SELECT * FROM users ORDER BY role, name").fetchall():
                    users.append({
                        "id": row["id"],
                        "name": row["name"],
                        "email": row["email"],
                        "role": row["role"],
                        "lawyerName": lawyers[row["lawyer_id"]]["name"] if row["lawyer_id"] in lawyers else "",
                        "createdAt": row["created_at"],
                        "cases": conn.execute("SELECT COUNT(*) FROM cases WHERE user_id = ?", (row["id"],)).fetchone()[0],
                        "documents": conn.execute("SELECT COUNT(*) FROM documents WHERE user_id = ?", (row["id"],)).fetchone()[0],
                    })
                taken = {u["lawyer_id"] for u in conn.execute("SELECT lawyer_id FROM users WHERE role = 'advocate'")}
                free_lawyers = [{"id": l["id"], "name": l["name"], "city": l["city"]} for l in lawyers.values() if l["id"] not in taken]

                def count(sql):
                    return conn.execute(sql).fetchone()[0]

                totals = {
                    "clients": count("SELECT COUNT(*) FROM users WHERE role = 'client'"),
                    "advocates": count("SELECT COUNT(*) FROM users WHERE role = 'advocate'"),
                    "lawyers": len(lawyers),
                    "cases": count("SELECT COUNT(*) FROM cases"),
                    "documents": count("SELECT COUNT(*) FROM documents"),
                    "chats": count("SELECT COUNT(*) FROM conversations"),
                    "pendingRequests": count("SELECT COUNT(*) FROM consultation_requests WHERE status = 'Pending'"),
                }
                requests = [
                    _serialize_request(conn, r)
                    for r in conn.execute("SELECT * FROM consultation_requests ORDER BY created_at DESC").fetchall()
                ]
                return self._send_json(
                    HTTPStatus.OK,
                    {"totals": totals, "users": users, "freeLawyers": free_lawyers, "requests": requests, "myId": user["id"]},
                )

        return self._send_json(HTTPStatus.NOT_FOUND, {"error": "API route not found."})

    def do_POST(self):
        path = urllib.parse.urlparse(self.path).path
        if not path.startswith("/api/"):
            return self._send_json(HTTPStatus.METHOD_NOT_ALLOWED, {"error": "Method not allowed."})

        with db.get_conn() as conn:
            if path == "/api/auth/register":
                data = self._read_json_body()
                name = (data.get("name") or "").strip()
                email = (data.get("email") or "").strip().lower()
                password = data.get("password") or ""
                if not name or "@" not in email or len(password) < 4:
                    return self._send_json(
                        HTTPStatus.BAD_REQUEST,
                        {"error": "Provide name, valid email, and password (min 4 characters)."},
                    )
                existing = conn.execute("SELECT id FROM users WHERE email = ?", (email,)).fetchone()
                if existing:
                    return self._send_json(HTTPStatus.CONFLICT, {"error": "An account with this email already exists."})
                user_id = _new_id("user")
                conn.execute(
                    "INSERT INTO users (id, name, email, password_hash, created_at) VALUES (?, ?, ?, ?, ?)",
                    (user_id, name, email, db.hash_password(password), _now_iso()),
                )
                db.seed_user_data(conn, user_id)
                token = secrets.token_urlsafe(32)
                conn.execute(
                    "INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)",
                    (token, user_id, _now_iso()),
                )
                return self._send_json(
                    HTTPStatus.CREATED,
                    {"token": token, "user": {"id": user_id, "name": name, "email": email, "role": "client"}},
                )

            if path == "/api/auth/login":
                data = self._read_json_body()
                email = (data.get("email") or "").strip().lower()
                password = data.get("password") or ""
                role = data.get("role") or "client"  # which login page was used: client, advocate or admin
                user = conn.execute("SELECT * FROM users WHERE email = ?", (email,)).fetchone()
                if not user or not db.verify_password(password, user["password_hash"]):
                    return self._send_json(HTTPStatus.UNAUTHORIZED, {"error": "Invalid email or password."})
                if user["role"] != role:
                    # Right password, wrong login page: tell the user which page to use.
                    return self._send_json(
                        HTTPStatus.FORBIDDEN,
                        {"error": f"This is a {user['role']} account. Please use the {user['role']} login page."},
                    )
                token = secrets.token_urlsafe(32)
                conn.execute(
                    "INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)",
                    (token, user["id"], _now_iso()),
                )
                return self._send_json(
                    HTTPStatus.OK,
                    {"token": token, "user": {"id": user["id"], "name": user["name"], "email": user["email"], "role": user["role"]}},
                )

            if path == "/api/auth/logout":
                auth = self.headers.get("Authorization", "")
                if auth.startswith("Bearer "):
                    conn.execute("DELETE FROM sessions WHERE token = ?", (auth[7:].strip(),))
                return self._send_json(HTTPStatus.OK, {"ok": True})

            if path == "/api/documents":
                user = self._require_user(conn)
                if not user:
                    return
                fields, files = self._parse_multipart()
                if "file" not in files:
                    return self._send_json(HTTPStatus.BAD_REQUEST, {"error": "No PDF file uploaded."})
                filename, file_bytes = files["file"]
                if not filename.lower().endswith(".pdf"):
                    return self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Only PDF files are supported."})
                if len(file_bytes) > 10 * 1024 * 1024:
                    return self._send_json(HTTPStatus.BAD_REQUEST, {"error": "File exceeds 10 MB limit."})

                category = fields.get("category", "FIR")
                doc_id = _new_id("doc")
                safe_name = f"{doc_id}_{filename}"
                file_path = os.path.join(db.UPLOADS_DIR, safe_name)
                with open(file_path, "wb") as f:
                    f.write(file_bytes)

                extracted_text, details = pdf_extractor.extract_pdf(file_path, category=category, filename=filename)
                uploaded_at = _now_iso()
                conn.execute(
                    """
                    INSERT INTO documents (id, user_id, name, category, size_bytes, file_path, extracted_text, details_json, uploaded_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (doc_id, user["id"], filename, category, len(file_bytes), file_path, extracted_text, json.dumps(details), uploaded_at),
                )
                # Save the document's chunks in ChromaDB so Module 2 can search it.
                # If this fails, the upload still succeeds; the document is added at the first question instead.
                try:
                    knowledge_base.add_user_document(doc_id, user["id"], extracted_text)
                except Exception as error:
                    print(f"Could not add {filename} to ChromaDB yet: {error}")
                return self._send_json(
                    HTTPStatus.CREATED,
                    {
                        "document": {
                            "id": doc_id,
                            "name": filename,
                            "category": category,
                            "sizeBytes": len(file_bytes),
                            "uploadedAt": uploaded_at,
                            "details": details,
                            "text": extracted_text,
                        }
                    },
                )

            if path == "/api/explain":
                user = self._require_user(conn)
                if not user:
                    return
                data = self._read_json_body()
                doc_id = data.get("documentId") or ""  # "" = general legal question, no document
                conversation_id = data.get("conversationId") or ""  # "" = a new chat
                question = (data.get("question") or "").strip()
                history = data.get("history") or []
                if not question:
                    return self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Please type a question."})
                if conversation_id:
                    conversation = conn.execute(
                        "SELECT * FROM conversations WHERE id = ? AND user_id = ?", (conversation_id, user["id"])
                    ).fetchone()
                    if not conversation:
                        return self._send_json(HTTPStatus.NOT_FOUND, {"error": "Chat not found."})
                    doc_id = conversation["document_id"]  # a chat always stays about the same document
                doc = None
                if doc_id:
                    doc = conn.execute(
                        "SELECT * FROM documents WHERE id = ? AND user_id = ?", (doc_id, user["id"])
                    ).fetchone()
                    if not doc:
                        return self._send_json(HTTPStatus.NOT_FOUND, {"error": "Document not found."})
                try:
                    result = ai_explainer.explain(question, document=doc, history=history, lawyers=load_lawyers(conn))
                except ai_explainer.AIUnavailableError as error:
                    return self._send_json(HTTPStatus.SERVICE_UNAVAILABLE, {"error": str(error)})
                if result.get("lawyers"):
                    result["lawyers"]["results"] = [serialize_recommendation(r) for r in result["lawyers"]["results"]]
                # Save the question and the answer only when the AI answered (errors are not saved).
                # The first question of a new chat creates the chat; its title is that question.
                if not conversation_id:
                    conversation_id = _new_id("conv")
                    conn.execute(
                        """INSERT INTO conversations (id, user_id, document_id, title, created_at, updated_at)
                           VALUES (?, ?, ?, ?, ?, ?)""",
                        (conversation_id, user["id"], doc_id, db.make_chat_title(question), _now_iso(), _now_iso()),
                    )
                save_chat_message(conn, conversation_id, "user", question)
                save_chat_message(conn, conversation_id, "assistant", result["answer"], result["sources"], result.get("lawyers"))
                result["conversationId"] = conversation_id
                return self._send_json(HTTPStatus.OK, result)

            if path == "/api/cases":
                user = self._require_user(conn)
                if not user:
                    return
                data = self._read_json_body()
                title = (data.get("title") or "").strip()
                if not title:
                    return self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Case title is required."})
                case_id = _new_id("case")
                filed_on = _now_iso()
                conn.execute(
                    """
                    INSERT INTO cases (id, user_id, title, category, status, description, location, reference_number, court, filed_on)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        case_id,
                        user["id"],
                        title,
                        data.get("category") or "Criminal",
                        data.get("status") or "In progress",
                        data.get("description") or "",
                        data.get("location") or "Bengaluru",
                        data.get("referenceNumber") or "Pending",
                        data.get("court") or "District Court",
                        filed_on,
                    ),
                )
                row = conn.execute("SELECT * FROM cases WHERE id = ?", (case_id,)).fetchone()
                return self._send_json(HTTPStatus.CREATED, {"case": _serialize_case(row)})

            if path.startswith("/api/cases/") and path.endswith("/updates"):
                user = self._require_user(conn)
                if not user:
                    return
                case_id = path[len("/api/cases/") : -len("/updates")].strip("/")
                case_row = conn.execute(
                    "SELECT * FROM cases WHERE id = ? AND user_id = ?", (case_id, user["id"])
                ).fetchone()
                if not case_row:
                    return self._send_json(HTTPStatus.NOT_FOUND, {"error": "Case not found."})

                data = self._read_json_body()
                note = (data.get("note") or "").strip()
                new_status = (data.get("status") or case_row["status"]).strip()
                hearing_date = (data.get("hearingDate") or "").strip()
                hearing_place = (data.get("hearingPlace") or "").strip()

                if len(note) < 5:
                    return self._send_json(
                        HTTPStatus.BAD_REQUEST, {"error": "Please describe the update (at least 5 characters)."}
                    )

                upd_id = _new_id("upd")
                upd_date = _now_iso()
                conn.execute(
                    "INSERT INTO updates (id, case_id, date, note) VALUES (?, ?, ?, ?)",
                    (upd_id, case_id, upd_date, note),
                )
                conn.execute("UPDATE cases SET status = ? WHERE id = ?", (new_status, case_id))

                created_hearing = None
                if hearing_date:
                    hear_id = _new_id("hear")
                    hear_iso = f"{hearing_date}T10:00:00.000Z"
                    place = hearing_place or "Not specified"
                    conn.execute(
                        "INSERT INTO hearings (id, case_id, date, place, purpose) VALUES (?, ?, ?, ?, ?)",
                        (hear_id, case_id, hear_iso, place, "Next hearing"),
                    )
                    created_hearing = {
                        "id": hear_id,
                        "caseId": case_id,
                        "date": hear_iso,
                        "place": place,
                        "purpose": "Next hearing",
                    }

                return self._send_json(
                    HTTPStatus.CREATED,
                    {
                        "update": {"id": upd_id, "caseId": case_id, "date": upd_date, "note": note},
                        "status": new_status,
                        "hearing": created_hearing,
                    },
                )

            if path == "/api/consultations":
                # A client asks a lawyer for a consultation (button on the Lawyer Recommendation page).
                user = self._require_user(conn)
                if not user:
                    return
                data = self._read_json_body()
                lawyer_id = data.get("lawyerId") or ""
                category = data.get("caseCategory") or ""
                message = (data.get("message") or "").strip()
                if not conn.execute("SELECT id FROM lawyers WHERE id = ?", (lawyer_id,)).fetchone():
                    return self._send_json(HTTPStatus.NOT_FOUND, {"error": "Lawyer not found."})
                if category not in lawyer_data.CASE_CATEGORIES:
                    return self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Unknown case category."})
                if len(message) < 10:
                    return self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Please describe your case (at least 10 characters)."})
                pending = conn.execute(
                    "SELECT id FROM consultation_requests WHERE client_id = ? AND lawyer_id = ? AND status = 'Pending'",
                    (user["id"], lawyer_id),
                ).fetchone()
                if pending:
                    return self._send_json(HTTPStatus.CONFLICT, {"error": "You already have a pending request with this lawyer."})
                request_id = _new_id("req")
                conn.execute(
                    """INSERT INTO consultation_requests
                       (id, client_id, lawyer_id, case_category, message, status, reply, created_at, updated_at)
                       VALUES (?, ?, ?, ?, ?, 'Pending', '', ?, ?)""",
                    (request_id, user["id"], lawyer_id, category, message, _now_iso(), _now_iso()),
                )
                row = conn.execute("SELECT * FROM consultation_requests WHERE id = ?", (request_id,)).fetchone()
                return self._send_json(HTTPStatus.CREATED, {"request": _serialize_request(conn, row)})

            if path.startswith("/api/advocate/requests/"):
                # The advocate accepts or declines one request sent to them, with a short reply.
                user = self._require_user(conn, role="advocate")
                if not user:
                    return
                request_id = path.split("/api/advocate/requests/", 1)[1]
                row = conn.execute(
                    "SELECT * FROM consultation_requests WHERE id = ? AND lawyer_id = ?", (request_id, user["lawyer_id"])
                ).fetchone()
                if not row:
                    return self._send_json(HTTPStatus.NOT_FOUND, {"error": "Request not found."})
                data = self._read_json_body()
                status = data.get("status")
                if status not in ("Accepted", "Declined"):
                    return self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Status must be Accepted or Declined."})
                reply = (data.get("reply") or "").strip()
                conn.execute(
                    "UPDATE consultation_requests SET status = ?, reply = ?, updated_at = ? WHERE id = ?",
                    (status, reply, _now_iso(), request_id),
                )
                row = conn.execute("SELECT * FROM consultation_requests WHERE id = ?", (request_id,)).fetchone()
                return self._send_json(HTTPStatus.OK, {"request": _serialize_request(conn, row)})

            if path == "/api/admin/advocates":
                # The admin creates a login for one of the lawyers in the lawyers table.
                user = self._require_user(conn, role="admin")
                if not user:
                    return
                data = self._read_json_body()
                lawyer_id = data.get("lawyerId") or ""
                email = (data.get("email") or "").strip().lower()
                password = data.get("password") or ""
                lawyer = conn.execute("SELECT * FROM lawyers WHERE id = ?", (lawyer_id,)).fetchone()
                if not lawyer:
                    return self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Please choose a lawyer."})
                if "@" not in email or len(password) < 4:
                    return self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Enter a valid email and a password of at least 4 characters."})
                if conn.execute("SELECT id FROM users WHERE email = ?", (email,)).fetchone():
                    return self._send_json(HTTPStatus.CONFLICT, {"error": "An account with this email already exists."})
                if conn.execute("SELECT id FROM users WHERE lawyer_id = ?", (lawyer_id,)).fetchone():
                    return self._send_json(HTTPStatus.CONFLICT, {"error": "This lawyer already has an account."})
                new_id = _new_id("user")
                conn.execute(
                    """INSERT INTO users (id, name, email, password_hash, created_at, role, lawyer_id)
                       VALUES (?, ?, ?, ?, ?, 'advocate', ?)""",
                    (new_id, lawyer["name"], email, db.hash_password(password), _now_iso(), lawyer_id),
                )
                return self._send_json(HTTPStatus.CREATED, {"user": {"id": new_id, "name": lawyer["name"], "email": email}})

            if path == "/api/reset":
                user = self._require_user(conn)
                if not user:
                    return
                db.reset_user_data(conn, user["id"])
                knowledge_base.remove_all_user_documents(user["id"])
                return self._send_json(HTTPStatus.OK, {"ok": True})

        return self._send_json(HTTPStatus.NOT_FOUND, {"error": "API route not found."})

    def do_DELETE(self):
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path
        if path.startswith("/api/admin/users/"):
            # The admin deletes a client or advocate account. ON DELETE CASCADE also deletes the user's
            # sessions, documents, cases, hearings, updates, chats and consultation requests.
            target_id = path.split("/api/admin/users/", 1)[1]
            with db.get_conn() as conn:
                user = self._require_user(conn, role="admin")
                if not user:
                    return
                target = conn.execute("SELECT * FROM users WHERE id = ?", (target_id,)).fetchone()
                if not target:
                    return self._send_json(HTTPStatus.NOT_FOUND, {"error": "User not found."})
                if target["role"] == "admin":
                    return self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Admin accounts cannot be deleted here."})
                for (file_path,) in conn.execute("SELECT file_path FROM documents WHERE user_id = ?", (target_id,)).fetchall():
                    if file_path and os.path.exists(file_path):
                        os.remove(file_path)
                knowledge_base.remove_all_user_documents(target_id)
                conn.execute("DELETE FROM users WHERE id = ?", (target_id,))
                return self._send_json(HTTPStatus.OK, {"ok": True})
        if path.startswith("/api/conversations/"):
            # Delete one chat from the history (its messages are deleted with it: ON DELETE CASCADE).
            conversation_id = path.split("/api/conversations/", 1)[1]
            with db.get_conn() as conn:
                user = self._require_user(conn)
                if not user:
                    return
                conn.execute("DELETE FROM conversations WHERE id = ? AND user_id = ?", (conversation_id, user["id"]))
                return self._send_json(HTTPStatus.OK, {"ok": True})
        if not path.startswith("/api/documents/"):
            return self._send_json(HTTPStatus.NOT_FOUND, {"error": "API route not found."})
        with db.get_conn() as conn:
            user = self._require_user(conn)
            if not user:
                return
            doc_id = path.split("/api/documents/", 1)[1]
            row = conn.execute(
                "SELECT file_path FROM documents WHERE id = ? AND user_id = ?", (doc_id, user["id"])
            ).fetchone()
            if not row:
                return self._send_json(HTTPStatus.NOT_FOUND, {"error": "Document not found."})
            if row["file_path"] and os.path.exists(row["file_path"]):
                os.remove(row["file_path"])
            conn.execute("DELETE FROM documents WHERE id = ?", (doc_id,))
            conn.execute("DELETE FROM conversations WHERE user_id = ? AND document_id = ?", (user["id"], doc_id))
            knowledge_base.remove_user_document(doc_id)
            return self._send_json(HTTPStatus.OK, {"ok": True})


def run_server(host="127.0.0.1", port=8000):
    db.init_db()
    if not knowledge_base.knowledge_base_is_ready():
        print("WARNING: the legal knowledge base is empty. Build it once with:  backend/.venv/bin/python backend/knowledge_base.py")
    server =ThreadingHTTPServer((host, port), AppHandler)
    print(f"Intelligent Legal Assistance running at http://{host}:{port}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down server.")
        server.server_close()


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "8000"))
    run_server(port=port)
