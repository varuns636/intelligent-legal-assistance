"""
Lawyer recommendation scoring — Python version (Module 3).

These are the SAME rules as src/services/lawyerScoring.ts in the React frontend.
They are kept here so the future Python backend (Streamlit + SQLite) can use them
and give exactly the same scores.

    Final Score = 0.30 x Specialization + 0.25 x Location + 0.20 x Experience + 0.25 x Success Score

Every criterion is scored from 0 to 100. No machine learning — just simple rules.

Run a demo with:  python3 backend/scoring.py
"""

import math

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
    """100 same city and area, 80 same city, 50 same state, else 0."""
    if lawyer["city"] == preferred_city:
        area = preferred_area.strip().lower()
        if area != "" and lawyer["area"].lower() == area:
            return 100
        return 80
    if lawyer["state"] == preferred_state:
        return 50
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


# The same fictional sample lawyers as src/data/mockLawyers.ts
SAMPLE_LAWYERS = [
    {"name": "Adv. Meera Raghunath", "specializations": ["Property", "Civil"], "city": "Bengaluru", "area": "Whitefield", "state": "Karnataka", "experience_years": 14, "success_score": 82},
    {"name": "Adv. Arjun Shetty", "specializations": ["Criminal", "Cyber crime"], "city": "Bengaluru", "area": "Jayanagar", "state": "Karnataka", "experience_years": 9, "success_score": 76},
    {"name": "Adv. Farah Siddiqui", "specializations": ["Cyber crime", "Criminal"], "city": "Bengaluru", "area": "Koramangala", "state": "Karnataka", "experience_years": 7, "success_score": 81},
    {"name": "Adv. Kiran Hegde", "specializations": ["Criminal"], "city": "Mysuru", "area": "Saraswathipuram", "state": "Karnataka", "experience_years": 22, "success_score": 88},
    {"name": "Adv. Rohan Deshpande", "specializations": ["Consumer", "Civil"], "city": "Pune", "area": "Shivajinagar", "state": "Maharashtra", "experience_years": 11, "success_score": 74},
    {"name": "Adv. Lakshmi Narayanan", "specializations": ["Family", "Civil"], "city": "Chennai", "area": "T. Nagar", "state": "Tamil Nadu", "experience_years": 18, "success_score": 79},
    {"name": "Adv. Priya Menon", "specializations": ["Civil", "Property", "Consumer"], "city": "Bengaluru", "area": "HSR Layout", "state": "Karnataka", "experience_years": 6, "success_score": 70},
]


if __name__ == "__main__":
    # Demo: a Criminal case, preferred location Bengaluru (Jayanagar).
    category, city, state, area = "Criminal", "Bengaluru", "Karnataka", "Jayanagar"
    print(f"Case category: {category} | Preferred location: {area}, {city}\n")

    results = []
    for lawyer in SAMPLE_LAWYERS:
        score = calculate_lawyer_score(lawyer, category, city, state, area)
        results.append((lawyer["name"], score))

    # Highest final score first
    results.sort(key=lambda item: item[1]["final_score"], reverse=True)

    print(f"{'Lawyer':<25}{'Spec':>6}{'Loc':>6}{'Exp':>6}{'Succ':>6}{'Final':>8}")
    for name, s in results:
        print(f"{name:<25}{s['specialization']:>6}{s['location']:>6}{s['experience']:>6.0f}{s['success']:>6}{s['final_score']:>8}")
