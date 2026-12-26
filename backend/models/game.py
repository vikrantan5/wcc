"""Pydantic v2 models shared by the game catalog and match-history routers."""

import uuid
from datetime import datetime, timezone

from pydantic import BaseModel, Field


class Player(BaseModel):
    id: str
    team_id: str
    name: str
    role: str
    batting_hand: str
    bowling_style: str
    batting: int
    bowling: int
    fielding: int
    speed: int
    stamina: int
    experience: int


class Team(BaseModel):
    id: str
    name: str
    short_name: str
    city: str
    primary_color: str
    secondary_color: str
    players: list[Player]


class Stadium(BaseModel):
    id: str
    name: str
    city: str
    capacity: int
    pitch: str
    boundary_m: int
    night: bool
    atmosphere: float
    unlock_cost: int
    desc: str


class MatchTeamRef(BaseModel):
    id: str
    name: str
    short_name: str


class InningsSummary(BaseModel):
    team_id: str
    runs: int
    wickets: int
    overs: float


class MatchResult(BaseModel):
    winner_id: str | None
    margin_text: str
    result_text: str


class PlayerOfMatch(BaseModel):
    name: str
    team_id: str
    line: str


class MatchRecordCreate(BaseModel):
    profile_id: str
    mode: str
    format: str
    team_a: MatchTeamRef
    team_b: MatchTeamRef
    batting_first: str
    innings: list[InningsSummary]
    result: MatchResult
    potm: PlayerOfMatch | None = None


class MatchRecord(MatchRecordCreate):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class DailyChallenge(BaseModel):
    date: str
    id: str
    title: str
    description: str
    metric: str
    target: int
    xp: int
    coins: int
