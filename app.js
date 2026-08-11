/**
 * CineMind AI - Web Dashboard Frontend Logic
 */

let appData = null;
let currentMovie = null;
let watchlist = JSON.parse(localStorage.getItem('cinemind_watchlist') || '[]');

// DOM Elements
const searchInput = document.getElementById('movie-search');
const autocompleteBox = document.getElementById('autocomplete-results');
const clearSearchBtn = document.getElementById('clear-search');
const recsGrid = document.getElementById('recommendations-grid');
const numRecsSelect = document.getElementById('num-recs-select');
const hybridSlider = document.getElementById('hybrid-slider');
const sliderLabel = document.getElementById('slider-label');
const genreSelect = document.getElementById('genre-filter');
const resultsBadge = document.getElementById('results-count-badge');
const watchlistGrid = document.getElementById('watchlist-grid');
const watchlistCountSpan = document.getElementById('watchlist-count');

// Modal Elements
const modal = document.getElementById('movie-modal');
const closeModalBtn = document.getElementById('close-modal');

// Poster Fetch Helper with TMDb fallback
async function getPosterUrl(movieId, title) {
    try {
        const res = await fetch(`https://api.themoviedb.org/3/movie/${movieId}?api_key=8265a91d24e508d3545f18463a642327`);
        if (res.ok) {
            const data = await res.json();
            if (data.poster_path) {
                return `https://image.tmdb.org/t/p/w500${data.poster_path}`;
            }
        }
    } catch (e) {}
    
    // Fallback poster
    const encodedTitle = encodeURIComponent(title);
    return `https://placehold.co/500x750/1e1b3a/ec4899?text=${encodedTitle}`;
}

// Fetch App Data
async function initApp() {
    try {
        const res = await fetch('dashboard_data.json');
        if (!res.ok) throw new Error("Data not generated yet");
        appData = await res.json();
        
        populateGenreDropdown();
        renderAnalyticsChart();
        
        // Default to Avatar or first movie
        const defaultMovie = appData.movies.find(m => m.title === "Avatar") || appData.movies[0];
        selectMovie(defaultMovie);
        updateWatchlistUI();
    } catch (err) {
        console.warn("Could not load dashboard_data.json:", err);
        recsGrid.innerHTML = `<p class="empty-msg">Data file 'dashboard_data.json' is generating... Please run <code>python refine_model.py && python generate_dashboard_data.py</code></p>`;
    }
}

// Populate Genre Dropdown
function populateGenreDropdown() {
    if (!appData || !appData.genres) return;
    genreSelect.innerHTML = '<option value="ALL">All Genres</option>';
    appData.genres.forEach(g => {
        const opt = document.createElement('option');
        opt.value = g;
        opt.textContent = g;
        genreSelect.appendChild(opt);
    });
}

// Select & Display Current Movie
function selectMovie(movie) {
    currentMovie = movie;
    searchInput.value = movie.title;
    autocompleteBox.style.display = 'none';
    clearSearchBtn.style.display = 'block';

    // Banner Details
    document.getElementById('selected-title').textContent = movie.title;
    document.getElementById('selected-tagline').textContent = movie.tagline ? `"${movie.tagline}"` : '';
    document.getElementById('selected-year').textContent = movie.release_year;
    document.getElementById('selected-rating').innerHTML = `<i class="fa-solid fa-star"></i> ${movie.vote_average.toFixed(1)}`;
    document.getElementById('selected-runtime').innerHTML = `<i class="fa-solid fa-clock"></i> ${movie.runtime} min`;
    document.getElementById('selected-director').textContent = movie.director.join(', ') || 'N/A';
    document.getElementById('selected-cast').textContent = movie.cast.join(', ') || 'N/A';
    document.getElementById('selected-overview').textContent = movie.overview;

    // Genres Tags
    const genreSpan = document.getElementById('selected-genres');
    genreSpan.innerHTML = movie.genres.map(g => `<span class="genre-chip">${g}</span>`).join('');

    // Fetch poster
    const posterImg = document.getElementById('selected-poster');
    getPosterUrl(movie.id, movie.title).then(url => posterImg.src = url);

    renderRecommendations();
}

// Render Recommendations Grid
function renderRecommendations() {
    if (!appData || !currentMovie) return;

    const numRecs = parseInt(numRecsSelect.value);
    const weight = parseFloat(hybridSlider.value);
    const selectedGenre = genreSelect.value;

    // Update Slider Text
    const simPct = Math.round((1 - weight) * 100);
    const ratePct = Math.round(weight * 100);
    sliderLabel.textContent = `Content Match (${simPct}%) + Rating (${ratePct}%)`;

    // Fetch raw recommendations
    const rawRecs = appData.recommendations[currentMovie.id] || [];

    // Map to movie objects & compute hybrid score
    let processed = rawRecs.map(rec => {
        const movieObj = appData.movies.find(m => m.id === rec.movie_id) || {};
        const normRating = (rec.vote_average - 4.0) / 6.0; // scale 4-10 to 0-1
        const hybridScore = (1.0 - weight) * rec.similarity_score + weight * normRating;
        
        return {
            ...rec,
            ...movieObj,
            hybrid_score: hybridScore
        };
    });

    // Apply Genre Filter
    if (selectedGenre !== 'ALL') {
        processed = processed.filter(m => m.genres && m.genres.includes(selectedGenre));
    }

    // Sort by hybrid score
    processed.sort((a, b) => b.hybrid_score - a.hybrid_score);
    processed = processed.slice(0, numRecs);

    resultsBadge.textContent = `Showing ${processed.length} matches`;
    recsGrid.innerHTML = '';

    if (processed.length === 0) {
        recsGrid.innerHTML = `<p class="empty-msg">No recommendations found matching selected filters.</p>`;
        return;
    }

    processed.forEach(m => {
        const card = document.createElement('div');
        card.className = 'card';
        const matchPct = Math.round(m.similarity_score * 100);

        card.innerHTML = `
            <div class="card-poster-wrapper">
                <img src="https://placehold.co/500x750/1e1b3a/ec4899?text=${encodeURIComponent(m.title)}" data-id="${m.id}" data-title="${encodeURIComponent(m.title)}" class="card-poster dynamic-poster" alt="${m.title}">
                <div class="card-badges">
                    <span class="badge badge-sim">${matchPct}% Match</span>
                    <span class="badge badge-star"><i class="fa-solid fa-star"></i> ${m.vote_average}</span>
                </div>
            </div>
            <div class="card-body">
                <div class="card-title">${m.title}</div>
                <div class="card-meta">${m.release_year} • ${m.genres ? m.genres.slice(0, 2).join(', ') : ''}</div>
                <div class="card-actions">
                    <button class="btn btn-primary btn-sm details-btn" data-id="${m.id}"><i class="fa-solid fa-circle-info"></i> Details</button>
                    <button class="btn btn-secondary btn-sm add-watchlist-btn" data-id="${m.id}"><i class="fa-solid fa-plus"></i> Watchlist</button>
                </div>
            </div>
        `;

        recsGrid.appendChild(card);

        // Fetch poster asynchronously
        getPosterUrl(m.id, m.title).then(url => {
            const imgEl = card.querySelector('.card-poster');
            if (imgEl) imgEl.src = url;
        });
    });

    // Attach button listeners
    document.querySelectorAll('.details-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const mId = parseInt(e.currentTarget.dataset.id);
            const mObj = appData.movies.find(m => m.id === mId);
            if (mObj) openModal(mObj);
        });
    });

    document.querySelectorAll('.add-watchlist-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const mId = parseInt(e.currentTarget.dataset.id);
            addToWatchlist(mId);
        });
    });
}

// Autocomplete Search Handler
searchInput.addEventListener('input', (e) => {
    const query = e.target.value.toLowerCase().trim();
    if (!query || !appData) {
        autocompleteBox.style.display = 'none';
        clearSearchBtn.style.display = 'none';
        return;
    }

    clearSearchBtn.style.display = 'block';
    const matches = appData.movies
        .filter(m => m.title.toLowerCase().includes(query))
        .slice(0, 8);

    if (matches.length === 0) {
        autocompleteBox.style.display = 'none';
        return;
    }

    autocompleteBox.innerHTML = matches.map(m => `
        <div class="autocomplete-item" data-id="${m.id}">
            <span class="autocomplete-title">${m.title}</span>
            <span class="autocomplete-year">${m.release_year}</span>
        </div>
    `).join('');

    autocompleteBox.style.display = 'block';

    document.querySelectorAll('.autocomplete-item').forEach(item => {
        item.addEventListener('click', (ev) => {
            const mId = parseInt(ev.currentTarget.dataset.id);
            const selected = appData.movies.find(m => m.id === mId);
            if (selected) selectMovie(selected);
        });
    });
});

clearSearchBtn.addEventListener('click', () => {
    searchInput.value = '';
    autocompleteBox.style.display = 'none';
    clearSearchBtn.style.display = 'none';
    searchInput.focus();
});

// Event Listeners for Controls
numRecsSelect.addEventListener('change', renderRecommendations);
hybridSlider.addEventListener('input', renderRecommendations);
genreSelect.addEventListener('change', renderRecommendations);

// Watchlist Logic
function addToWatchlist(movieId) {
    if (!watchlist.includes(movieId)) {
        watchlist.push(movieId);
        localStorage.setItem('cinemind_watchlist', JSON.stringify(watchlist));
        updateWatchlistUI();
    }
}

function removeFromWatchlist(movieId) {
    watchlist = watchlist.filter(id => id !== movieId);
    localStorage.setItem('cinemind_watchlist', JSON.stringify(watchlist));
    updateWatchlistUI();
}

function updateWatchlistUI() {
    watchlistCountSpan.textContent = watchlist.length;
    if (!appData) return;

    if (watchlist.length === 0) {
        watchlistGrid.innerHTML = `<p class="empty-msg">Your watchlist is currently empty. Click <i class="fa-solid fa-plus"></i> on any movie card to add!</p>`;
        return;
    }

    watchlistGrid.innerHTML = '';
    watchlist.forEach(mId => {
        const m = appData.movies.find(item => item.id === mId);
        if (!m) return;

        const card = document.createElement('div');
        card.className = 'card';
        card.innerHTML = `
            <div class="card-poster-wrapper">
                <img src="https://placehold.co/500x750/1e1b3a/ec4899?text=${encodeURIComponent(m.title)}" class="card-poster wl-poster" alt="${m.title}">
                <div class="card-badges">
                    <span class="badge badge-star"><i class="fa-solid fa-star"></i> ${m.vote_average}</span>
                </div>
            </div>
            <div class="card-body">
                <div class="card-title">${m.title}</div>
                <div class="card-meta">${m.release_year}</div>
                <button class="btn btn-secondary btn-sm rem-wl-btn" data-id="${m.id}"><i class="fa-solid fa-trash"></i> Remove</button>
            </div>
        `;
        watchlistGrid.appendChild(card);

        getPosterUrl(m.id, m.title).then(url => {
            const imgEl = card.querySelector('.wl-poster');
            if (imgEl) imgEl.src = url;
        });
    });

    document.querySelectorAll('.rem-wl-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const mId = parseInt(e.currentTarget.dataset.id);
            removeFromWatchlist(mId);
        });
    });
}

document.getElementById('clear-watchlist-btn').addEventListener('click', () => {
    watchlist = [];
    localStorage.setItem('cinemind_watchlist', JSON.stringify([]));
    updateWatchlistUI();
});

// Modal Dialog Handlers
function openModal(movie) {
    document.getElementById('modal-title').textContent = movie.title;
    document.getElementById('modal-tagline').textContent = movie.tagline ? `"${movie.tagline}"` : '';
    document.getElementById('modal-year').textContent = movie.release_year;
    document.getElementById('modal-rating').innerHTML = `<i class="fa-solid fa-star"></i> ${movie.vote_average}`;
    document.getElementById('modal-runtime').innerHTML = `<i class="fa-solid fa-clock"></i> ${movie.runtime} min`;
    document.getElementById('modal-director').textContent = movie.director.join(', ') || 'N/A';
    document.getElementById('modal-cast').textContent = movie.cast.join(', ') || 'N/A';
    document.getElementById('modal-overview').textContent = movie.overview;

    const ytQuery = encodeURIComponent(`${movie.title} ${movie.release_year} trailer`);
    document.getElementById('modal-trailer-link').href = `https://www.youtube.com/results?search_query=${ytQuery}`;

    getPosterUrl(movie.id, movie.title).then(url => {
        document.getElementById('modal-poster').src = url;
    });

    const modalAddBtn = document.getElementById('modal-add-watchlist');
    modalAddBtn.onclick = () => addToWatchlist(movie.id);

    modal.style.display = 'flex';
}

closeModalBtn.addEventListener('click', () => modal.style.display = 'none');
window.addEventListener('click', (e) => { if (e.target === modal) modal.style.display = 'none'; });

// Analytics Chart
function renderAnalyticsChart() {
    if (!appData || !appData.movies) return;
    const genreCounts = {};
    appData.movies.forEach(m => {
        if (m.genres) {
            m.genres.forEach(g => {
                genreCounts[g] = (genreCounts[g] || 0) + 1;
            });
        }
    });

    const sortedGenres = Object.entries(genreCounts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8);

    const maxCount = sortedGenres[0][1];
    const chartContainer = document.getElementById('genre-chart');

    chartContainer.innerHTML = sortedGenres.map(([g, count]) => {
        const pct = Math.round((count / maxCount) * 100);
        return `
            <div class="genre-bar-item">
                <div class="genre-bar-header">
                    <span>${g}</span>
                    <span>${count} movies</span>
                </div>
                <div class="genre-bar-bg">
                    <div class="genre-bar-fill" style="width: ${pct}%"></div>
                </div>
            </div>
        `;
    }).join('');
}

// Run Initialization on Load
document.addEventListener('DOMContentLoaded', initApp);
