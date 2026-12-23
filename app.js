/* NOVOCAIN V2 — new homepage data layer */
"use strict";

const SUPABASE_URL = "https://vaumdktlszqixblbwjwk.supabase.co";
const SUPABASE_KEY = "sb_publishable_ul-gAJnsFwWsvdvXJivOVw_jcXSXV0b";
const supabaseClient = window.supabase?.createClient(SUPABASE_URL, SUPABASE_KEY) || null;

// Public client-side API credentials are restricted to the project's allowed origins.
const TMDB_API_KEY = "5af5ae6da10c3cff535fe12354b16cb8";
const ANILIST_API = "https://graphql.anilist.co";
const TMDB_API = "https://api.themoviedb.org/3";
const TMDB_IMAGE = "https://image.tmdb.org/t/p/w500";
const state = { all: [], homeAll: [], movies: [], search: "", filter: "all", catalog: new Map() };

const $ = (selector) => document.querySelector(selector);
const escapeHTML = (value = "") => String(value).replace(/[&<>"']/g, (char) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[char]));

function notify(message) {
  const toast = $("#toast");
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add("show");
  window.clearTimeout(notify.timer);
  notify.timer = window.setTimeout(() => toast.classList.remove("show"), 2400);
}

function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = theme === "dark" ? "#100b18" : "#f8f6fc";
  try { localStorage.setItem("novocain-theme", theme); } catch (_) {}
}

function initTheme() {
  let saved = "dark";
  try { saved = localStorage.getItem("novocain-theme") || "dark"; } catch (_) {}
  setTheme(saved === "light" ? "light" : "dark");
  $("#themeToggle")?.addEventListener("click", () => {
    setTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark");
  });
}

async function aniList(query, variables = {}) {
  const response = await fetch(ANILIST_API, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ query, variables })
  });
  if (!response.ok) throw new Error("AniList request failed");
  const payload = await response.json();
  if (payload.errors?.length) throw new Error(payload.errors[0].message);
  return payload.data;
}

const mediaFields = `
  id idMal title { romaji english native }
  description(asHtml: false) coverImage { extraLarge large }
  bannerImage averageScore popularity episodes seasonYear format genres
  startDate { year }
`;

async function getAniList({ sort = "POPULARITY_DESC", search = "", perPage = 24, format } = {}) {
  const query = `query ($page: Int, $perPage: Int, $sort: [MediaSort], $search: String, $format: MediaFormat) {
    Page(page: $page, perPage: $perPage) {
      media(type: ANIME, isAdult: false, sort: $sort, search: $search, format: $format) {
        ${mediaFields}
      }
    }
  }`;
  const variables = { page: 1, perPage, sort: [sort] };
  if (search) variables.search = search;
  if (format) variables.format = format;
  const data = await aniList(query, variables);
  return data.Page.media.map(item => ({
    id: `ani-${item.id}`, source: "AniList", title: item.title.english || item.title.romaji || item.title.native || "Untitled anime",
    image: item.coverImage.extraLarge || item.coverImage.large || "",
    banner: item.bannerImage || item.coverImage.extraLarge || "",
    score: item.averageScore || 0, year: item.seasonYear || item.startDate.year || "",
    format: item.format || "ANIME", episodes: item.episodes || "",
    description: (item.description || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim(),
    genres: item.genres || [], popularity: item.popularity || 0, externalId: item.id
  }));
}

async function getTMDB({ search = "", type = "movie", page = 1 } = {}) {
  if (!TMDB_API_KEY) return [];
  const endpoint = search ? `/search/${type}` : `/discover/${type}`;
  const url = new URL(TMDB_API + endpoint);
  url.searchParams.set("api_key", TMDB_API_KEY);
  url.searchParams.set("page", String(page));
  if (search) url.searchParams.set("query", search);
  else {
    url.searchParams.set("with_genres", "16");
    url.searchParams.set("with_original_language", "ja");
    url.searchParams.set("sort_by", "vote_average.desc");
    url.searchParams.set("vote_count.gte", "30");
  }
  const response = await fetch(url);
  if (!response.ok) throw new Error("TMDB request failed");
  const payload = await response.json();
  return (payload.results || []).filter(item => item.poster_path).map(item => ({
    id: `tmdb-${type}-${item.id}`, source: "TMDB",
    title: item.title || item.name || item.original_title || item.original_name || "Untitled",
    image: TMDB_IMAGE + item.poster_path,
    banner: item.backdrop_path ? "https://image.tmdb.org/t/p/w1280" + item.backdrop_path : TMDB_IMAGE + item.poster_path,
    score: Math.round((item.vote_average || 0) * 10), year: (item.release_date || item.first_air_date || "").slice(0, 4),
    format: type === "movie" ? "MOVIE" : "TV", description: item.overview || "",
    genres: ["Animation"], popularity: item.popularity || 0, externalId: item.id
  }));
}

function cardMarkup(anime, extraClass = "", index = 99) {
  state.catalog.set(anime.id, anime);
  const title = escapeHTML(anime.title);
  const score = anime.score ? `<span class="score-badge"><i data-lucide="star"></i>${Math.round(anime.score)}%</span>` : "";
  const meta = [anime.year, anime.format === "MOVIE" ? "Movie" : "Series"].filter(Boolean).join(" · ");
  return `<article class="anime-card ${extraClass}" title="${title}" data-anime-id="${escapeHTML(anime.id)}" tabindex="0" role="button" aria-label="View details for ${title}">
    <div class="poster-wrap"><img src="${escapeHTML(anime.image)}" alt="${title} poster" loading="${index < 6 ? "eager" : "lazy"}" decoding="async" ${index < 4 ? 'fetchpriority="high"' : ""} referrerpolicy="no-referrer">${score}</div>
    <div class="card-info"><h3>${title}</h3><p>${escapeHTML(meta || "Anime")}</p></div>
  </article>`;
}


function openAnimeDetails(anime) {
  if (!anime) return;
  const modal = $("#animeDialog");
  const content = $("#animeDialogContent");
  if (!modal || !content) return;
  const genres = (anime.genres || []).slice(0, 5);
  const description = anime.description || "No synopsis is available for this title yet.";
  const meta = [
    anime.year ? String(anime.year) : "",
    anime.format === "MOVIE" ? "Movie" : "Series",
    anime.episodes ? `${anime.episodes} episodes` : ""
  ].filter(Boolean);
  content.innerHTML = `
    <div class="detail-art" style="background-image:linear-gradient(0deg,rgba(12,8,18,.94),rgba(12,8,18,.08)),url('${escapeHTML(anime.banner || anime.image)}')"></div>
    <div class="detail-body">
      <div class="detail-eyebrow">${escapeHTML(anime.source || "Anime catalogue")} · TITLE DETAILS</div>
      <h2 id="animeDialogTitle">${escapeHTML(anime.title)}</h2>
      <div class="detail-meta">${meta.map(item => `<span>${escapeHTML(item)}</span>`).join("")}
        ${anime.score ? `<span class="detail-score"><i data-lucide="star"></i> ${Math.round(anime.score)}% score</span>` : ""}
      </div>
      ${genres.length ? `<div class="detail-genres">${genres.map(genre => `<span>${escapeHTML(genre)}</span>`).join("")}</div>` : ""}
      <p class="detail-description">${escapeHTML(description)}</p>
    </div>`;
  modal.hidden = false;
  document.body.classList.add("dialog-open");
  $("#animeDialogClose")?.focus();
  drawIcons();
}

function closeAnimeDetails() {
  const modal = $("#animeDialog");
  if (!modal) return;
  modal.hidden = true;
  document.body.classList.remove("dialog-open");
}

function drawIcons() {
  if (window.lucide) window.lucide.createIcons();
}

function renderHero(anime) {
  if (!anime) return;
  const art = $("#heroArt");
  art.style.backgroundImage = `url("${anime.banner || anime.image}")`;
  art.querySelector(".hero-art-placeholder")?.remove();
  $("#heroCaption").innerHTML = `<span class="hero-kicker">FEATURED DISCOVERY · ${anime.score ? Math.round(anime.score) + "% SCORE" : "TRENDING NOW"}</span><strong>${escapeHTML(anime.title)}</strong>`;
}

function renderTopRated(items) {
  $("#topRatedGrid").innerHTML = items.map((item, index) => cardMarkup(item, "", index)).join("");
  drawIcons();
}

function renderDiscover(items) {
  const visible = items.filter(item => state.filter === "all" ||
    (state.filter === "movie" ? item.format === "MOVIE" : item.format !== "MOVIE"));
  $("#discoverGrid").innerHTML = visible.length
    ? visible.slice(0, 24).map((item, index) => cardMarkup(item, "", index)).join("")
    : '<div class="loading-card">No matches found. Try another title or filter.</div>';
  $("#resultsMessage").textContent = state.search ? `${visible.length} results for “${state.search}”` : "";
  drawIcons();
}

function renderMovies(items) {
  $("#movieGrid").innerHTML = items.slice(0, 4).map((item, index) => cardMarkup(item, "", index)).join("") ||
    '<div class="loading-card">Anime movie recommendations are unavailable right now.</div>';
}

async function loadHome() {
  // Render the first catalogue as soon as it arrives; enrich the page afterwards.
  const [popularResult, moviesResult, seriesResult] = await Promise.allSettled([
    getAniList({ sort: "POPULARITY_DESC", perPage: 24 }),
    getTMDB({ type: "movie" }),
    getTMDB({ type: "tv" })
  ]);
  const popular = popularResult.status === "fulfilled" ? popularResult.value : [];
  const tmdbMovies = moviesResult.status === "fulfilled" ? moviesResult.value : [];
  const tmdbSeries = seriesResult.status === "fulfilled" ? seriesResult.value : [];

  if (popular.length) {
    state.homeAll = [...popular, ...tmdbSeries, ...tmdbMovies];
    renderHero(popular[0]);
    renderDiscover(state.homeAll);
  } else {
    console.warn("AniList popular catalogue unavailable:", popularResult.reason);
    state.homeAll = [...tmdbSeries, ...tmdbMovies];
    if (state.homeAll.length) renderDiscover(state.homeAll);
  }

  state.all = state.homeAll;
  state.movies = [...tmdbMovies].sort((a, b) => b.score - a.score);
  renderMovies(state.movies);

  // Top-rated is independent: a failure here must not blank the rest of the page.
  try {
    const topRated = await getAniList({ sort: "SCORE_DESC", perPage: 18 });
    renderTopRated(topRated.length ? topRated : popular.slice().sort((a, b) => b.score - a.score));
  } catch (error) {
    console.warn("Top-rated feed unavailable; using popular titles:", error);
    renderTopRated(popular.slice().sort((a, b) => b.score - a.score));
  }

  if (!state.homeAll.length) {
    $("#topRatedGrid").innerHTML = '<div class="loading-card">Anime catalogue temporarily unavailable. Please try again shortly.</div>';
    $("#discoverGrid").innerHTML = '<div class="loading-card">Could not load anime. Check your connection and refresh.</div>';
    notify("Anime sources are temporarily unavailable.");
  }
}

async function searchAnime(term) {
  state.search = term.trim();
  if (!state.search) {
    state.all = state.homeAll;
    renderDiscover(state.homeAll);
    return;
  }
  $("#discoverGrid").innerHTML = '<div class="loading-card">Searching anime databases...</div>';
  try {
    const [aniResults, tmdbMovies, tmdbSeries] = await Promise.all([
      getAniList({ search: state.search, perPage: 18 }),
      getTMDB({ search: state.search, type: "movie" }).catch(() => []),
      getTMDB({ search: state.search, type: "tv" }).catch(() => [])
    ]);
    const merged = [...aniResults, ...tmdbMovies, ...tmdbSeries];
    const seen = new Set();
    const unique = merged.filter(item => {
      const key = item.title.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key); return true;
    });
    state.all = unique;
    renderDiscover(unique);
    $("#discover").scrollIntoView({ behavior: "auto", block: "start" });
  } catch (error) {
    console.error(error);
    $("#discoverGrid").innerHTML = '<div class="loading-card">Search is temporarily unavailable. Please try again.</div>';
  }
}

function initControls() {
  let searchTimer;
  document.addEventListener("error", event => {
    const image = event.target;
    if (!image.matches || !image.matches(".poster-wrap img")) return;
    image.hidden = true;
    const wrap = image.closest(".poster-wrap");
    if (wrap && !wrap.querySelector(".poster-fallback")) {
      const fallback = document.createElement("div");
      fallback.className = "poster-fallback";
      fallback.textContent = image.alt.replace(/ poster$/i, "");
      wrap.appendChild(fallback);
    }
  }, true);
  document.addEventListener("click", event => {
    const card = event.target.closest("[data-anime-id]");
    if (card) openAnimeDetails(state.catalog.get(card.dataset.animeId));
    if (event.target.closest("#animeDialogClose")) closeAnimeDetails();
    if (event.target.id === "animeDialog") closeAnimeDetails();
  });
  document.addEventListener("keydown", event => {
    const card = event.target.closest?.("[data-anime-id]");
    if (card && (event.key === "Enter" || event.key === " ")) {
      event.preventDefault(); openAnimeDetails(state.catalog.get(card.dataset.animeId));
    }
    if (event.key === "Escape") closeAnimeDetails();
  });
  $("#searchInput")?.addEventListener("input", event => {
    window.clearTimeout(searchTimer);
    const term = event.target.value;
    searchTimer = window.setTimeout(() => searchAnime(term), 450);
  });
  document.querySelectorAll("[data-filter]").forEach(button => button.addEventListener("click", () => {
    document.querySelectorAll("[data-filter]").forEach(item => item.classList.toggle("active", item === button));
    state.filter = button.dataset.filter;
    renderDiscover(state.all);
  }));
  document.querySelectorAll("[data-target]").forEach(button => button.addEventListener("click", () => {
    const track = document.getElementById(button.dataset.target);
    if (track) track.scrollBy({ left: button.classList.contains("carousel-next") ? 540 : -540, behavior: "smooth" });
  }));
  document.querySelector("[data-movie-filter]")?.addEventListener("click", () => {
    state.filter = "movie";
    document.querySelectorAll("[data-filter]").forEach(item => item.classList.toggle("active", item.dataset.filter === "movie"));
    renderDiscover(state.all);
  });
  document.addEventListener("keydown", event => {
    if (event.key === "/" && !["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)) {
      event.preventDefault(); $("#searchInput")?.focus();
    }
  });
  document.querySelectorAll(".nav-link[href^='#']").forEach(link => link.addEventListener("click", () => {
    document.querySelectorAll(".side-nav .nav-link").forEach(item => item.classList.toggle("active", item === link));
  }));
}

document.addEventListener("DOMContentLoaded", () => {
  initTheme();
  initControls();
  drawIcons();
  loadHome();
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").catch(error => console.warn("Service worker registration failed:", error));
  }
});
