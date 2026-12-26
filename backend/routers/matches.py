"""Match history persistence (cloud mirror of the local profile) + daily challenge."""

import hashlib

from fastapi import APIRouter, HTTPException, Query
from pymongo import DESCENDING

from lib.data import DAILY_CHALLENGES
from lib.dates import today_iso
from lib.db import db
from models.game import DailyChallenge, MatchRecord, MatchRecordCreate

router = APIRouter(tags=["matches"])


@router.post("/matches", response_model=MatchRecord, status_code=201)
async def save_match(record: MatchRecordCreate):
    obj = MatchRecord(**record.model_dump())
    await db.match_records.insert_one(obj.model_dump())
    return obj


@router.get("/matches", response_model=list[MatchRecord])
async def list_matches(
    profile_id: str | None = Query(default=None),
    limit: int = Query(default=25, ge=1, le=100),
):
    query = {"profile_id": profile_id} if profile_id else {}
    docs = await db.match_records.find(query, {"_id": 0}).sort("created_at", DESCENDING).to_list(limit)
    return [MatchRecord(**doc) for doc in docs]


@router.get("/daily", response_model=DailyChallenge)
async def daily_challenge():
    date = today_iso()
    slot = int(hashlib.sha256(date.encode()).hexdigest(), 16) % len(DAILY_CHALLENGES)
    return DailyChallenge(date=date, **DAILY_CHALLENGES[slot])


@router.get("/daily/{date}", response_model=DailyChallenge)
async def daily_challenge_for(date: str):
    if len(date) != 10 or not date.replace("-", "").isdigit():
        raise HTTPException(status_code=422, detail="date must be YYYY-MM-DD")
    slot = int(hashlib.sha256(date.encode()).hexdigest(), 16) % len(DAILY_CHALLENGES)
    return DailyChallenge(date=date, **DAILY_CHALLENGES[slot])
