import pandas as pd
import numpy as np
import ast
import json
import os
import pickle
import sys
import time

t0 = time.time()
print("Starting Optimized Movie Recommendation Model Refinement...")

# 1. Load Data
movies_path = "tmdb_5000_movies.csv"
credits_path = "tmdb_5000_credits.csv"

if not os.path.exists(movies_path) or not os.path.exists(credits_path):
    print(f"Error: Required CSV files not found in workspace.")
    sys.exit(1)

movies = pd.read_csv(movies_path)
credits = pd.read_csv(credits_path)

print(f"Loaded {len(movies)} movies and {len(credits)} credits.")

# Merge on title
movies = movies.merge(credits, on="title")

# Select relevant columns for feature engineering + UI display
features = [
    'id', 'title', 'overview', 'genres', 'keywords', 'cast', 'crew',
    'vote_average', 'vote_count', 'popularity', 'release_date',
    'runtime', 'tagline'
]
movies = movies[features].copy()
movies.rename(columns={'id': 'movie_id'}, inplace=True)

# Clean missing values
movies['overview'] = movies['overview'].fillna('')
movies['tagline'] = movies['tagline'].fillna('')
movies['release_date'] = movies['release_date'].fillna('N/A')
movies['runtime'] = movies['runtime'].fillna(0)

# 2. Parsing Functions with Error Handling
def parse_json_field(obj, key='name', limit=None):
    if not isinstance(obj, str):
        return []
    try:
        data = ast.literal_eval(obj)
        res = [item[key] for item in data if key in item]
        if limit:
            return res[:limit]
        return res
    except Exception:
        return []

def fetch_director(obj):
    if not isinstance(obj, str):
        return []
    try:
        data = ast.literal_eval(obj)
        directors = [item['name'] for item in data if item.get('job') == 'Director']
        return directors[:2]  # Top 2 directors
    except Exception:
        return []

print("Extracting genres, keywords, cast, and crew...")
movies['genres_list'] = movies['genres'].apply(parse_json_field)
movies['keywords_list'] = movies['keywords'].apply(parse_json_field)
movies['cast_list'] = movies['cast'].apply(lambda x: parse_json_field(x, limit=5))
movies['director_list'] = movies['crew'].apply(fetch_director)

# Helper to normalize words (remove spaces so "Johnny Depp" -> "JohnnyDepp")
def clean_tokens(lst):
    return [i.replace(" ", "").replace("-", "") for i in lst]

movies['genres_clean'] = movies['genres_list'].apply(clean_tokens)
movies['keywords_clean'] = movies['keywords_list'].apply(clean_tokens)
movies['cast_clean'] = movies['cast_list'].apply(clean_tokens)
movies['director_clean'] = movies['director_list'].apply(clean_tokens)

# Overview cleaning
movies['overview_tokens'] = movies['overview'].apply(lambda x: x.lower().split())

# 3. Weighted Feature Engineering
# Repeat important fields to give them higher weights in vectorization
# Genres x 3, Director x 3, Cast x 2, Keywords x 2, Overview x 1
movies['weighted_tags'] = (
    movies['genres_clean'].apply(lambda x: x * 3) +
    movies['director_clean'].apply(lambda x: x * 3) +
    movies['cast_clean'].apply(lambda x: x * 2) +
    movies['keywords_clean'].apply(lambda x: x * 2) +
    movies['overview_tokens']
)

# Combine into string
movies['tags_string'] = movies['weighted_tags'].apply(lambda x: " ".join(x))

# Apply Stemming with NLTK or fallback
try:
    import nltk
    from nltk.stem.porter import PorterStemmer
    ps = PorterStemmer()
    def stem_text(text):
        return " ".join([ps.stem(word) for word in text.split()])
except Exception:
    def stem_text(text):
        return text

print("Stemming tags...")
movies['stemmed_tags'] = movies['tags_string'].apply(stem_text)

# 4. Bayesian Weighted Rating (IMDB Formula)
C = movies['vote_average'].mean()
m = movies['vote_count'].quantile(0.70)

def weighted_rating(x, m=m, C=C):
    v = x['vote_count']
    R = x['vote_average']
    return (v / (v + m) * R) + (m / (v + m) * C)

movies['weighted_rating'] = movies.apply(weighted_rating, axis=1)

# Extract release year
movies['release_year'] = movies['release_date'].apply(lambda x: str(x).split('-')[0] if '-' in str(x) else 'N/A')

# 5. TF-IDF Vectorization
print("Building TF-IDF Feature Matrix...")
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import linear_kernel

tfidf = TfidfVectorizer(max_features=7500, stop_words='english', sublinear_tf=True)
tfidf_matrix = tfidf.fit_transform(movies['stemmed_tags'])

print(f"TF-IDF Matrix shape: {tfidf_matrix.shape}")

# 6. Vectorized Precomputation of Top 20 Recommendations
print("Vectorized computation of top-20 pairwise similarities...")
sim_matrix = linear_kernel(tfidf_matrix, tfidf_matrix)

recommendation_dict = {}
num_movies = len(movies)

for i in range(num_movies):
    sim_scores = sim_matrix[i]
    top_indices = np.argpartition(-sim_scores, 21)[:21]
    top_indices = top_indices[np.argsort(-sim_scores[top_indices])][1:21]
    
    movie_id = int(movies.iloc[i]['movie_id'])
    rec_list = []
    for idx in top_indices:
        rec_list.append({
            'movie_id': int(movies.iloc[idx]['movie_id']),
            'title': str(movies.iloc[idx]['title']),
            'similarity_score': float(sim_scores[idx]),
            'vote_average': float(movies.iloc[idx]['vote_average']),
            'weighted_rating': float(movies.iloc[idx]['weighted_rating']),
            'release_year': str(movies.iloc[idx]['release_year']),
            'genres': movies.iloc[idx]['genres_list']
        })
    recommendation_dict[movie_id] = rec_list

print("Sample recommendation for 'Avatar':")
avatar_id = int(movies[movies['title'] == 'Avatar']['movie_id'].values[0])
for rec in recommendation_dict[avatar_id][:5]:
    print(f" - {rec['title']} (Sim: {rec['similarity_score']:.3f}, Rating: {rec['vote_average']})")

# 7. Save Refined Dataset & Lightweight Artifacts
export_movies = movies[[
    'movie_id', 'title', 'overview', 'tagline', 'release_date', 'release_year',
    'runtime', 'vote_average', 'vote_count', 'popularity', 'weighted_rating',
    'genres_list', 'keywords_list', 'cast_list', 'director_list'
]].copy()

print("Saving output files...")
with open("movies_refined.pkl", "wb") as f:
    pickle.dump(export_movies, f)

with open("similarity_dict.pkl", "wb") as f:
    pickle.dump(recommendation_dict, f)

with open("tfidf_matrix.pkl", "wb") as f:
    pickle.dump(tfidf_matrix, f)

with open("tfidf_vectorizer.pkl", "wb") as f:
    pickle.dump(tfidf, f)

print(f"Refinement complete in {time.time() - t0:.2f}s! Created movies_refined.pkl and similarity_dict.pkl.")
