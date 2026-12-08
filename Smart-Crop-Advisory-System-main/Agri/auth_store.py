"""SQLite account and session storage for the BroFarmAi frontend."""

from __future__ import annotations

import hashlib
import hmac
import os
import re
import secrets
import sqlite3
import time
from pathlib import Path

DEFAULT_DATABASE_PATH = Path(__file__).parent / "data" / "accounts.sqlite3"
DATABASE_PATH = Path(os.environ.get("BROFARMAI_DB_PATH", DEFAULT_DATABASE_PATH))
SESSION_SECONDS = 7 * 24 * 60 * 60
SCRYPT_N, SCRYPT_R, SCRYPT_P = 2**15, 8, 3


class AuthError(ValueError):
    def __init__(self, message: str, status: int = 400):
        super().__init__(message)
        self.status = status


def _connect() -> sqlite3.Connection:
    DATABASE_PATH.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    if DATABASE_PATH == DEFAULT_DATABASE_PATH:
        DATABASE_PATH.parent.chmod(0o700)
        try:
            descriptor = os.open(DATABASE_PATH, os.O_CREAT | os.O_EXCL | os.O_RDWR, 0o600)
            os.close(descriptor)
        except FileExistsError:
            pass
        DATABASE_PATH.chmod(0o600)
    connection = sqlite3.connect(DATABASE_PATH, timeout=10)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys = ON")
    connection.execute("""
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY,
            username TEXT NOT NULL COLLATE NOCASE UNIQUE,
            email TEXT NOT NULL COLLATE NOCASE UNIQUE,
            password_hash BLOB NOT NULL,
            password_salt BLOB NOT NULL,
            created_at INTEGER NOT NULL
        )
    """)
    connection.execute("""
        CREATE TABLE IF NOT EXISTS sessions (
            token_hash TEXT PRIMARY KEY,
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            expires_at INTEGER NOT NULL
        )
    """)
    return connection


def _hash_password(password: str, salt: bytes) -> bytes:
    return hashlib.scrypt(password.encode("utf-8"), salt=salt, n=SCRYPT_N,
                          r=SCRYPT_R, p=SCRYPT_P, maxmem=128 * 1024 * 1024, dklen=64)


def _public_user(row: sqlite3.Row) -> dict:
    return {"id": row["id"], "username": row["username"], "email": row["email"]}


def register(username: str, email: str, password: str) -> dict:
    if not all(isinstance(value, str) for value in (username, email, password)):
        raise AuthError("Invalid account details.")
    username, email = username.strip(), email.strip().lower()
    if not re.fullmatch(r"[A-Za-z0-9_]{3,30}", username):
        raise AuthError("Username must be 3–30 letters, numbers, or underscores.")
    if len(email) > 254 or not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", email):
        raise AuthError("Enter a valid email address.")
    if len(password) < 12 or len(password) > 128:
        raise AuthError("Password must be 12–128 characters.")
    salt = secrets.token_bytes(16)
    password_hash = _hash_password(password, salt)
    try:
        with _connect() as connection:
            cursor = connection.execute(
                "INSERT INTO users (username, email, password_hash, password_salt, created_at) VALUES (?, ?, ?, ?, ?)",
                (username, email, password_hash, salt, int(time.time())),
            )
            return {"id": cursor.lastrowid, "username": username, "email": email}
    except sqlite3.IntegrityError:
        raise AuthError("That username or email is already registered.", 409) from None


def login(identifier: str, password: str) -> tuple[dict, str]:
    if not isinstance(identifier, str) or not isinstance(password, str) or not identifier or not password or len(identifier) > 254 or len(password) > 128:
        raise AuthError("Invalid username/email or password.", 401)
    with _connect() as connection:
        row = connection.execute(
            "SELECT * FROM users WHERE username = ? COLLATE NOCASE OR email = ? COLLATE NOCASE",
            (identifier.strip(), identifier.strip()),
        ).fetchone()
        if row is None or not hmac.compare_digest(_hash_password(password, row["password_salt"]), row["password_hash"]):
            raise AuthError("Invalid username/email or password.", 401)
        token = secrets.token_urlsafe(32)
        connection.execute("DELETE FROM sessions WHERE expires_at < ?", (int(time.time()),))
        connection.execute(
            "INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)",
            (hashlib.sha256(token.encode()).hexdigest(), row["id"], int(time.time()) + SESSION_SECONDS),
        )
        return _public_user(row), token


def current_user(token: str | None) -> dict | None:
    if not token:
        return None
    with _connect() as connection:
        row = connection.execute("""
            SELECT users.id, users.username, users.email FROM sessions
            JOIN users ON users.id = sessions.user_id
            WHERE sessions.token_hash = ? AND sessions.expires_at > ?
        """, (hashlib.sha256(token.encode()).hexdigest(), int(time.time()))).fetchone()
        return _public_user(row) if row else None


def logout(token: str | None) -> None:
    if token:
        with _connect() as connection:
            connection.execute("DELETE FROM sessions WHERE token_hash = ?", (hashlib.sha256(token.encode()).hexdigest(),))
