"""
lawyer_data.py — the sample data for Module 3 (Lawyer Recommendation).

This is the ONE place where the lawyers, the case categories and the cities are written.
  - db.py copies LAWYERS into the SQLite "lawyers" table every time the server starts.
  - server.py sends CASE_CATEGORIES and CITIES to the Lawyer page (GET /api/lawyers/options).
  - ai_explainer.py uses CITY_ALIASES to find the city in a document or question.

All lawyers are FICTIONAL. For now they are all in Karnataka.
The first specialization in each list is the lawyer's MAIN one.
success_score (0-100) is a made-up sample track-record score.
"""

STATE = "Karnataka"

# The kinds of case a user can choose (also called "branches" of law).
CASE_CATEGORIES = [
    "Criminal",
    "Cyber crime",
    "Civil",
    "Property",
    "Family",
    "Consumer",
    "Labour",
    "Tax",
    "Corporate",
    "Motor accident",
]

# Karnataka cities and the areas inside each one (used for the area dropdown).
CITIES = {
    "Bengaluru": ["Jayanagar", "Koramangala", "Indiranagar", "Whitefield", "HSR Layout", "Malleshwaram",
                  "Rajajinagar", "Basavanagudi", "JP Nagar", "Yelahanka", "Hebbal", "Electronic City"],
    "Mysuru": ["Saraswathipuram", "Vijayanagar", "Kuvempunagar", "Gokulam"],
    "Mangaluru": ["Hampankatta", "Kadri", "Bejai"],
    "Hubballi-Dharwad": ["Vidyanagar", "Keshwapur", "Dharwad Saptapur"],
    "Belagavi": ["Tilakwadi", "Camp", "Shahapur"],
    "Kalaburagi": ["Station Road", "Jewargi Colony"],
    "Davanagere": ["PJ Extension", "Vidyanagar"],
    "Shivamogga": ["Gandhi Bazaar", "Vinoba Nagar"],
}

# Cities close to each other (about 2-3 hours by road). A lawyer in a nearby city gets
# more location points than one far away in the same state (see scoring.score_location).
NEARBY_CITIES = {
    "Bengaluru": ["Mysuru"],
    "Mysuru": ["Bengaluru", "Mangaluru"],
    "Mangaluru": ["Mysuru", "Shivamogga"],
    "Hubballi-Dharwad": ["Belagavi", "Davanagere"],
    "Belagavi": ["Hubballi-Dharwad"],
    "Kalaburagi": [],
    "Davanagere": ["Shivamogga", "Hubballi-Dharwad"],
    "Shivamogga": ["Davanagere", "Mangaluru"],
}

# Other spellings people use for each city. Used to find the city in a question or a document.
# Lower case, so the search can ignore capital letters.
CITY_ALIASES = {
    "Bengaluru": ["bengaluru", "bangalore", "banglore", "bengalore", "blr"],
    "Mysuru": ["mysuru", "mysore"],
    "Mangaluru": ["mangaluru", "mangalore"],
    "Hubballi-Dharwad": ["hubballi", "hubli", "dharwad"],
    "Belagavi": ["belagavi", "belgaum"],
    "Kalaburagi": ["kalaburagi", "gulbarga"],
    "Davanagere": ["davanagere", "davangere"],
    "Shivamogga": ["shivamogga", "shimoga"],
}

# (id, name, specializations, city, area, experience_years, success_score)
LAWYERS = [
    # ---- Bengaluru ----
    ("law-01", "Adv. Arjun Shetty", ["Criminal", "Cyber crime"], "Bengaluru", "Jayanagar", 9, 76),
    ("law-02", "Adv. Farah Siddiqui", ["Cyber crime", "Criminal"], "Bengaluru", "Koramangala", 7, 81),
    ("law-03", "Adv. Meera Raghunath", ["Property", "Civil"], "Bengaluru", "Whitefield", 14, 82),
    ("law-04", "Adv. Priya Menon", ["Civil", "Property", "Consumer"], "Bengaluru", "HSR Layout", 6, 70),
    ("law-05", "Adv. Suresh Gowda", ["Criminal"], "Bengaluru", "Basavanagudi", 25, 90),
    ("law-06", "Adv. Nandini Rao", ["Family", "Civil"], "Bengaluru", "Malleshwaram", 16, 84),
    ("law-07", "Adv. Vikram Kulkarni", ["Corporate", "Tax"], "Bengaluru", "Indiranagar", 12, 79),
    ("law-08", "Adv. Ayesha Khan", ["Consumer", "Civil"], "Bengaluru", "JP Nagar", 8, 77),
    ("law-09", "Adv. Manjunath Reddy", ["Motor accident", "Civil"], "Bengaluru", "Rajajinagar", 19, 83),
    ("law-10", "Adv. Deepa Iyer", ["Labour", "Corporate"], "Bengaluru", "Electronic City", 11, 75),
    ("law-11", "Adv. Rahul Bhat", ["Cyber crime", "Corporate"], "Bengaluru", "Whitefield", 5, 72),
    ("law-12", "Adv. Kavitha Srinivas", ["Tax", "Corporate"], "Bengaluru", "Koramangala", 20, 86),
    ("law-13", "Adv. Imran Pasha", ["Criminal", "Family"], "Bengaluru", "Yelahanka", 13, 78),
    ("law-14", "Adv. Shruthi Narayan", ["Property", "Family"], "Bengaluru", "Hebbal", 10, 80),
    # ---- Mysuru ----
    ("law-15", "Adv. Kiran Hegde", ["Criminal"], "Mysuru", "Saraswathipuram", 22, 88),
    ("law-16", "Adv. Lakshmi Devaraj", ["Family", "Civil"], "Mysuru", "Kuvempunagar", 17, 81),
    ("law-17", "Adv. Prakash Urs", ["Property", "Civil"], "Mysuru", "Vijayanagar", 24, 85),
    ("law-18", "Adv. Sneha Gopal", ["Consumer", "Cyber crime"], "Mysuru", "Gokulam", 6, 71),
    # ---- Mangaluru ----
    ("law-19", "Adv. Ronald D'Souza", ["Criminal", "Motor accident"], "Mangaluru", "Hampankatta", 18, 84),
    ("law-20", "Adv. Fathima Beary", ["Family", "Consumer"], "Mangaluru", "Kadri", 9, 76),
    ("law-21", "Adv. Ganesh Kamath", ["Tax", "Corporate"], "Mangaluru", "Bejai", 15, 80),
    # ---- Hubballi-Dharwad ----
    ("law-22", "Adv. Basavaraj Patil", ["Criminal", "Civil"], "Hubballi-Dharwad", "Vidyanagar", 21, 86),
    ("law-23", "Adv. Savita Joshi", ["Labour", "Civil"], "Hubballi-Dharwad", "Keshwapur", 12, 77),
    ("law-24", "Adv. Mahesh Hiremath", ["Property", "Motor accident"], "Hubballi-Dharwad", "Dharwad Saptapur", 8, 73),
    # ---- Belagavi ----
    ("law-25", "Adv. Sachin Desai", ["Criminal", "Cyber crime"], "Belagavi", "Tilakwadi", 10, 78),
    ("law-26", "Adv. Anjali Kadam", ["Family", "Property"], "Belagavi", "Camp", 14, 82),
    # ---- Kalaburagi ----
    ("law-27", "Adv. Mallikarjun Biradar", ["Criminal", "Labour"], "Kalaburagi", "Station Road", 23, 85),
    ("law-28", "Adv. Rukhsana Begum", ["Family", "Civil"], "Kalaburagi", "Jewargi Colony", 7, 74),
    # ---- Davanagere ----
    ("law-29", "Adv. Chandrashekar Angadi", ["Civil", "Property"], "Davanagere", "PJ Extension", 16, 79),
    ("law-30", "Adv. Pooja Shanbhag", ["Consumer", "Motor accident"], "Davanagere", "Vidyanagar", 5, 70),
    # ---- Shivamogga ----
    ("law-31", "Adv. Raghavendra Bhat", ["Criminal", "Property"], "Shivamogga", "Gandhi Bazaar", 19, 83),
    ("law-32", "Adv. Usha Naik", ["Labour", "Consumer"], "Shivamogga", "Vinoba Nagar", 11, 75),
]
