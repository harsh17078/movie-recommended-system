# 🎬 CineMind AI — Movie Recommendation System

> A next-generation **Content-Based & Hybrid Movie Recommendation System** powered by **TF-IDF Vectorization**, **Weighted Feature Engineering**, and **Bayesian Rating Boost**, with a stunning **Glassmorphic Dark Web Dashboard**.

---

## 🌟 Live Demo

Open [`index.html`](index.html) directly in your browser — **no server required**!

Or serve locally:
```bash
python -m http.server 8000
# Open → http://localhost:8000
```

---

## 🚀 Key Features

### 🤖 Refined ML Recommendation Engine
| Feature | Original | Improved |
|---|---|---|
| **Vectorizer** | CountVectorizer (Bag of Words) | **TF-IDF** (7,500 features + sublinear scaling) |
| **Feature Weighting** | Equal concat — overview dominated | Genres ×3 · Director ×3 · Cast ×2 · Keywords ×2 |
| **Scoring** | Pure content similarity only | **Hybrid**: Content Similarity + IMDB Bayesian Rating |
| **Memory** | `similarity.pkl` = **184 MB** | `similarity_dict.pkl` = **~7.5 MB** (96% smaller!) |

### 🎨 Glassmorphic Web Dashboard
- 🔍 **Instant Search Autocomplete** — type any of 4,800+ movie titles
- 🎬 **Movie Spotlight Banner** — poster, tagline, director, cast, genres, overview
- 🎛️ **Engine Tuning Controls** — recommendation count (4–16), hybrid weighting slider, genre filter
- 🃏 **Recommendation Grid** — movie poster cards with similarity %, rating, genre chips
- 💬 **Movie Detail Modal** — full overview, cast, director, runtime + YouTube trailer button
- 📌 **Persistent Watchlist** — saved in browser `localStorage` (survives page refresh)
- 📊 **Analytics Section** — top genre bar chart, engine performance stats

---

## 📁 Project Structure

```
movie-recommended-system/
├── index.html                   # Web Dashboard (main entry point)
├── styles.css                   # Glassmorphic dark theme CSS
├── app.js                       # Dashboard frontend JavaScript logic
├── refine_model.py              # ML pipeline refinement script
├── generate_dashboard_data.py   # Generates dashboard_data.json
├── movie-recommender-systen.ipynb  # Original Jupyter notebook
├── movies_refined.pkl           # Enriched movie metadata (~3 MB)
├── similarity_dict.pkl          # Pre-indexed top-20 recommendations (~7.5 MB)
├── tfidf_vectorizer.pkl         # Fitted TF-IDF Vectorizer (~300 KB)
├── movie_dict.pkl               # Original movie dict (legacy)
└── README.md
```

> **Note**: Large files (`similarity.pkl` 184 MB, CSVs, `dashboard_data.json`) are excluded via `.gitignore`. Regenerate them locally using the steps below.

---

## ⚙️ Setup & Regenerate Model Artifacts

```bash
# 1. Install dependencies
pip install pandas numpy scikit-learn nltk

# 2. Place TMDB datasets in the project folder:
#    tmdb_5000_movies.csv
#    tmdb_5000_credits.csv

# 3. Run the refined ML pipeline
python refine_model.py

# 4. Generate dashboard data
python generate_dashboard_data.py

# 5. Open the dashboard
python -m http.server 8000
```

---

## 🧠 How the Recommendation Algorithm Works

```
[Movie Input]
      │
      ▼
[Feature Extraction]
  Genres (×3) + Director (×3) + Cast (×2) + Keywords (×2) + Overview (×1)
      │
      ▼
[NLTK Porter Stemming]  →  Normalize words (action/actions → action)
      │
      ▼
[TF-IDF Vectorization]  →  7,500-feature sparse matrix  (4,809 movies × 7,500 terms)
      │
      ▼
[Cosine Similarity]     →  Pre-indexed Top-20 neighbors per movie
      │
      ▼
[Hybrid Scoring]
  Score = (1 - w) × Similarity + w × Normalized_Bayesian_Rating
      │
      ▼
[Top-N Recommendations with Genre Filter]
```

---

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| **ML Engine** | Python, scikit-learn (TF-IDF), NLTK, NumPy, Pandas |
| **Dataset** | TMDB 5000 Movies & Credits (Kaggle) |
| **Frontend** | Vanilla HTML5, CSS3, JavaScript (ES6+) |
| **Styling** | Custom Glassmorphism Dark Theme, Google Fonts (Outfit) |
| **Icons** | Font Awesome 6 |
| **Poster API** | TMDB API (free, no key required for public posters) |

---

## 📸 Dashboard Preview

> **Dark glassmorphic design** with animated gradient background, frosted glass cards, smooth hover effects, interactive similarity slider, and TMDb poster integration.

---

## 📄 License

MIT License © 2026 harsh17078
