"""Catalog + history API specs (hit the live uvicorn process via conftest fixtures)."""

import uuid


def test_teams_list(client):
    res = client.get("/teams")
    assert res.status_code == 200
    body = res.json()
    assert len(body) >= 8
    assert len(body[0]["players"]) >= 11
    assert body[0]["primary_color"].startswith("#")


def test_team_detail_and_404(client):
    ok = client.get("/teams/mumbai-titans")
    assert ok.status_code == 200
    assert ok.json()["short_name"] == "MUM"
    assert client.get("/teams/does-not-exist").status_code == 404


def test_stadiums(client):
    res = client.get("/stadiums")
    assert res.status_code == 200
    body = res.json()
    assert len(body) >= 4
    assert all(s["boundary_m"] > 50 for s in body)


def test_daily_challenge(client):
    res = client.get("/daily")
    assert res.status_code == 200
    body = res.json()
    assert body["title"] and body["xp"] > 0 and body["coins"] > 0


def test_match_history_roundtrip(client):
    profile = str(uuid.uuid4())
    rec = {
        "profile_id": profile,
        "mode": "quick",
        "format": "t20",
        "team_a": {"id": "mumbai-titans", "name": "Mumbai Titans", "short_name": "MUM"},
        "team_b": {"id": "delhi-dominators", "name": "Delhi Dominators", "short_name": "DEL"},
        "batting_first": "mumbai-titans",
        "innings": [
            {"team_id": "mumbai-titans", "runs": 178, "wickets": 5, "overs": 20.0},
            {"team_id": "delhi-dominators", "runs": 154, "wickets": 9, "overs": 20.0},
        ],
        "result": {
            "winner_id": "mumbai-titans",
            "margin_text": "Mumbai Titans won by 24 runs",
            "result_text": "Mumbai Titans won by 24 runs",
        },
        "potm": {"name": "Arjun Mehta", "team_id": "mumbai-titans", "line": "78 (44)"},
    }
    post = client.post("/matches", json=rec)
    assert post.status_code == 201
    saved = post.json()
    assert saved["result"]["winner_id"] == "mumbai-titans"

    got = client.get(f"/matches?profile_id={profile}")
    assert got.status_code == 200
    assert any(m["id"] == saved["id"] for m in got.json())


def test_match_validation(client):
    bad = {"profile_id": "x"}  # missing required fields
    assert client.post("/matches", json=bad).status_code == 422
