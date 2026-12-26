"""Static game catalog: fictional teams, players, stadiums, daily challenges.

Every brand, team and player here is original. Player secondary attributes are
derived deterministically from a name hash so the catalog stays compact but
stable across restarts.
"""

import hashlib


def _salted(name: str, lo: int, hi: int) -> int:
    digest = hashlib.sha256(name.encode()).hexdigest()
    return lo + int(digest[:8], 16) % (hi - lo + 1)


def _player(team_id: str, name: str, role: str, hand: str, style: str, bat: int, bowl: int) -> dict:
    pid = f"{team_id}-{name.lower().replace(' ', '-').replace('.', '')}"
    return {
        "id": pid,
        "team_id": team_id,
        "name": name,
        "role": role,
        "batting_hand": hand,
        "bowling_style": style,
        "batting": bat,
        "bowling": bowl,
        "fielding": _salted(pid + "f", 58, 88),
        "speed": _salted(pid + "s", 55, 90),
        "stamina": _salted(pid + "t", 60, 92),
        "experience": _salted(pid + "x", 35, 95),
    }


def _team(tid: str, name: str, short: str, city: str, primary: str, secondary: str, roster: list[tuple]) -> dict:
    return {
        "id": tid,
        "name": name,
        "short_name": short,
        "city": city,
        "primary_color": primary,
        "secondary_color": secondary,
        "players": [_player(tid, n, r, h, s, b, w) for (n, r, h, s, b, w) in roster],
    }


BAT = "Batter"
BOWL = "Bowler"
AR = "All-rounder"
WK = "Wicketkeeper"

TEAMS_DATA: list[dict] = [
    _team("mumbai-titans", "Mumbai Titans", "MUM", "Mumbai", "#1D4ED8", "#F59E0B", [
        ("Arjun Mehta", BAT, "RHB", "None", 84, 30),
        ("Rohan Kapoor", BAT, "RHB", "None", 82, 25),
        ("Ishaan Verma", WK, "RHB", "None", 79, 20),
        ("Dev Chauhan", BAT, "RHB", "None", 80, 22),
        ("Vikram Rathore", BAT, "LHB", "None", 76, 28),
        ("Sameer Qureshi", AR, "RHB", "Off-spin", 74, 72),
        ("Tanmay Shetty", AR, "RHB", "Medium", 68, 74),
        ("Kabir Malhotra", BOWL, "RHB", "Fast", 34, 83),
        ("Aditya Nair", BOWL, "RHB", "Medium", 36, 77),
        ("Farhan Shaikh", BOWL, "RHB", "Leg-spin", 38, 80),
        ("Nikhil Joshi", BOWL, "RHB", "Off-spin", 40, 75),
        ("Rahul Dubey", BOWL, "LHB", "Left-arm fast", 33, 76),
    ]),
    _team("delhi-dominators", "Delhi Dominators", "DEL", "Delhi", "#1E40AF", "#EF4444", [
        ("Aarav Singh", BAT, "RHB", "None", 83, 24),
        ("Yash Ahlawat", BAT, "RHB", "None", 80, 30),
        ("Zorawar Bedi", WK, "RHB", "None", 77, 18),
        ("Manav Grover", BAT, "LHB", "None", 78, 26),
        ("Iqbal Khan", BAT, "LHB", "None", 75, 20),
        ("Pranav Bisht", AR, "RHB", "Off-spin", 72, 73),
        ("Harsh Tomar", AR, "LHB", "Medium", 70, 71),
        ("Rajat Dahiya", BOWL, "RHB", "Fast", 30, 84),
        ("Vikas Panghal", BOWL, "RHB", "Medium", 32, 76),
        ("Arshad Ali", BOWL, "RHB", "Leg-spin", 36, 79),
        ("Karan Bedi", BOWL, "RHB", "Off-spin", 38, 74),
        ("Digvijay Rana", BOWL, "LHB", "Left-arm fast", 29, 78),
    ]),
    _team("bengaluru-royals", "Bengaluru Royals", "BLR", "Bengaluru", "#DC2626", "#0F172A", [
        ("Karthik Reddy", BAT, "RHB", "None", 85, 22),
        ("Anirudh Gowda", BAT, "RHB", "None", 81, 28),
        ("Suhail Ahmed", WK, "LHB", "None", 78, 20),
        ("Nikhil Prasad", BAT, "RHB", "None", 79, 24),
        ("Robin Thomas", BAT, "LHB", "None", 74, 30),
        ("Sanjay Kumar", AR, "RHB", "Off-spin", 73, 74),
        ("Arav Bhatt", AR, "RHB", "Medium", 69, 72),
        ("Praveen Hegde", BOWL, "RHB", "Fast", 28, 82),
        ("Manoj Pillai", BOWL, "RHB", "Medium", 34, 75),
        ("Zaheer Ansari", BOWL, "RHB", "Leg-spin", 36, 81),
        ("Harish Menon", BOWL, "RHB", "Off-spin", 40, 73),
        ("Sachin Bhat", BOWL, "LHB", "Left-arm fast", 30, 77),
    ]),
    _team("chennai-chargers", "Chennai Chargers", "CHE", "Chennai", "#EA580C", "#FFD166", [
        ("Murugan Iyer", BAT, "RHB", "None", 82, 26),
        ("Sekar Rajan", BAT, "RHB", "None", 80, 22),
        ("Vetri Selvan", WK, "RHB", "None", 76, 18),
        ("Anand Krishnan", BAT, "LHB", "None", 78, 28),
        ("Gopal Swamy", BAT, "RHB", "None", 75, 24),
        ("Ravi Santosh", AR, "RHB", "Off-spin", 71, 75),
        ("Dinesh Kalyan", AR, "RHB", "Medium", 70, 73),
        ("Balaji Raman", BOWL, "RHB", "Fast", 30, 81),
        ("Karthik Anand", BOWL, "RHB", "Medium", 32, 77),
        ("Ilango Muthu", BOWL, "RHB", "Leg-spin", 34, 80),
        ("Suresh Devan", BOWL, "RHB", "Off-spin", 38, 74),
        ("Vikram Chola", BOWL, "LHB", "Left-arm fast", 28, 76),
    ]),
    _team("melbourne-strikers", "Melbourne Strikers", "MEL", "Melbourne", "#059669", "#CBD5E1", [
        ("Jack Sinclair", BAT, "RHB", "None", 84, 24),
        ("Lachlan Pierce", BAT, "LHB", "None", 81, 26),
        ("Callum Reid", WK, "RHB", "None", 77, 18),
        ("Hudson Blake", BAT, "RHB", "None", 79, 22),
        ("Noah Fletcher", BAT, "LHB", "None", 74, 28),
        ("Marcus Voss", AR, "RHB", "Medium", 72, 74),
        ("Bailey Grant", AR, "LHB", "Fast", 66, 75),
        ("Toby Harding", BOWL, "RHB", "Fast", 28, 84),
        ("Ryan Ashford", BOWL, "RHB", "Medium", 34, 76),
        ("Cooper Lane", BOWL, "RHB", "Leg-spin", 36, 78),
        ("Liam McAllister", BOWL, "RHB", "Off-spin", 38, 75),
        ("Declan Cole", BOWL, "LHB", "Left-arm fast", 30, 79),
    ]),
    _team("london-lions", "London Lions", "LDN", "London", "#B91C1C", "#F8FAFC", [
        ("Oliver Hartley", BAT, "RHB", "None", 83, 26),
        ("Harry Whitmore", BAT, "LHB", "None", 80, 22),
        ("George Ellery", WK, "RHB", "None", 78, 18),
        ("Arthur Penning", BAT, "RHB", "None", 77, 24),
        ("Ben Crowe", BAT, "LHB", "None", 75, 30),
        ("Freddie Lawson", AR, "RHB", "Off-spin", 72, 73),
        ("Sam Ashcombe", AR, "RHB", "Medium", 70, 72),
        ("Harry Stonnall", BOWL, "RHB", "Fast", 30, 83),
        ("Tom Rickard", BOWL, "RHB", "Medium", 32, 75),
        ("Jamie Sutter", BOWL, "RHB", "Leg-spin", 36, 79),
        ("Will Ainsworth", BOWL, "RHB", "Off-spin", 38, 74),
        ("Charlie Woodrow", BOWL, "LHB", "Left-arm fast", 28, 78),
    ]),
    _team("karachi-falcons", "Karachi Falcons", "KAR", "Karachi", "#047857", "#F8FAFC", [
        ("Bilal Ahmed", BAT, "RHB", "None", 84, 22),
        ("Hamza Tariq", BAT, "LHB", "None", 80, 28),
        ("Usman Ghani", WK, "RHB", "None", 77, 18),
        ("Danish Raza", BAT, "RHB", "None", 79, 24),
        ("Ayaz Memon", BAT, "LHB", "None", 74, 26),
        ("Faisal Nawaz", AR, "RHB", "Leg-spin", 71, 74),
        ("Shahid Kamal", AR, "RHB", "Medium", 69, 73),
        ("Imran Yusuf", BOWL, "RHB", "Fast", 28, 85),
        ("Asif Baig", BOWL, "RHB", "Medium", 34, 77),
        ("Noman Iqbal", BOWL, "RHB", "Leg-spin", 36, 81),
        ("Zeeshan Haider", BOWL, "LHB", "Left-arm fast", 38, 76),
        ("Tariq Mahmood", BOWL, "RHB", "Off-spin", 30, 74),
    ]),
    _team("dubai-gladiators", "Dubai Gladiators", "DUB", "Dubai", "#0F766E", "#F59E0B", [
        ("Rashid Al Nuaimi", BAT, "RHB", "None", 82, 24),
        ("Omar Haddad", BAT, "LHB", "None", 79, 26),
        ("Yousuf Karim", WK, "RHB", "None", 76, 18),
        ("Fahad Al Mansoori", BAT, "RHB", "None", 78, 22),
        ("Khalid Dawood", BAT, "LHB", "None", 74, 28),
        ("Sami Farooq", AR, "RHB", "Off-spin", 72, 74),
        ("Adnan Malik", AR, "RHB", "Fast", 66, 73),
        ("Jassim Al Marri", BOWL, "RHB", "Fast", 28, 83),
        ("Walid Othman", BOWL, "RHB", "Medium", 32, 75),
        ("Riyan Aziz", BOWL, "RHB", "Leg-spin", 36, 80),
        ("Saifuddin Khan", BOWL, "RHB", "Off-spin", 38, 74),
        ("Nadir Shah", BOWL, "LHB", "Left-arm fast", 30, 77),
    ]),
]

STADIUMS_DATA: list[dict] = [
    {
        "id": "marine-drive-arena",
        "name": "Marine Drive Arena",
        "city": "Mumbai",
        "capacity": 52000,
        "pitch": "hard",
        "boundary_m": 66,
        "night": True,
        "atmosphere": 0.92,
        "unlock_cost": 0,
        "desc": "Sea breeze, true bounce and a deafening sea of blue. Boundaries flow here.",
    },
    {
        "id": "southern-cross-dome",
        "name": "Southern Cross Dome",
        "city": "Melbourne",
        "capacity": 88000,
        "pitch": "hard",
        "boundary_m": 74,
        "night": True,
        "atmosphere": 0.85,
        "unlock_cost": 0,
        "desc": "The biggest bowl in the game. Enormous square boundaries punish mistimed pulls.",
    },
    {
        "id": "crown-oval",
        "name": "Crown Oval",
        "city": "London",
        "capacity": 31000,
        "pitch": "green",
        "boundary_m": 68,
        "night": False,
        "atmosphere": 0.8,
        "unlock_cost": 0,
        "desc": "Cloud cover, a hint of grass and seam movement galore. Bowlers' paradise.",
    },
    {
        "id": "desert-palm-stadium",
        "name": "Desert Palm Stadium",
        "city": "Dubai",
        "capacity": 26000,
        "pitch": "dusty",
        "boundary_m": 70,
        "night": True,
        "atmosphere": 0.75,
        "unlock_cost": 2500,
        "desc": "Dry, gripping surface under lights. Spinners tie batters in knots.",
    },
]

DAILY_CHALLENGES: list[dict] = [
    {"id": "d-boundaries", "title": "Boundary Hunter", "description": "Score 8 or more boundaries in a single match innings.", "metric": "fours", "target": 8, "xp": 250, "coins": 150},
    {"id": "d-sixes", "title": "Into the Stands", "description": "Hit 4 sixes in one match.", "metric": "sixes", "target": 4, "xp": 300, "coins": 200},
    {"id": "d-fifty", "title": "Half Century Club", "description": "Score a fifty with any batter.", "metric": "fifty", "target": 1, "xp": 350, "coins": 250},
    {"id": "d-wickets", "title": "Demolition Job", "description": "Take 5 or more wickets in a match.", "metric": "wickets", "target": 5, "xp": 300, "coins": 200},
    {"id": "d-win", "title": " Winning Start", "description": "Win any match today.", "metric": "win", "target": 1, "xp": 200, "coins": 120},
    {"id": "d-runs", "title": "Run Machine", "description": "Score 90+ team runs in an innings.", "metric": "team_runs", "target": 90, "xp": 260, "coins": 160},
    {"id": "d-perfect", "title": "Purist", "description": "Play 15 perfectly timed shots (green timing).", "metric": "perfect_shots", "target": 15, "xp": 280, "coins": 180},
]
