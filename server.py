"""
Ek Umeed — Real-Time Local Backend & Static Server
Uses Python standard library (http.server + sqlite3) with zero external packages.
Serves static site files, real-time SQLite APIs, live UPI QR SVGs, and CSV data export.
"""

import csv
import hmac
import io
import json
import os
import re
import sqlite3
import time
from datetime import datetime
from http import HTTPStatus
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, quote, urlparse

from qr_svg import qr_to_svg

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(BASE_DIR, "data")
DB_PATH = os.path.join(DATA_DIR, "ek_umeed.db")

SEED_CAUSES = [
    (
        "study-corners",
        "Education",
        "Neighborhood Study & Book Corners",
        "Gathering gently used schoolbooks, notebooks, and stationery to equip shared reading corners for primary-school learners.",
        "Each Study Kit includes 3 grade-appropriate books, 4 notebooks, pencils, and a durable cloth carry bag assembled by volunteers.",
        "Drop off clean textbooks from earlier grades, sort stationery kits on weekends, or spend 30 minutes reading with younger learners.",
        "Study Kits",
        200,
        "Poonch, J&K & Global Chapters",
        "Every Saturday, 10 AM - 1 PM",
    ),
    (
        "digital-workshops",
        "Education",
        "Youth Digital & Study Skill Circles",
        "Pairing college volunteers with first-generation school students for practical computer basics, safe internet habits, and exam prep.",
        "Weekly 90-minute small-group sessions hosted at community libraries covering typing, online safety, and foundational math & science.",
        "Contribute 2 hours on a weekend to mentor a small table of 4-5 students or share printed practice worksheets.",
        "Sessions",
        120,
        "Public Libraries & Youth Hubs",
        "Sundays, 11 AM - 12:30 PM",
    ),
    (
        "hygiene-kits",
        "Health Support",
        "Community Hygiene & Wellness Kits",
        "Assembling essential hygiene packs—soap, clean towels, oral-care kits, and simple first-aid guides—for families and shelter centers.",
        "Every Wellness Pack contains biodegradable soap, two toothbrushes, a cotton towel, bandages, and an illustrated preventive care card.",
        "Pledge sealed hygiene supplies, help assemble packs with local student chapters, or distribute illustrated handwashing posters.",
        "Wellness Packs",
        300,
        "Ward Community Clinics",
        "Bi-weekly Drive",
    ),
    (
        "elder-checkin",
        "Health Support",
        "Senior Neighbor Wellness Check-Ins",
        "Organizing friendly neighborhood check-ins and pharmacy/grocery errand support for elderly residents living alone.",
        "Local volunteers pair with senior households within walking distance for twice-weekly check-in calls and heatwave hydration reminders.",
        "Volunteer 1 hour a week to check in on senior neighbors in your neighborhood or help pick up routine essentials.",
        "Check-Ins",
        150,
        "Residential Neighborhoods",
        "Ongoing Weekly Roster",
    ),
    (
        "meal-sharing",
        "Food Assistance",
        "Weekend Community Meal Sharing",
        "Coordinating safe, warm weekend meal boxes and surplus event-food recovery for elderly residents and daily-wage workers.",
        "Volunteers pack freshly cooked or safely recovered untouched meals into sealed compostable boxes and distribute them along transit hubs.",
        "Pledge meal boxes through local kitchen drives, help pack food safely, or commit to zero-waste packaging at family gatherings.",
        "Meal Boxes",
        500,
        "Transit & Community Kitchens",
        "Saturdays & Sundays, 6 PM",
    ),
    (
        "green-lanes",
        "Environmental Care",
        "Green Lane Sapling & Clean-Up Drives",
        "Hosting morning neighborhood clean-ups, dry-waste sorting, and native sapling planting with scheduled summer watering check-ins.",
        "Each sapling is paired with a local resident or student Tree Buddy who ensures regular watering for the first 12 months.",
        "Join a Saturday morning park clean-up or adopt one young sapling outside your street and water it twice a week.",
        "Native Saplings",
        250,
        "Parks & School Courtyards",
        "Every Sunday, 7 AM - 9 AM",
    ),
]

SEED_STORIES = [
    "edu-books",
    "health-hands",
    "food-waste",
    "env-sapling",
    "edu-buddy",
    "health-elder",
    "food-water",
    "env-recycle",
]


def now_str():
    return datetime.now().strftime("%Y-%m-%d %H:%M")


def get_conn():
    os.makedirs(DATA_DIR, exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db(reset=False):
    conn = get_conn()
    try:
        cur = conn.cursor()
        if reset:
            cur.executescript(
                """
                DROP TABLE IF EXISTS pledges;
                DROP TABLE IF EXISTS volunteers;
                DROP TABLE IF EXISTS upi_contributions;
                DROP TABLE IF EXISTS logs;
                DROP TABLE IF EXISTS causes;
                DROP TABLE IF EXISTS story_stats;
                """
            )

        cur.executescript(
            """
            CREATE TABLE IF NOT EXISTS causes (
                id TEXT PRIMARY KEY,
                category TEXT NOT NULL,
                title TEXT NOT NULL,
                summary TEXT NOT NULL,
                details TEXT NOT NULL,
                action_tip TEXT NOT NULL,
                unit TEXT NOT NULL,
                current INTEGER NOT NULL DEFAULT 0,
                goal INTEGER NOT NULL,
                supporters INTEGER NOT NULL DEFAULT 0,
                location TEXT NOT NULL,
                cadence TEXT NOT NULL,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS pledges (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                cause_id TEXT NOT NULL,
                quantity INTEGER NOT NULL,
                pledge_type TEXT NOT NULL,
                contributor_name TEXT NOT NULL,
                city TEXT NOT NULL,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS volunteers (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                email TEXT NOT NULL,
                city TEXT NOT NULL,
                help_method TEXT NOT NULL,
                note TEXT DEFAULT '',
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                created_at TEXT NOT NULL,
                category TEXT NOT NULL,
                activity TEXT NOT NULL,
                detail TEXT NOT NULL,
                city TEXT NOT NULL,
                contributor TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS story_stats (
                story_id TEXT PRIMARY KEY,
                action_count INTEGER NOT NULL DEFAULT 0
            );

            CREATE TABLE IF NOT EXISTS settings (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS upi_contributions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                receipt_no TEXT NOT NULL DEFAULT '',
                name TEXT NOT NULL,
                city TEXT NOT NULL,
                phone TEXT DEFAULT '',
                amount INTEGER NOT NULL,
                cause_label TEXT NOT NULL,
                ref_note TEXT DEFAULT '',
                status TEXT NOT NULL DEFAULT 'pending',
                created_at TEXT NOT NULL
            );
            """
        )

        # Safe column migration for existing databases
        cols = {r[1] for r in cur.execute("PRAGMA table_info(upi_contributions)").fetchall()}
        if "receipt_no" not in cols:
            cur.execute("ALTER TABLE upi_contributions ADD COLUMN receipt_no TEXT NOT NULL DEFAULT ''")
        if "phone" not in cols:
            cur.execute("ALTER TABLE upi_contributions ADD COLUMN phone TEXT DEFAULT ''")
        if "status" not in cols:
            cur.execute("ALTER TABLE upi_contributions ADD COLUMN status TEXT NOT NULL DEFAULT 'pending'")

        existing_causes = cur.execute("SELECT COUNT(*) FROM causes").fetchone()[0]
        if existing_causes == 0:
            ts = now_str()
            for c in SEED_CAUSES:
                cur.execute(
                    """
                    INSERT INTO causes (
                        id, category, title, summary, details, action_tip,
                        unit, current, goal, supporters, location, cadence, created_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, 0, ?, ?, ?)
                    """,
                    (c[0], c[1], c[2], c[3], c[4], c[5], c[6], c[7], c[8], c[9], ts),
                )

        for sid in SEED_STORIES:
            cur.execute(
                "INSERT OR IGNORE INTO story_stats (story_id, action_count) VALUES (?, 0)",
                (sid,),
            )

        cur.execute("INSERT OR IGNORE INTO settings (key, value) VALUES ('upi_id', 'aryansharma309242-2@oksbi')")
        cur.execute("UPDATE settings SET value = 'aryansharma309242-2@oksbi' WHERE key = 'upi_id' AND value IN ('', 'aryansharma309242-1@okicici')")
        cur.execute("INSERT OR IGNORE INTO settings (key, value) VALUES ('upi_name', 'Aryan Sharma - Ek Umeed')")
        cur.execute("INSERT OR IGNORE INTO settings (key, value) VALUES ('whatsapp_group_url', 'https://chat.whatsapp.com/DSqI2uooaTQ9z2KriL7rns?s=cl&p=a&iam=2')")
        cur.execute("UPDATE settings SET value = 'https://chat.whatsapp.com/DSqI2uooaTQ9z2KriL7rns?s=cl&p=a&iam=2' WHERE key = 'whatsapp_group_url' AND value = ''")
        cur.execute("INSERT OR IGNORE INTO settings (key, value) VALUES ('whatsapp_members', '37')")
        cur.execute("UPDATE settings SET value = '37' WHERE key = 'whatsapp_members' AND value IN ('0', '36')")
        cur.execute("DELETE FROM logs WHERE category = 'Community Channel' AND activity = 'WhatsApp Group Join'")

        conn.commit()
    finally:
        conn.close()


def get_config(conn):
    rows = conn.execute("SELECT key, value FROM settings").fetchall()
    cfg = {r["key"]: r["value"] for r in rows}
    wm = cfg.get("whatsapp_members", "0")
    return {
        "upiId": cfg.get("upi_id", "aryansharma309242-2@oksbi"),
        "upiName": cfg.get("upi_name", "Aryan Sharma - Ek Umeed"),
        "whatsappGroupUrl": cfg.get("whatsapp_group_url", "https://chat.whatsapp.com/DSqI2uooaTQ9z2KriL7rns?s=cl&p=a&iam=2"),
        "whatsappMembers": int(wm) if str(wm).isdigit() else 0,
    }


def build_upi_uri(upi_id, upi_name, amount="", note="Ek Umeed Community Support"):
    params = f"pa={quote(upi_id)}&pn={quote(upi_name)}&cu=INR&tn={quote(note)}"
    if amount:
        params += f"&am={quote(str(amount))}"
    return f"upi://pay?{params}"


def build_state():
    conn = get_conn()
    try:
        causes_rows = conn.execute(
            "SELECT id, category, title, summary, details, action_tip, unit, current, goal, supporters, location, cadence FROM causes ORDER BY rowid ASC"
        ).fetchall()
        causes = [
            {
                "id": r["id"],
                "category": r["category"],
                "title": r["title"],
                "summary": r["summary"],
                "details": r["details"],
                "actionTip": r["action_tip"],
                "unit": r["unit"],
                "current": r["current"],
                "goal": r["goal"],
                "supporters": r["supporters"],
                "location": r["location"],
                "cadence": r["cadence"],
            }
            for r in causes_rows
        ]

        volunteers_rows = conn.execute(
            "SELECT id, name, city, help_method, note, created_at FROM volunteers ORDER BY id DESC"
        ).fetchall()
        volunteers = [
            {
                "id": r["id"],
                "name": r["name"],
                "city": r["city"],
                "helpMethod": r["help_method"],
                "note": r["note"],
                "date": r["created_at"],
            }
            for r in volunteers_rows
        ]

        logs_rows = conn.execute(
            "SELECT id, created_at, category, activity, detail, city, contributor FROM logs ORDER BY id DESC"
        ).fetchall()
        logs = [
            {
                "id": r["id"],
                "date": r["created_at"],
                "category": r["category"],
                "activity": r["activity"],
                "detail": r["detail"],
                "city": r["city"],
                "contributor": r["contributor"],
            }
            for r in logs_rows
        ]

        story_rows = conn.execute("SELECT story_id, action_count FROM story_stats").fetchall()
        story_actions = {r["story_id"]: r["action_count"] for r in story_rows}

        pledge_hours_row = conn.execute(
            "SELECT COALESCE(SUM(CASE WHEN pledge_type = 'Volunteer Hours' THEN quantity ELSE 1 END), 0) AS hrs FROM pledges"
        ).fetchone()
        pledge_hours = pledge_hours_row["hrs"] if pledge_hours_row else 0
        volunteer_hours = pledge_hours + (len(volunteers) * 2)

        total_items = sum(c["current"] for c in causes)
        total_supporters = sum(c["supporters"] for c in causes)
        study_health_kits = sum(
            c["current"] for c in causes if c["category"] in ("Education", "Health Support")
        )
        meals_trees = sum(
            c["current"] for c in causes if c["category"] in ("Food Assistance", "Environmental Care")
        )

        wa_row = conn.execute("SELECT value FROM settings WHERE key = 'whatsapp_members'").fetchone()
        whatsapp_members = int(wa_row["value"]) if wa_row and str(wa_row["value"]).isdigit() else 37

        upi_rows = conn.execute(
            "SELECT id, receipt_no, name, city, amount, cause_label, ref_note, created_at FROM upi_contributions WHERE status = 'verified' ORDER BY id DESC"
        ).fetchall()
        pending_count_row = conn.execute(
            "SELECT COUNT(*) FROM upi_contributions WHERE status = 'pending'"
        ).fetchone()
        pending_count = pending_count_row[0] if pending_count_row else 0
        upi_contributions = [
            {
                "id": r["id"],
                "receiptNo": r["receipt_no"] or f"EKU-2026-{r['id']:04d}",
                "name": r["name"],
                "city": r["city"],
                "amount": r["amount"],
                "causeLabel": r["cause_label"],
                "refNote": r["ref_note"],
                "status": "verified",
                "date": r["created_at"],
            }
            for r in upi_rows
        ]
        upi_total_amount = sum(u["amount"] for u in upi_contributions)

        return {
            "summary": {
                "totalItems": total_items,
                "totalSupporters": total_supporters + len(upi_contributions),
                "volunteerHours": volunteer_hours,
                "volunteerCount": len(volunteers),
                "whatsappMembers": whatsapp_members,
                "upiContributionsCount": len(upi_contributions),
                "pendingContributionsCount": pending_count,
                "upiTotalAmount": upi_total_amount,
                "studyAndHealthKits": study_health_kits,
                "mealsAndTrees": meals_trees,
            },
            "causes": causes,
            "volunteers": volunteers,
            "upiContributions": upi_contributions,
            "logs": logs,
            "storyActions": story_actions,
            "config": get_config(conn),
            "serverTime": now_str(),
        }
    finally:
        conn.close()


class EkUmeedHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=BASE_DIR, **kwargs)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def send_json(self, status, payload):
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def read_json_body(self):
        length = int(self.headers.get("Content-Length", "0") or "0")
        if length <= 0 or length > 65536:
            return None
        raw = self.rfile.read(length)
        return json.loads(raw.decode("utf-8"))

    def verify_admin_pin(self, data):
        configured_pin = os.environ.get("EK_UMEED_ADMIN_PIN", "").strip()
        if not configured_pin:
            self.send_json(
                HTTPStatus.FORBIDDEN,
                {"error": "Admin edits are locked. Set EK_UMEED_ADMIN_PIN in Render Environment settings."},
            )
            return False
        provided_pin = str((data or {}).get("adminPin") or self.headers.get("X-Admin-Pin") or "").strip()
        if not provided_pin or not hmac.compare_digest(provided_pin, configured_pin):
            self.send_json(HTTPStatus.UNAUTHORIZED, {"error": "Invalid Coordinator PIN."})
            return False
        return True

    def verify_payment_pin(self, data):
        verify_pin = os.environ.get("EK_UMEED_VERIFY_PIN", "").strip()
        admin_pin = os.environ.get("EK_UMEED_ADMIN_PIN", "").strip()
        if not verify_pin and not admin_pin:
            self.send_json(
                HTTPStatus.FORBIDDEN,
                {"error": "Payment verifier PIN is not set. Add EK_UMEED_VERIFY_PIN in Render Environment settings."},
            )
            return False
        provided = str((data or {}).get("verifyPin") or self.headers.get("X-Verify-Pin") or "").strip()
        if not provided:
            self.send_json(HTTPStatus.UNAUTHORIZED, {"error": "Enter your Verifier PIN."})
            return False
        ok = (verify_pin and hmac.compare_digest(provided, verify_pin)) or (
            admin_pin and hmac.compare_digest(provided, admin_pin)
        )
        if not ok:
            self.send_json(HTTPStatus.UNAUTHORIZED, {"error": "Invalid Verifier PIN."})
            return False
        return True

    def do_GET(self):
        parsed = urlparse(self.path)
        path = parsed.path

        if path == "/api/state":
            self.send_json(HTTPStatus.OK, build_state())
            return

        if path == "/api/receipt-status":
            qs = parse_qs(parsed.query)
            receipt_no = (qs.get("no", [""])[0] or "").strip()
            if not receipt_no:
                self.send_json(HTTPStatus.BAD_REQUEST, {"error": "Missing receipt number"})
                return
            conn = get_conn()
            try:
                row = conn.execute(
                    "SELECT receipt_no, status FROM upi_contributions WHERE receipt_no = ?",
                    (receipt_no,),
                ).fetchone()
            finally:
                conn.close()
            if not row:
                self.send_json(HTTPStatus.NOT_FOUND, {"error": "Receipt not found"})
                return
            self.send_json(HTTPStatus.OK, {"receiptNo": row["receipt_no"], "status": row["status"]})
            return

        if path == "/api/qr":
            qs = parse_qs(parsed.query)
            conn = get_conn()
            try:
                cfg = get_config(conn)
            finally:
                conn.close()

            upi_id = (qs.get("pa", [cfg["upiId"]])[0] or "").strip()
            upi_name = (qs.get("pn", [cfg["upiName"]])[0] or "Ek Umeed Initiative").strip()
            amount = (qs.get("am", [""])[0] or "").strip()
            if amount and not re.match(r"^\d+(\.\d{1,2})?$", amount):
                amount = ""

            if not upi_id or "@" not in upi_id:
                self.send_json(HTTPStatus.BAD_REQUEST, {"error": "Valid UPI ID required to generate QR"})
                return

            uri = build_upi_uri(upi_id, upi_name, amount=amount)
            svg = qr_to_svg(uri).encode("utf-8")
            self.send_response(HTTPStatus.OK)
            self.send_header("Content-Type", "image/svg+xml; charset=utf-8")
            self.send_header("Content-Length", str(len(svg)))
            self.end_headers()
            self.wfile.write(svg)
            return

        if path == "/api/export.csv":
            conn = get_conn()
            try:
                rows = conn.execute(
                    "SELECT id, created_at, category, activity, detail, city, contributor FROM logs ORDER BY id DESC"
                ).fetchall()
            finally:
                conn.close()

            buf = io.StringIO()
            writer = csv.writer(buf)
            writer.writerow(["ID", "Timestamp", "Category", "Activity", "Details", "City", "Contributor"])
            for r in rows:
                writer.writerow([r["id"], r["created_at"], r["category"], r["activity"], r["detail"], r["city"], r["contributor"]])

            data = buf.getvalue().encode("utf-8")
            self.send_response(HTTPStatus.OK)
            self.send_header("Content-Type", "text/csv; charset=utf-8")
            self.send_header("Content-Disposition", 'attachment; filename="ek-umeed-community-data.csv"')
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)
            return

        super().do_GET()

    def do_POST(self):
        path = urlparse(self.path).path

        try:
            data = self.read_json_body() if path != "/api/reset" else {}
        except (ValueError, UnicodeDecodeError):
            self.send_json(HTTPStatus.BAD_REQUEST, {"error": "Invalid JSON body"})
            return

        if data is None:
            self.send_json(HTTPStatus.BAD_REQUEST, {"error": "Empty or oversized request body"})
            return

        if path == "/api/config":
            if not self.verify_admin_pin(data):
                return
            upi_id = str(data.get("upiId", "")).strip()
            upi_name = str(data.get("upiName", "Ek Umeed Initiative")).strip() or "Ek Umeed Initiative"
            wa_url = str(data.get("whatsappGroupUrl", "")).strip()
            try:
                wa_members = int(data.get("whatsappMembers", 0))
            except (TypeError, ValueError):
                wa_members = -1

            if upi_id and not re.match(r"^[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+$", upi_id):
                self.send_json(HTTPStatus.BAD_REQUEST, {"error": "Enter a valid UPI ID (example: name@oksbi or 9876543210@ybl)."})
                return

            if wa_url and not re.match(r"^https://(chat\.whatsapp\.com|wa\.me)/", wa_url):
                self.send_json(HTTPStatus.BAD_REQUEST, {"error": "WhatsApp link must start with https://chat.whatsapp.com/ or https://wa.me/."})
                return

            if wa_members < 0 or wa_members > 1000000:
                self.send_json(HTTPStatus.BAD_REQUEST, {"error": "WhatsApp group member count must be 0 or higher."})
                return

            conn = get_conn()
            try:
                conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('upi_id', ?)", (upi_id,))
                conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('upi_name', ?)", (upi_name,))
                conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('whatsapp_group_url', ?)", (wa_url,))
                conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('whatsapp_members', ?)", (str(wa_members),))
                conn.commit()
            finally:
                conn.close()

            self.send_json(HTTPStatus.OK, {"ok": True, "state": build_state()})
            return

        if path == "/api/pledges":
            cause_id = str(data.get("causeId", "")).strip()
            pledge_type = str(data.get("pledgeType", "Item / Kit Drop-off")).strip()
            name = str(data.get("name", "")).strip()
            city = str(data.get("city", "")).strip()
            try:
                quantity = int(data.get("quantity", 1))
            except (TypeError, ValueError):
                quantity = 0

            if len(name) < 2 or len(city) < 2 or quantity < 1 or quantity > 100:
                self.send_json(HTTPStatus.BAD_REQUEST, {"error": "Please provide valid name, city, and quantity (1-100)."})
                return

            conn = get_conn()
            try:
                cause = conn.execute("SELECT id, title, category, unit FROM causes WHERE id = ?", (cause_id,)).fetchone()
                if not cause:
                    self.send_json(HTTPStatus.NOT_FOUND, {"error": "Cause not found"})
                    return

                ts = now_str()
                conn.execute(
                    "UPDATE causes SET current = current + ?, supporters = supporters + 1 WHERE id = ?",
                    (quantity, cause_id),
                )
                conn.execute(
                    "INSERT INTO pledges (cause_id, quantity, pledge_type, contributor_name, city, created_at) VALUES (?, ?, ?, ?, ?, ?)",
                    (cause_id, quantity, pledge_type, name, city, ts),
                )
                conn.execute(
                    "INSERT INTO logs (created_at, category, activity, detail, city, contributor) VALUES (?, ?, ?, ?, ?, ?)",
                    (ts, cause["category"], cause["title"], f"Pledged {quantity} {cause['unit']} ({pledge_type})", city, name),
                )
                conn.commit()
            finally:
                conn.close()

            self.send_json(HTTPStatus.CREATED, {"ok": True, "state": build_state()})
            return

        if path == "/api/causes":
            if not self.verify_admin_pin(data):
                return
            category = str(data.get("category", "")).strip()
            title = str(data.get("title", "")).strip()
            summary = str(data.get("summary", "")).strip()
            unit = str(data.get("unit", "Units")).strip() or "Units"
            location = str(data.get("location", "")).strip() or "Local Community"
            cadence = str(data.get("cadence", "")).strip() or "Weekly Drive"
            action_tip = str(data.get("actionTip", "")).strip() or "Contribute supplies or volunteer hours to this local drive."
            try:
                goal = int(data.get("goal", 50))
            except (TypeError, ValueError):
                goal = 0

            if category not in ("Education", "Health Support", "Food Assistance", "Environmental Care"):
                self.send_json(HTTPStatus.BAD_REQUEST, {"error": "Invalid cause category."})
                return
            if len(title) < 4 or len(summary) < 10 or goal < 5 or goal > 10000:
                self.send_json(HTTPStatus.BAD_REQUEST, {"error": "Please enter a valid title, description, and goal (5-10000)."})
                return

            slug = re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-")[:32]
            cause_id = f"{slug}-{int(time.time())}"
            ts = now_str()

            conn = get_conn()
            try:
                conn.execute(
                    """
                    INSERT INTO causes (
                        id, category, title, summary, details, action_tip,
                        unit, current, goal, supporters, location, cadence, created_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, 0, ?, ?, ?)
                    """,
                    (cause_id, category, title, summary, summary, action_tip, unit, goal, location, cadence, ts),
                )
                conn.execute(
                    "INSERT INTO logs (created_at, category, activity, detail, city, contributor) VALUES (?, ?, ?, ?, ?, ?)",
                    (ts, category, title, f"New cause launched (Goal: {goal} {unit})", location, "Community Coordinator"),
                )
                conn.commit()
            finally:
                conn.close()

            self.send_json(HTTPStatus.CREATED, {"ok": True, "causeId": cause_id, "state": build_state()})
            return

        if path == "/api/volunteers":
            name = str(data.get("name", "")).strip()
            email = str(data.get("email", "")).strip()
            city = str(data.get("city", "")).strip()
            help_method = str(data.get("helpMethod", "")).strip()
            note = str(data.get("note", "")).strip()

            if len(name) < 2 or not re.match(r"^[^\s@]+@[^\s@]+\.[^\s@]+$", email) or len(city) < 2 or not help_method:
                self.send_json(HTTPStatus.BAD_REQUEST, {"error": "Please enter valid name, email, city, and help method."})
                return

            ts = now_str()
            conn = get_conn()
            try:
                conn.execute(
                    "INSERT INTO volunteers (name, email, city, help_method, note, created_at) VALUES (?, ?, ?, ?, ?, ?)",
                    (name, email, city, help_method, note, ts),
                )
                detail = help_method + (f" — {note}" if note else "")
                conn.execute(
                    "INSERT INTO logs (created_at, category, activity, detail, city, contributor) VALUES (?, ?, ?, ?, ?, ?)",
                    (ts, "Volunteer Network", "Volunteer Registration", detail, city, name),
                )
                conn.commit()
            finally:
                conn.close()

            self.send_json(HTTPStatus.CREATED, {"ok": True, "state": build_state()})
            return

        if path == "/api/stories/action":
            story_id = str(data.get("storyId", "")).strip()
            story_title = str(data.get("storyTitle", "Awareness Action")).strip()
            if story_id not in SEED_STORIES:
                self.send_json(HTTPStatus.BAD_REQUEST, {"error": "Unknown story ID"})
                return

            ts = now_str()
            conn = get_conn()
            try:
                conn.execute(
                    "INSERT INTO story_stats (story_id, action_count) VALUES (?, 1) ON CONFLICT(story_id) DO UPDATE SET action_count = action_count + 1",
                    (story_id,),
                )
                conn.execute(
                    "INSERT INTO logs (created_at, category, activity, detail, city, contributor) VALUES (?, ?, ?, ?, ?, ?)",
                    (ts, "Awareness Action", story_title, "Community member completed awareness tip", "Community", "Anonymous Member"),
                )
                conn.commit()
            finally:
                conn.close()

            self.send_json(HTTPStatus.OK, {"ok": True, "state": build_state()})
            return

        if path == "/api/contributions":
            name = str(data.get("name", "")).strip()
            city = str(data.get("city", "")).strip()
            phone = re.sub(r"[^0-9+]", "", str(data.get("phone", "")).strip())[:16]
            cause_label = str(data.get("causeLabel", "Ek Umeed Community Fund")).strip() or "Ek Umeed Community Fund"
            ref_note = str(data.get("refNote", "")).strip()
            try:
                amount = int(data.get("amount", 0))
            except (TypeError, ValueError):
                amount = 0

            if len(name) < 2 or len(city) < 2 or amount < 1 or amount > 10000000:
                self.send_json(HTTPStatus.BAD_REQUEST, {"error": "Please enter your name, city, and a valid amount (INR 1 or more)."})
                return
            if len(ref_note) < 6:
                self.send_json(HTTPStatus.BAD_REQUEST, {"error": "Please enter your UPI Ref / UTR number (at least 6 digits/characters from GPay/PhonePe)."})
                return

            ts = now_str()
            conn = get_conn()
            try:
                cur = conn.cursor()
                cur.execute(
                    "INSERT INTO upi_contributions (receipt_no, name, city, phone, amount, cause_label, ref_note, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?)",
                    ("", name, city, phone, amount, cause_label, ref_note, ts),
                )
                row_id = cur.lastrowid
                receipt_no = f"EKU-2026-{row_id:04d}"
                cur.execute("UPDATE upi_contributions SET receipt_no = ? WHERE id = ?", (receipt_no, row_id))
                cfg = get_config(conn)
                conn.commit()
            finally:
                conn.close()

            receipt = {
                "receiptNo": receipt_no,
                "name": name,
                "city": city,
                "phone": phone,
                "amount": amount,
                "causeLabel": cause_label,
                "refNote": ref_note,
                "status": "pending",
                "date": ts,
                "upiId": cfg["upiId"],
            }
            self.send_json(HTTPStatus.CREATED, {"ok": True, "receipt": receipt, "state": build_state()})
            return

        if path == "/api/contributions/pending":
            if not self.verify_payment_pin(data):
                return
            conn = get_conn()
            try:
                rows = conn.execute(
                    "SELECT id, receipt_no, name, city, phone, amount, cause_label, ref_note, status, created_at FROM upi_contributions WHERE status = 'pending' ORDER BY id DESC"
                ).fetchall()
                pending = [
                    {
                        "id": r["id"],
                        "receiptNo": r["receipt_no"] or f"EKU-2026-{r['id']:04d}",
                        "name": r["name"],
                        "city": r["city"],
                        "phone": r["phone"],
                        "amount": r["amount"],
                        "causeLabel": r["cause_label"],
                        "refNote": r["ref_note"],
                        "status": r["status"],
                        "date": r["created_at"],
                    }
                    for r in rows
                ]
            finally:
                conn.close()
            self.send_json(HTTPStatus.OK, {"ok": True, "pending": pending, "state": build_state()})
            return

        if path == "/api/contributions/decision":
            if not self.verify_payment_pin(data):
                return
            action = str(data.get("action", "")).strip()
            try:
                row_id = int(data.get("id", 0))
            except (TypeError, ValueError):
                row_id = 0

            if action not in ("approve", "reject") or row_id <= 0:
                self.send_json(HTTPStatus.BAD_REQUEST, {"error": "Invalid decision request."})
                return

            conn = get_conn()
            try:
                row = conn.execute(
                    "SELECT id, receipt_no, name, city, amount, cause_label, ref_note, status FROM upi_contributions WHERE id = ?",
                    (row_id,),
                ).fetchone()
                if not row:
                    self.send_json(HTTPStatus.NOT_FOUND, {"error": "Contribution record not found."})
                    return

                new_status = "verified" if action == "approve" else "rejected"
                conn.execute("UPDATE upi_contributions SET status = ? WHERE id = ?", (new_status, row_id))

                if new_status == "verified" and row["status"] != "verified":
                    ts = now_str()
                    rno = row["receipt_no"] or f"EKU-2026-{row['id']:04d}"
                    detail = f"{rno} • INR {row['amount']:,} for {row['cause_label']} (UTR: {row['ref_note']})"
                    conn.execute(
                        "INSERT INTO logs (created_at, category, activity, detail, city, contributor) VALUES (?, ?, ?, ?, ?, ?)",
                        (ts, "UPI Contribution", "Verified UPI Support", detail, row["city"], row["name"]),
                    )
                conn.commit()

                pending_rows = conn.execute(
                    "SELECT id, receipt_no, name, city, phone, amount, cause_label, ref_note, status, created_at FROM upi_contributions WHERE status = 'pending' ORDER BY id DESC"
                ).fetchall()
                pending = [
                    {
                        "id": r["id"],
                        "receiptNo": r["receipt_no"] or f"EKU-2026-{r['id']:04d}",
                        "name": r["name"],
                        "city": r["city"],
                        "phone": r["phone"],
                        "amount": r["amount"],
                        "causeLabel": r["cause_label"],
                        "refNote": r["ref_note"],
                        "status": r["status"],
                        "date": r["created_at"],
                    }
                    for r in pending_rows
                ]
            finally:
                conn.close()

            self.send_json(HTTPStatus.OK, {"ok": True, "pending": pending, "state": build_state()})
            return

        if path == "/api/reset":
            if not self.verify_admin_pin(data):
                return
            init_db(reset=True)
            conn = get_conn()
            try:
                conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('whatsapp_members', '0')")
                conn.commit()
            finally:
                conn.close()
            self.send_json(HTTPStatus.OK, {"ok": True, "state": build_state()})
            return

        self.send_json(HTTPStatus.NOT_FOUND, {"error": "Unknown API endpoint"})


if __name__ == "__main__":
    init_db(reset=False)
    port = int(os.environ.get("PORT", "5500"))
    server = ThreadingHTTPServer(("0.0.0.0", port), EkUmeedHandler)
    print(f"Ek Umeed real-time server listening on http://0.0.0.0:{port}")
    server.serve_forever()
