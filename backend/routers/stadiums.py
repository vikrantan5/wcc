"""Stadium catalog routes."""

from fastapi import APIRouter, HTTPException

from lib.data import STADIUMS_DATA
from models.game import Stadium

router = APIRouter(prefix="/stadiums", tags=["stadiums"])


@router.get("", response_model=list[Stadium])
async def list_stadiums():
    return [Stadium(**s) for s in STADIUMS_DATA]


@router.get("/{stadium_id}", response_model=Stadium)
async def get_stadium(stadium_id: str):
    for stadium in STADIUMS_DATA:
        if stadium["id"] == stadium_id:
            return Stadium(**stadium)
    raise HTTPException(status_code=404, detail="stadium not found")
