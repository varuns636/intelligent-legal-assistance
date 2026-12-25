"""SQLite database initialization, auth helpers, and demo data seeding."""

import hashlib
import hmac
import json
import os
import secrets
import sqlite3
from datetime import datetime, timedelta, timezone

import lawyer_data

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DB_PATH = os.path.join(BASE_DIR, "ila.db")
UPLOADS_DIR = os.path.join(BASE_DIR, "uploads")


def _days_from_now(days, hour=10):
    dt = datetime.now(timezone.utc) + timedelta(days=days)
    dt = dt.replace(hour=hour, minute=0, second=0, microsecond=0)
    return dt.isoformat().replace("+00:00", "Z")


def get_conn():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def hash_password(password, salt=None):
    if salt is None:
        salt = secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 100_000).hex()
    return f"{salt}:{digest}"


def verify_password(password, stored_hash):
    salt, expected = stored_hash.split(":", 1)
    candidate = hash_password(password, salt).split(":", 1)[1]
    return hmac.compare_digest(candidate, expected)


def init_db():
    os.makedirs(UPLOADS_DIR, exist_ok=True)
    with get_conn() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                email TEXT NOT NULL UNIQUE,
                password_hash TEXT NOT NULL,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS sessions (
                token TEXT PRIMARY KEY,
                user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS lawyers (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                specializations_json TEXT NOT NULL,
                city TEXT NOT NULL,
                area TEXT NOT NULL,
                state TEXT NOT NULL,
                experience_years INTEGER NOT NULL,
                success_score REAL NOT NULL
            );

            CREATE TABLE IF NOT EXISTS documents (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                name TEXT NOT NULL,
                category TEXT NOT NULL,
                size_bytes INTEGER NOT NULL,
                file_path TEXT,
                extracted_text TEXT NOT NULL,
                details_json TEXT NOT NULL,
                uploaded_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS cases (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                title TEXT NOT NULL,
                category TEXT NOT NULL,
                status TEXT NOT NULL,
                description TEXT NOT NULL,
                location TEXT NOT NULL,
                reference_number TEXT NOT NULL,
                court TEXT NOT NULL,
                filed_on TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS hearings (
                id TEXT PRIMARY KEY,
                case_id TEXT NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
                date TEXT NOT NULL,
                place TEXT NOT NULL,
                purpose TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS updates (
                id TEXT PRIMARY KEY,
                case_id TEXT NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
                date TEXT NOT NULL,
                note TEXT NOT NULL
            );

            -- Module 2 chat history, like ChatGPT: a user has many conversations (chats),
            -- and each conversation has many messages. document_id is "" for "General legal question".
            CREATE TABLE IF NOT EXISTS conversations (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                document_id TEXT NOT NULL,
                title TEXT NOT NULL,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );
            """
        )

        create_chat_messages_table(conn)
        add_roles(conn)

        # Copy the sample lawyers from lawyer_data.py into the table on every start, so the table
        # always matches that file. The ids (law-01…) never change, so advocate accounts and
        # consultation requests that store a lawyer id still find their lawyer.
        conn.execute("DELETE FROM lawyers")
        for row in lawyer_data.LAWYERS:
            conn.execute(
                """
                INSERT INTO lawyers (id, name, specializations_json, city, area, state, experience_years, success_score)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (row[0], row[1], json.dumps(row[2]), row[3], row[4], lawyer_data.STATE, row[5], row[6]),
            )

        # Seed default demo user if not present
        demo = conn.execute("SELECT id FROM users WHERE email = ?", ("demo@legal.in",)).fetchone()
        if demo is None:
            user_id = "user-demo"
            conn.execute(
                "INSERT INTO users (id, name, email, password_hash, created_at) VALUES (?, ?, ?, ?, ?)",
                (user_id, "Ananya Rao", "demo@legal.in", hash_password("demo1234"), _days_from_now(0)),
            )
            seed_user_data(conn, user_id)

        seed_staff_accounts(conn)


# The three kinds of account. A "client" is an ordinary user (the four modules).
ROLES = ("client", "advocate", "admin")


def add_roles(conn):
    """Adds the role column to users (and lawyer_id for advocates), and the consultation requests table.
    ALTER TABLE is used so an existing ila.db keeps all its users: old users become "client"."""
    columns = [row[1] for row in conn.execute("PRAGMA table_info(users)")]
    if "role" not in columns:
        conn.execute("ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'client'")
    if "lawyer_id" not in columns:
        # For an advocate: which lawyer in the lawyers table this account belongs to. "" for others.
        conn.execute("ALTER TABLE users ADD COLUMN lawyer_id TEXT NOT NULL DEFAULT ''")
    # A client asks a lawyer for a consultation (Lawyer Recommendation page).
    # The advocate sees it on the Advocate page and accepts or declines it.
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS consultation_requests (
            id TEXT PRIMARY KEY,
            client_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            lawyer_id TEXT NOT NULL,
            case_category TEXT NOT NULL,
            message TEXT NOT NULL,
            status TEXT NOT NULL,          -- Pending, Accepted or Declined
            reply TEXT NOT NULL,           -- the advocate's short reply
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        )
        """
    )


def seed_staff_accounts(conn):
    """Demo admin and advocate accounts, created once (passwords are hashed like every other user)."""
    staff = [
        ("user-admin", "Site Admin", "admin@legal.in", "admin1234", "admin", ""),
        ("user-adv-01", "Adv. Arjun Shetty", "advocate@legal.in", "advocate1234", "advocate", "law-01"),
    ]
    for user_id, name, email, password, role, lawyer_id in staff:
        if conn.execute("SELECT id FROM users WHERE email = ?", (email,)).fetchone() is None:
            conn.execute(
                """INSERT INTO users (id, name, email, password_hash, created_at, role, lawyer_id)
                   VALUES (?, ?, ?, ?, ?, ?, ?)""",
                (user_id, name, email, hash_password(password), _days_from_now(0), role, lawyer_id),
            )
    # One sample request, so the advocate page is not empty the first time.
    if conn.execute("SELECT id FROM consultation_requests").fetchone() is None:
        conn.execute(
            """INSERT INTO consultation_requests
               (id, client_id, lawyer_id, case_category, message, status, reply, created_at, updated_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            ("req-sample", "user-demo", "law-01", "Criminal",
             "My phone was snatched at a bus stop in Jayanagar. FIR 0412/2026 is filed. Can you guide me on the next steps?",
             "Pending", "", _days_from_now(-1, 9), _days_from_now(-1, 9)),
        )


def seed_user_data(conn, user_id):
    """Populate realistic sample documents, cases, hearings, and updates for a user."""
    suffix = user_id[-6:]

    fir_text = (
        "FIRST INFORMATION REPORT (Under Section 173 BNSS)\n"
        "District: Bengaluru City    P.S.: Jayanagar    FIR No.: 0412/2026\n"
        "Acts & Sections: BNS 303(2), BNS 115(2)\n"
        "Occurrence of offence: Monday, approx. 8:40 PM\n"
        "Place of occurrence: BMTC bus stop, 9th Main Road, Jayanagar 4th Block\n"
        "Complainant: Ananya Rao, age 29\n"
        "Accused: Two unknown persons on a black two-wheeler, wearing helmets\n"
        "Property stolen: Mobile phone (approx. value ₹27,000), IMEI recorded\n"
        "Witness: Mr. Suresh K., tea-stall owner near the bus stop\n"
        "Details: The pillion rider snatched the phone from my hand. When I resisted, I was pushed and hurt my left elbow. A CCTV camera is installed at the pharmacy opposite.\n"
        "Action taken: Case registered; investigation taken up by SI Prakash N."
    )
    fir_details = [
        {"label": "FIR number", "value": "0412/2026, Jayanagar Police Station", "page": 1},
        {"label": "Date and time of incident", "value": "Monday, approx. 8:40 PM", "page": 1},
        {"label": "Place of incident", "value": "BMTC bus stop, 9th Main Road, Jayanagar 4th Block", "page": 1},
        {"label": "Legal sections", "value": "BNS 303(2) – theft; BNS 115(2) – voluntarily causing hurt", "page": 1},
        {"label": "Complainant", "value": "Ananya Rao, 29", "page": 2},
        {"label": "Accused", "value": "Two unknown persons on a black two-wheeler", "page": 2},
        {"label": "Property", "value": "Mobile phone worth about ₹27,000 (IMEI recorded)", "page": 2},
        {"label": "Witness and evidence", "value": "Tea-stall owner Mr. Suresh K.; CCTV at the pharmacy opposite", "page": 3},
        {"label": "Investigating officer", "value": "SI Prakash N.", "page": 3},
    ]

    invoice_text = (
        "TAX INVOICE\n"
        "Seller: City Mobiles, 4th Block, Jayanagar, Bengaluru\n"
        "Buyer: Ananya Rao\n"
        "Item: Smartphone, 128 GB\n"
        "Amount paid: ₹27,000 (including GST)\n"
        "Date of purchase: 14 March 2026"
    )
    invoice_details = [
        {"label": "Type of document", "value": "Purchase invoice", "page": 1},
        {"label": "Item", "value": "Smartphone, 128 GB", "page": 1},
        {"label": "Amount", "value": "₹27,000", "page": 1},
        {"label": "Date", "value": "14 March 2026", "page": 1},
        {"label": "Why it matters", "value": "Proves ownership and value of the stolen phone", "page": 1},
    ]

    docs = [
        (f"doc-1-{suffix}", user_id, "FIR_0412_2026_Jayanagar.pdf", "FIR", 482113, None, fir_text, json.dumps(fir_details), _days_from_now(-36, 9)),
        (f"doc-2-{suffix}", user_id, "Phone_purchase_bill.pdf", "Supporting document", 156320, None, invoice_text, json.dumps(invoice_details), _days_from_now(-35, 18)),
    ]
    conn.executemany(
        """
        INSERT INTO documents (id, user_id, name, category, size_bytes, file_path, extracted_text, details_json, uploaded_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        docs,
    )

    c1, c2, c3, c4 = f"case-1-{suffix}", f"case-2-{suffix}", f"case-3-{suffix}", f"case-4-{suffix}"
    cases = [
        (c1, user_id, "Mobile phone theft at bus stop", "Criminal", "In progress",
         "My mobile phone was snatched by two people on a bike at the bus stop. I filed an FIR the next morning.",
         "Jayanagar, Bengaluru", "FIR No. 0412/2026", "Jayanagar Police Station", _days_from_now(-37)),
        (c2, user_id, "Online payment fraud (UPI)", "Cyber crime", "Awaiting documents",
         "A caller pretending to be from my bank made me approve a UPI request, and ₹48,500 was debited.",
         "Koramangala, Bengaluru", "Cyber complaint 31207260045", "Cyber Crime Police Station, Bengaluru", _days_from_now(-20)),
        (c3, user_id, "Boundary wall dispute with neighbour", "Property", "Hearing scheduled",
         "My neighbour built a wall about two feet into my plot. I filed a civil suit for removal of the encroachment.",
         "Whitefield, Bengaluru", "O.S. No. 2218/2026", "City Civil Court, Bengaluru", _days_from_now(-150)),
        (c4, user_id, "Defective refrigerator — refund not given", "Consumer", "Closed",
         "The refrigerator stopped cooling within two months and the seller refused a replacement. Settled with a full refund.",
         "Indiranagar, Bengaluru", "CC/118/2026", "District Consumer Commission, Bengaluru", _days_from_now(-230)),
    ]
    conn.executemany(
        """
        INSERT INTO cases (id, user_id, title, category, status, description, location, reference_number, court, filed_on)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        cases,
    )

    hearings = [
        (f"hear-1-{suffix}", c3, _days_from_now(2, 10), "City Civil Court, Hall 14", "Appointment of court commissioner"),
        (f"hear-2-{suffix}", c1, _days_from_now(5, 11), "Jayanagar Police Station", "Identify the recovered phone"),
        (f"hear-3-{suffix}", c2, _days_from_now(9, 15), "Cyber Crime Police Station", "Submit bank statement and call log"),
        (f"hear-4-{suffix}", c3, _days_from_now(31, 10), "City Civil Court, Hall 14", "Next hearing (tentative)"),
    ]
    conn.executemany(
        "INSERT INTO hearings (id, case_id, date, place, purpose) VALUES (?, ?, ?, ?, ?)",
        hearings,
    )

    updates = [
        (f"upd-1-{suffix}", c1, _days_from_now(-37, 11), "FIR registered at Jayanagar Police Station. Received a copy of the FIR."),
        (f"upd-2-{suffix}", c1, _days_from_now(-2, 16), "Investigating officer called. Asked me to come and identify a recovered phone."),
        (f"upd-3-{suffix}", c2, _days_from_now(-20, 9), "Filed a complaint on the national cyber crime portal. Got an acknowledgement number."),
        (f"upd-4-{suffix}", c2, _days_from_now(-1, 12), "Bank asked for a copy of the FIR within 30 days."),
        (f"upd-5-{suffix}", c3, _days_from_now(-150, 10), "Civil suit filed through advocate."),
        (f"upd-6-{suffix}", c3, _days_from_now(-95, 11), "First hearing. Court issued summons to the neighbour."),
        (f"upd-7-{suffix}", c3, _days_from_now(-4, 15), "Neighbour filed written statement. Advocate is preparing a reply."),
        (f"upd-8-{suffix}", c4, _days_from_now(-230, 14), "Consumer complaint filed."),
        (f"upd-9-{suffix}", c4, _days_from_now(-30, 11), "Settlement reached. Full refund of ₹32,990 received. Case closed."),
    ]
    conn.executemany(
        "INSERT INTO updates (id, case_id, date, note) VALUES (?, ?, ?, ?)",
        updates,
    )


def create_chat_messages_table(conn):
    """The messages of each conversation. The number id grows by one for each message, so
    ORDER BY id gives the order of the conversation.
    An older version of this table had no conversations (one chat per document); those chats are
    moved into one conversation each, so nothing is lost."""
    columns = [row[1] for row in conn.execute("PRAGMA table_info(chat_messages)")]
    old_version = len(columns) > 0 and "conversation_id" not in columns
    if old_version:
        conn.execute("ALTER TABLE chat_messages RENAME TO chat_messages_old")
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS chat_messages (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
            role TEXT NOT NULL,
            text TEXT NOT NULL,
            sources_json TEXT NOT NULL,
            lawyers_json TEXT NOT NULL,
            created_at TEXT NOT NULL
        )
        """
    )
    if not old_version:
        return
    groups = conn.execute(
        "SELECT user_id, document_id, MIN(created_at), MAX(created_at) FROM chat_messages_old GROUP BY user_id, document_id"
    ).fetchall()
    for number, (user_id, document_id, first, last) in enumerate(groups):
        rows = conn.execute(
            "SELECT * FROM chat_messages_old WHERE user_id = ? AND document_id = ? ORDER BY id", (user_id, document_id)
        ).fetchall()
        first_question = next((r["text"] for r in rows if r["role"] == "user"), "Chat")
        conversation_id = f"conv-old-{number}-{secrets.token_hex(3)}"
        conn.execute(
            "INSERT INTO conversations (id, user_id, document_id, title, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
            (conversation_id, user_id, document_id, make_chat_title(first_question), first, last),
        )
        for r in rows:
            conn.execute(
                """INSERT INTO chat_messages (conversation_id, role, text, sources_json, lawyers_json, created_at)
                   VALUES (?, ?, ?, ?, ?, ?)""",
                (conversation_id, r["role"], r["text"], r["sources_json"], r["lawyers_json"], r["created_at"]),
            )
    conn.execute("DROP TABLE chat_messages_old")


def make_chat_title(question):
    """The title of a chat in the history list: its first question, cut to 60 characters."""
    question = " ".join(question.split())
    return question if len(question) <= 60 else question[:57].rstrip() + "…"


def reset_user_data(conn, user_id):
    conn.execute("DELETE FROM conversations WHERE user_id = ?", (user_id,))
    conn.execute("DELETE FROM documents WHERE user_id = ?", (user_id,))
    conn.execute("DELETE FROM cases WHERE user_id = ?", (user_id,))
    seed_user_data(conn, user_id)
