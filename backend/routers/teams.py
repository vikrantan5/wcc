"""Team catalog routes — the player database (served from Mongo when seeded)."""

from fastapi import APIRouter, HTTPException

from lib.data import TEAMS_DATA
from lib.db import db
from models.game import Team

router = APIRouter(prefix="/teams", tags=["teams"])


async def _teams_from_db() -> list[Team]:
    docs = await db.teams.find({}, {"_id": 0}).to_list(100)
    return [Team(**doc) for doc in docs]


@router.get("", response_model=list[Team])
async def list_teams():
    teams = await _teams_from_db()
    if teams:
        return teams
    return [Team(**t) for t in TEAMS_DATA]


@router.get("/{team_id}", response_model=Team)
async def get_team(team_id: str):
    doc = await db.teams.find_one({"id": team_id}, {"_id": 0})
    if doc:
        return Team(**doc)
    for team in TEAMS_DATA:
        if team["id"] == team_id:
            return Team(**team)
    raise HTTPException(status_code=404, detail="team not found")
