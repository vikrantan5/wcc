"""Seed the game catalog (teams + players). Run: cd /app/backend && python seed.py

Idempotent — upserts each team by its string id, never imported by server.py.
"""

import asyncio

from lib.data import TEAMS_DATA
from lib.db import client, db, ensure_indexes


async def main() -> None:
    for team in TEAMS_DATA:
        await db.teams.replace_one({"id": team["id"]}, team, upsert=True)
        print(f"seeded {team['name']} ({len(team['players'])} players)")
    await ensure_indexes()
    print("indexes ensured")
    client.close()


if __name__ == "__main__":
    asyncio.run(main())
