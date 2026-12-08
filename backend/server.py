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
import pdf_extractor
import scoring

CITIES_STATE_MAP = {
    "Bengaluru": "Karnataka",
    "Mysuru": "Karnataka",
    "Pune": "Maharashtra",
    "Chennai": "Tamil Nadu",
}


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


class AppHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=FRONTEND_DIR, **kwargs)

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
            SELECT u.id, u.name, u.email
            FROM sessions s
            JOIN users u ON u.id = s.user_id
            WHERE s.token = ?
            """,
            (token,),
        ).fetchone()

    def _require_user(self, conn):
        user = self._get_auth_user(conn)
        if user is None:
            self._send_json(HTTPStatus.UNAUTHORIZED, {"error": "Authentication required."})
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
                user = self._require_user(conn)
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

            if path == "/api/lawyers/recommend":
                user = self._require_user(conn)
                if not user:
                    return
                category = query.get("category", ["Criminal"])[0]
                city = query.get("city", ["Bengaluru"])[0]
                area = query.get("area", [""])[0]
                state = CITIES_STATE_MAP.get(city, "Karnataka")

                rows = conn.execute("SELECT * FROM lawyers").fetchall()
                results = []
                for row in rows:
                    lawyer_dict = {
                        "id": row["id"],
                        "name": row["name"],
                        "specializations": json.loads(row["specializations_json"]),
                        "city": row["city"],
                        "area": row["area"],
                        "state": row["state"],
                        "experience_years": row["experience_years"],
                        "success_score": row["success_score"],
                    }
                    sc = scoring.calculate_lawyer_score(lawyer_dict, category, city, state, area)
                    results.append(
                        {
                            "lawyer": {
                                "id": lawyer_dict["id"],
                                "name": lawyer_dict["name"],
                                "specializations": lawyer_dict["specializations"],
                                "city": lawyer_dict["city"],
                                "area": lawyer_dict["area"],
                                "state": lawyer_dict["state"],
                                "experienceYears": lawyer_dict["experience_years"],
                                "successScore": lawyer_dict["success_score"],
                            },
                            "score": {
                                "specialization": sc["specialization"],
                                "location": sc["location"],
                                "experience": sc["experience"],
                                "success": sc["success"],
                                "finalScore": sc["final_score"],
                            },
                        }
                    )
                results.sort(key=lambda item: item["score"]["finalScore"], reverse=True)
                return self._send_json(
                    HTTPStatus.OK,
                    {"category": category, "city": city, "area": area, "state": state, "results": results},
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
                    {"token": token, "user": {"id": user_id, "name": name, "email": email}},
                )

            if path == "/api/auth/login":
                data = self._read_json_body()
                email = (data.get("email") or "").strip().lower()
                password = data.get("password") or ""
                user = conn.execute("SELECT * FROM users WHERE email = ?", (email,)).fetchone()
                if not user or not db.verify_password(password, user["password_hash"]):
                    return self._send_json(HTTPStatus.UNAUTHORIZED, {"error": "Invalid email or password."})
                token = secrets.token_urlsafe(32)
                conn.execute(
                    "INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)",
                    (token, user["id"], _now_iso()),
                )
                return self._send_json(
                    HTTPStatus.OK,
                    {"token": token, "user": {"id": user["id"], "name": user["name"], "email": user["email"]}},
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
                question = (data.get("question") or "").strip()
                history = data.get("history") or []
                if not question:
                    return self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Please type a question."})
                doc = None
                if doc_id:
                    doc = conn.execute(
                        "SELECT * FROM documents WHERE id = ? AND user_id = ?", (doc_id, user["id"])
                    ).fetchone()
                    if not doc:
                        return self._send_json(HTTPStatus.NOT_FOUND, {"error": "Document not found."})
                try:
                    result = ai_explainer.explain(question, document=doc, history=history)
                except ai_explainer.AIUnavailableError as error:
                    return self._send_json(HTTPStatus.SERVICE_UNAVAILABLE, {"error": str(error)})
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

            if path == "/api/reset":
                user = self._require_user(conn)
                if not user:
                    return
                db.reset_user_data(conn, user["id"])
                knowledge_base.remove_all_user_documents(user["id"])
                return self._send_json(HTTPStatus.OK, {"ok": True})

        return self._send_json(HTTPStatus.NOT_FOUND, {"error": "API route not found."})

    def do_DELETE(self):
        path = urllib.parse.urlparse(self.path).path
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
