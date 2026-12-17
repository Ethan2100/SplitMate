"""Per-user live balance for FastAPI + PostgreSQL.

Install: pip install fastapi "psycopg[binary]"
Set:     DATABASE_URL=postgresql://...

In your app:
    from live_balance import router, current_user_id, record_transaction
    app.include_router(router)
    app.dependency_overrides[current_user_id] = your_login_function
    # your_login_function must return the user ID from a verified session

Map the two tables below to your existing ones. Do not keep two balances.
"""
import asyncio
import json
import os
import time

import psycopg
from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import StreamingResponse
from starlette.concurrency import run_in_threadpool

SCHEMA = """
CREATE TABLE IF NOT EXISTS wallets (
    user_id TEXT PRIMARY KEY,
    balance_cents BIGINT NOT NULL DEFAULT 0 CHECK (balance_cents >= 0));
CREATE TABLE IF NOT EXISTS transactions (
    id BIGSERIAL PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES wallets,
    request_id TEXT NOT NULL,
    cents BIGINT NOT NULL CHECK (cents <> 0),
    description TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (user_id, request_id));
"""

router = APIRouter()


def connect():
    return psycopg.connect(os.environ["DATABASE_URL"])


def current_user_id() -> str:
    raise HTTPException(401, "Login not connected")  # fails closed


def record_transaction(user_id: str, request_id: str, cents: int, description: str):
    """Call only from trusted server code, after a payment is verified.

    cents > 0 is money in, cents < 0 is money out. For incoming payments,
    use the provider's transaction ID as request_id.
    """
    if type(cents) is not int or cents == 0:
        raise ValueError("cents must be a non-zero integer")
    with connect() as con:  # one transaction: all or nothing
        con.execute("INSERT INTO wallets (user_id) VALUES (%s) "
                    "ON CONFLICT DO NOTHING", (user_id,))
        balance = con.execute(
            "SELECT balance_cents FROM wallets WHERE user_id = %s FOR UPDATE",
            (user_id,)).fetchone()[0]
        previous = con.execute(
            "SELECT cents FROM transactions WHERE user_id = %s AND request_id = %s",
            (user_id, request_id)).fetchone()
        if previous:
            if previous[0] != cents:
                raise ValueError("request_id reused with a different amount")
            return  # already recorded
        if balance + cents < 0:
            raise ValueError("Insufficient funds")
        con.execute(
            "INSERT INTO transactions (user_id, request_id, cents, description) "
            "VALUES (%s, %s, %s, %s)", (user_id, request_id, cents, description))
        con.execute(
            "UPDATE wallets SET balance_cents = balance_cents + %s WHERE user_id = %s",
            (cents, user_id))


def snapshot(user_id: str) -> dict:
    with connect() as con:
        con.isolation_level = psycopg.IsolationLevel.REPEATABLE_READ
        wallet = con.execute(
            "SELECT balance_cents FROM wallets WHERE user_id = %s",
            (user_id,)).fetchone()
        rows = con.execute(
            "SELECT id, cents, description, created_at FROM transactions "
            "WHERE user_id = %s ORDER BY id DESC LIMIT 20", (user_id,)).fetchall()
    return {"balance_cents": wallet[0] if wallet else 0,
            "transactions": [
                {"id": i, "cents": c, "description": d, "time": t.isoformat()}
                for i, c, d, t in rows]}


@router.get("/balance")
def balance(user_id: str = Depends(current_user_id)):
    return snapshot(user_id)


@router.get("/balance/stream")
async def stream(request: Request, user_id: str = Depends(current_user_id)):
    async def events():
        last = None
        end = time.monotonic() + 60  # reconnecting re-checks the login
        while time.monotonic() < end and not await request.is_disconnected():
            data = json.dumps(await run_in_threadpool(snapshot, user_id))
            yield f"data: {data}\n\n" if data != last else ": keep-alive\n\n"
            last = data
            await asyncio.sleep(3)

    return StreamingResponse(events(), media_type="text/event-stream",
                             headers={"Cache-Control": "no-store"})