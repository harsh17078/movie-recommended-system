import pickle
import json
import os

def export_json_data():
    if not os.path.exists("movies_refined.pkl") or not os.path.exists("similarity_dict.pkl"):
        print("Refined pickle files not found yet.")
        return
        
    print("Loading refined pickles...")
    with open("movies_refined.pkl", "rb") as f:
        movies_df = pickle.load(f)
    with open("similarity_dict.pkl", "rb") as f:
        sim_dict = pickle.load(f)
        
    movies_list = []
    all_genres = set()
    
    for idx, row in movies_df.iterrows():
        m_id = int(row['movie_id'])
        g_list = row['genres_list'] if isinstance(row['genres_list'], list) else []
        for g in g_list:
            all_genres.add(g)
            
        movies_list.append({
            'id': m_id,
            'title': str(row['title']),
            'overview': str(row['overview']),
            'tagline': str(row['tagline']),
            'release_year': str(row['release_year']),
            'runtime': int(row['runtime']) if pd.notnull(row['runtime']) else 0,
            'vote_average': float(row['vote_average']),
            'vote_count': int(row['vote_count']),
            'popularity': float(row['popularity']),
            'weighted_rating': float(row['weighted_rating']),
            'genres': g_list,
            'cast': row['cast_list'] if isinstance(row['cast_list'], list) else [],
            'director': row['director_list'] if isinstance(row['director_list'], list) else []
        })
        
    # Stats
    stats = {
        'total_movies': len(movies_list),
        'total_genres': len(all_genres),
        'avg_rating': round(sum(m['vote_average'] for m in movies_list) / len(movies_list), 2)
    }
    
    output = {
        'stats': stats,
        'genres': sorted(list(all_genres)),
        'movies': movies_list,
        'recommendations': sim_dict
    }
    
    print("Writing dashboard_data.json...")
    with open("dashboard_data.json", "w", encoding="utf-8") as f:
        json.dump(output, f, ensure_ascii=False)
        
    print(f"Exported dashboard_data.json successfully! ({os.path.getsize('dashboard_data.json') / 1024 / 1024:.2f} MB)")

if __name__ == "__main__":
    import pandas as pd
    export_json_data()
