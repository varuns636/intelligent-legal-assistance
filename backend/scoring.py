"""
Lawyer recommendation scoring (Module 3).

This is the only place where the scoring rules are written. The server uses them for the
Lawyer page (GET /api/lawyers/recommend) and for the lawyers suggested in the AI chat.

    Final Score = 0.30 x Specialization + 0.25 x Location + 0.20 x Experience + 0.25 x Success Score

Every criterion is scored from 0 to 100. No machine learning — just simple rules.

Run a demo with:  python3 backend/scoring.py
"""

import math

import lawyer_data

WEIGHTS = {
    "specialization": 0.30,
    "location": 0.25,
    "experience": 0.20,
    "success": 0.25,
}

FULL_EXPERIENCE_YEARS = 20  # 20 or more years = 100 points

def score_specialization(lawyer, case_category):
    """100 if it is the lawyer's main specialization, 60 if it is another one, else 0."""

    specializations = [s.lower() for s in lawyer["specializations"]]
    case_category = case_category.lower()

    if specializations[0] == case_category:
        return 100
    if case_category in specializations:
        return 60
    return 0


def score_location(lawyer, preferred_city, preferred_state, preferred_area=""):
    """100 same city and area, 80 same city, 50 nearby city, 20 same state, else 0.
    "Nearby" cities are listed in lawyer_data.NEARBY_CITIES (about 2-3 hours by road)."""
    if lawyer["city"] == preferred_city:
        area = preferred_area.strip().lower()
        if area != "" and lawyer["area"].lower() == area:
            return 100
        return 80
    if lawyer["city"] in lawyer_data.NEARBY_CITIES.get(preferred_city, []):
        return 50
    if lawyer["state"] == preferred_state:
        return 20
    return 0


def score_experience(lawyer):
    """5 points per year, up to 100 points at 20 years."""
    years = min(lawyer["experience_years"], FULL_EXPERIENCE_YEARS)
    return years / FULL_EXPERIENCE_YEARS * 100


def score_success(lawyer):
    """The lawyer's indicative track-record score (0-100). Sample data for now."""
    return lawyer["success_score"]


def round_to_one_decimal(number):
    """Rounds .5 upwards (65.25 -> 65.3), the same way JavaScript's Math.round does.
    Python's built-in round() would give 65.2 here, so we do not use it."""
    return math.floor(number * 10 + 0.5) / 10


def calculate_lawyer_score(lawyer, case_category, preferred_city, preferred_state, preferred_area=""):
    """Returns the four criterion scores and the weighted final score."""
    specialization = score_specialization(lawyer, case_category)
    location = score_location(lawyer, preferred_city, preferred_state, preferred_area)
    experience = score_experience(lawyer)
    success = score_success(lawyer)

    final_score = (
        WEIGHTS["specialization"] * specialization
        + WEIGHTS["location"] * location
        + WEIGHTS["experience"] * experience
        + WEIGHTS["success"] * success
    )

    return {
        "specialization": specialization,
        "location": location,
        "experience": experience,
        "success": success,
        "final_score": round_to_one_decimal(final_score),
    }


def recommend(lawyers, case_category, city, area="", min_experience=0, only_matching=False, limit=None):
    """Score every lawyer and return them best first, as [{"lawyer": ..., "score": ...}].

    lawyers         list of lawyer dicts (keys as in score_* above)
    min_experience  filter: hide lawyers with fewer years than this
    only_matching   filter: hide lawyers who do not handle this case category at all
    limit           return only the first N results (None = all)
    The state is taken from the lawyer data: all sample lawyers are in Karnataka for now."""
    results = []
    for lawyer in lawyers:
        if lawyer["experience_years"] < min_experience:
            continue
        score = calculate_lawyer_score(lawyer, case_category, city, lawyer_data.STATE, area)
        if only_matching and score["specialization"] == 0:
            continue
        results.append({"lawyer": lawyer, "score": score})
    # Highest final score first. If two scores are equal, the more experienced lawyer comes first.
    results.sort(key=lambda r: (r["score"]["final_score"], r["lawyer"]["experience_years"]), reverse=True)
    if limit is not None:
        results = results[:limit]
    return results


def sample_lawyers():
    """The lawyers from lawyer_data.py as dicts (used by the demo below and by db.py)."""
    return [
        {"id": row[0], "name": row[1], "specializations": row[2], "city": row[3], "area": row[4],
         "state": lawyer_data.STATE, "experience_years": row[5], "success_score": row[6]}
        for row in lawyer_data.LAWYERS
    ]


if __name__ == "__main__":
    # Demo: a Criminal case, preferred location Jayanagar, Bengaluru.
    category, city, area = "Criminal", "Bengaluru", "Jayanagar"
    print(f"Case category: {category} | Preferred location: {area}, {city}\n")

    print(f"{'Lawyer':<28}{'Spec':>6}{'Loc':>6}{'Exp':>6}{'Succ':>6}{'Final':>8}")
    for result in recommend(sample_lawyers(), category, city, area, limit=10):
        name, s = result["lawyer"]["name"], result["score"]
        print(f"{name:<28}{s['specialization']:>6}{s['location']:>6}{s['experience']:>6.0f}{s['success']:>6}{s['final_score']:>8}")
