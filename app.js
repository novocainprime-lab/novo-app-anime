
// =============================================
// NOVOCAIN - COMPLETE MAIN APPLICATION
// =============================================

// SUPABASE CONNECTION
const SUPABASE_URL = "https://vaumdktlszqixblbwjwk.supabase.co";
const SUPABASE_KEY = "sb_publishable_ul-gAJnsFwWsvdvXJivOVw_jcXSXV0b";

const supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_KEY
);

// API CONNECTIONS
const API = "https://graphql.anilist.co";
const TMDB_API = "https://api.themoviedb.org/3";
const TMDB_API_KEY = "5af5ae6da10c3cff535fe12354b16cb8";

const GUEST_LIMIT = 15;

const get = id => document.getElementById(id);

function listen(element, event, callback) {
  if (element) element.addEventListener(event, callback);
}

function setText(id, value) {
  const element = get(id);
  if (element) element.textContent = value;
}

function setDisplay(element, value) {
  if (element) element.style.display = value;
}

// =============================================
// HTML ELEMENTS
// =============================================

const themeToggle = get("themeToggle");
const grid = get("animeGrid");
const searchInput = get("searchInput");
const categoryButtons = document.querySelectorAll(".category");

const guestAccessPrompt = get("guestAccessPrompt");
const guestRegisterBtn = get("guestRegisterBtn");
const guestLoginBtn = get("guestLoginBtn");

const homeSections = Array.from(
  document.querySelectorAll("main > .section")
).slice(0, 2);

const homeNav = get("homeNav");
const exploreNav = get("exploreNav");
const myListNav = get("myListNav");
const profileNav = get("profileNav");

const adminNavBtn = get("adminNavBtn");
const adminPage = get("adminPage");
const backFromAdmin = get("backFromAdmin");

const userCount = get("userCount");
const adminUsersList = get("adminUsersList");
const totalUsers = get("totalUsers");
const verifiedUsers = get("verifiedUsers");
const unverifiedUsers = get("unverifiedUsers");
const newUsers = get("newUsers");
const adminUserSearch = get("adminUserSearch");
const adminMessage = get("adminMessage");

const myListPage = get("myListPage");
const myListGrid = get("myListGrid");
const emptyList = get("emptyList");

const profilePage = get("profilePage");
const loginPage = get("loginPage");
const registerPage = get("registerPage");

const loginButton = get("loginButton");
const registerButton = get("registerButton");
const logoutBtn = get("logoutBtn");
const profileMessage = get("profileMessage");

const backToProfile = get("backToProfile");
const backFromRegister = get("backFromRegister");

const loginForm = get("loginForm");
const registerForm = get("registerForm");

const modal = get("animeModal");
const closeModal = get("closeModal");
const addToListButton = get("addToList");

const watchAnimeButton = get("watchAnime");
const downloadAnimeButton = get("downloadAnime");
const videoMessage = get("videoMessage");

const episodeList = get("episodeList");

const videoPlayerContainer = get("videoPlayerContainer");
const novocainPlayer = get("novocainPlayer");
const nowPlayingTitle = get("nowPlayingTitle");
const closeVideoPlayer = get("closeVideoPlayer");

const adminEpisodeManager = get("adminEpisodeManager");
const episodeAnimeId = get("episodeAnimeId");

const episodeNumberInput = get("episodeNumber");
const episodeTitleInput = get("episodeTitle");
const episodeWatchUrl = get("episodeWatchUrl");
const episodeDownloadUrl = get("episodeDownloadUrl");

const addEpisodeButton = get("addEpisodeButton");
const adminEpisodeMessage = get("adminEpisodeMessage");

const archiveSearch = get("archiveSearch");
const searchArchiveButton = get("searchArchiveButton");
const archiveSearchMessage = get("archiveSearchMessage");
const archiveResults = get("archiveResults");

// =============================================
// APP VARIABLES
// =============================================

let animeList = [];
let selectedAnime = null;
let isAdmin = false;
let activeCategory = "All";
let adminUsersCache = [];
let currentUser = null;

let searchTimer = null;
let searchRequestNumber = 0;
let archiveRequestNumber = 0;

// =============================================
// ACCOUNT ACCESS
// =============================================

function isLoggedIn() {
  return !!currentUser;
}

function updateGuestAccess() {
  const loggedIn = isLoggedIn();

  setDisplay(guestAccessPrompt, loggedIn ? "none" : "block");
  setDisplay(loginButton, loggedIn ? "none" : "block");
  setDisplay(registerButton, loggedIn ? "none" : "block");
  setDisplay(logoutBtn, loggedIn ? "block" : "none");

  if (profileMessage) {
    profileMessage.textContent = loggedIn
      ? "Signed in as " + currentUser.email
      : "You are currently signed out.";
  }

  checkAdmin();
}

listen(guestRegisterBtn, "click", showRegister);
listen(guestLoginBtn, "click", showLogin);

// =============================================
// THEME SYSTEM
// =============================================

const savedTheme = localStorage.getItem("novocain-theme");

if (savedTheme === "dark") {
  document.body.classList.add("dark");
}

function updateThemeButton() {
  if (!themeToggle) return;

  themeToggle.textContent =
    document.body.classList.contains("dark") ? "☀️" : "🌙";
}

updateThemeButton();

listen(themeToggle, "click", () => {
  document.body.classList.toggle("dark");

  const theme = document.body.classList.contains("dark")
    ? "dark"
    : "light";

  localStorage.setItem("novocain-theme", theme);
  updateThemeButton();
});

// =============================================
// ANILIST QUERY
// =============================================

function createAnimeQuery(search = "") {
  if (search) {
    return `
      query ($search: String) {
        Page(page: 1, perPage: 50) {
          media(
            search: $search,
            type: ANIME,
            isAdult: false,
            sort: SEARCH_MATCH
          ) {
            id
            title { english romaji }
            coverImage { large }
            episodes
            averageScore
            description
            genres
            seasonYear
          }
        }
      }
    `;
  }

  return `
    query {
      Page(page: 1, perPage: 50) {
        media(
          type: ANIME,
          isAdult: false,
          sort: TRENDING_DESC
        ) {
          id
          title { english romaji }
          coverImage { large }
          episodes
          averageScore
          description
          genres
          seasonYear
        }
      }
    }
  `;
}

// =============================================
// LOAD ANILIST ANIME
// =============================================

async function requestAniList(search = "") {
  const response = await fetch(API, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Accept": "application/json"
    },
    body: JSON.stringify({
      query: createAnimeQuery(search),
      variables: search ? { search } : {}
    })
  });

  if (!response.ok) {
    throw new Error("AniList request failed.");
  }

  const result = await response.json();

  if (result.errors) {
    throw new Error("AniList returned an error.");
  }

  return (result.data?.Page?.media || []).map(item => ({
    ...item,
    source: "AniList"
  }));
}

// =============================================
// TMDB ANIMATION SEARCH
// =============================================

async function searchTMDB(searchTerm) {
  if (!TMDB_API_KEY || TMDB_API_KEY === "YOUR_TMDB_API_KEY") {
    console.warn("TMDB API key has not been configured.");
    return [];
  }

  const url = new URL(`${TMDB_API}/search/multi`);

  url.search = new URLSearchParams({
    query: searchTerm,
    include_adult: "false",
    language: "en-US",
    page: "1",
    api_key: TMDB_API_KEY
  });

  const response = await fetch(url);

  if (!response.ok) {
    throw new Error("TMDB search failed.");
  }

  const result = await response.json();

  return (result.results || [])
    .filter(item =>
      (item.media_type === "movie" ||
       item.media_type === "tv") &&
      (item.genre_ids || []).includes(16)
    )
    .map(item => ({
      id: `tmdb-${item.media_type}-${item.id}`,
      tmdbId: item.id,
      mediaType: item.media_type,

      title: {
        english: item.title || item.name || "Unknown title",
        romaji: item.title || item.name || ""
      },

      coverImage: {
        large: item.poster_path
          ? `https://image.tmdb.org/t/p/w500${item.poster_path}`
          : ""
      },

      episodes: null,

      averageScore: item.vote_average
        ? Math.round(item.vote_average * 10)
        : null,

      description: item.overview || "",

      genres: ["Animation"],

      seasonYear: (
        item.release_date ||
        item.first_air_date ||
        ""
      ).slice(0, 4),

      source: "TMDB"
    }));
}

// =============================================
// LOAD HOME ANIME
// =============================================

async function loadAnime() {
  const requestNumber = ++searchRequestNumber;

  if (grid) {
    grid.innerHTML =
      '<p class="loading">Loading NOVOCAIN universe...</p>';
  }

  try {
    const results = await requestAniList();

    if (requestNumber !== searchRequestNumber) return;

    animeList = results;
    filterAnime();

  } catch (error) {
    if (grid) {
      grid.innerHTML =
        '<p class="loading">Could not load animation. Check your internet connection.</p>';
    }

    console.error("Loading error:", error);
  }
}

// =============================================
// NOVOCAIN PINNED ANIME
// =============================================

const pinnedAnimeGrid = get("pinnedAnimeGrid");

async function loadPinnedAnime() {
  if (!pinnedAnimeGrid) return;

  try {
    const { data, error } = await supabaseClient
      .from("pinned_anime")
      .select("*")
      .order("pinned_at", { ascending: false });

    if (error) throw error;

    pinnedAnimeGrid.replaceChildren();

    if (!data || data.length === 0) {
      pinnedAnimeGrid.innerHTML =
        "<p>No featured anime yet.</p>";
      return;
    }

    data.forEach(item => {
      const card = document.createElement("article");
      card.className = "anime-card";

      const image = document.createElement("img");
      image.src = item.poster_url ||
        "https://placehold.co/300x450?text=NOVOCAIN";
      image.alt = item.title;
      image.loading = "lazy";

      const info = document.createElement("div");
      info.className = "anime-info";

      const heading = document.createElement("h3");
      heading.textContent = item.title;

      info.appendChild(heading);
      card.append(image, info);

      if (isAdmin) {
        const unpinButton = document.createElement("button");
        unpinButton.type = "button";
        unpinButton.textContent = "Unpin";

        unpinButton.addEventListener("click", async event => {
          event.stopPropagation();

          if (!confirm("Remove this anime from Pinned Anime?")) return;

          const { error } = await supabaseClient
            .from("pinned_anime")
            .delete()
            .eq("id", item.id);

          if (error) {
            alert(error.message);
            return;
          }

          loadPinnedAnime();
        });

        card.appendChild(unpinButton);
      }

      card.addEventListener("click", () => {
        const anime = animeList.find(a =>
          a.source === item.source &&
          String(a.source === "TMDB" ? a.tmdbId : a.id) ===
            String(item.external_id) &&
          (a.source !== "TMDB" || a.mediaType === item.media_type)
        );

        if (anime) {
          openAnimeDetails(anime);
        } else {
          alert("Search for this anime to open its details.");
        }
      });

      pinnedAnimeGrid.appendChild(card);
    });

  } catch (error) {
    console.error("Pinned anime error:", error);
    pinnedAnimeGrid.innerHTML =
      "<p>Could not load pinned anime.</p>";
  }
}

async function pinAnime(anime, button) {
  if (!await checkAdmin()) {
    alert("Admin access required.");
    return;
  }

  const source = anime.source || "AniList";
  const externalId = source === "TMDB"
    ? anime.tmdbId
    : anime.id;

  const mediaType = source === "TMDB"
    ? anime.mediaType
    : "anime";

  const title =
    anime.title?.english ||
    anime.title?.romaji ||
    "Untitled animation";

  const { error } = await supabaseClient
    .from("pinned_anime")
    .upsert({
      source,
      external_id: Number(externalId),
      media_type: mediaType,
      title,
      poster_url: anime.coverImage?.large || null
    }, {
      onConflict: "source,external_id,media_type"
    });

  if (error) {
    alert("Could not pin anime: " + error.message);
    return;
  }

  if (button) button.textContent = "✓ Pinned";

  await loadPinnedAnime();
}

// =============================================
// DISPLAY ANIMATION CARDS
// =============================================

function displayAnime(list) {
  if (!grid) return;

  grid.innerHTML = "";

  const visibleAnime = isLoggedIn()
    ? list
    : list.slice(0, GUEST_LIMIT);

  if (!visibleAnime.length) {
    grid.innerHTML =
      '<p class="loading">No animation found. Try another title.</p>';
  }

  visibleAnime.forEach(anime => {
    const title =
      anime.title?.english ||
      anime.title?.romaji ||
      "Untitled animation";

    const card = document.createElement("article");
    card.className = "anime-card";

    const image = document.createElement("img");

    image.src =
      anime.coverImage?.large ||
      "https://placehold.co/300x450?text=NOVOCAIN";

    image.alt = title;
    image.loading = "lazy";

    image.onerror = () => {
      image.src = "https://placehold.co/300x450?text=NOVOCAIN";
    };

    const info = document.createElement("div");
    info.className = "anime-info";

    const heading = document.createElement("h3");
    heading.textContent = title;

    const details = document.createElement("p");

    details.textContent =
      `${anime.source || "AniList"} · ★ ${
        anime.averageScore
          ? (anime.averageScore / 10).toFixed(1)
          : "N/A"
      }`;

 info.append(heading, details);
card.append(image, info);

if (isAdmin) {
  const pinButton = document.createElement("button");
  pinButton.type = "button";
  pinButton.textContent = "📌 Pin to Home";

  pinButton.addEventListener("click", async event => {
    event.stopPropagation();
    await pinAnime(anime, pinButton);
  });

  card.appendChild(pinButton);
}

    card.addEventListener("click", () => {
      openAnimeDetails(anime);
    });

    grid.appendChild(card);
  });

  if (guestAccessPrompt) {
    guestAccessPrompt.style.display =
      !isLoggedIn() && list.length > GUEST_LIMIT
        ? "block"
        : "none";
  }
}

// =============================================
// SEARCH AND FILTER
// =============================================

function filterAnime() {
  if (!searchInput) {
    displayAnime(animeList);
    return;
  }

  const search = searchInput.value.trim().toLowerCase();

  const filtered = animeList.filter(anime => {
    const title = (
      anime.title?.english ||
      anime.title?.romaji ||
      ""
    ).toLowerCase();

    const matchesSearch = title.includes(search);

    const genres = anime.genres || [];

    const matchesCategory =
      activeCategory === "All" ||
      genres.some(genre =>
        genre.toLowerCase() === activeCategory.toLowerCase()
      );

    return matchesSearch && matchesCategory;
  });

  displayAnime(filtered);
}

// Category buttons
categoryButtons.forEach(button => {
  button.addEventListener("click", () => {
    categoryButtons.forEach(item =>
      item.classList.remove("active")
    );

    button.classList.add("active");

    activeCategory = button.textContent.trim();

    filterAnime();
  });
});

// =============================================
// COMBINED ANILIST + TMDB SEARCH
// =============================================

async function searchAnime(searchTerm) {
  const requestNumber = ++searchRequestNumber;

  if (grid) {
    grid.innerHTML =
      '<p class="loading">Searching the NOVOCAIN universe...</p>';
  }

  try {
    const [aniListResults, tmdbResults] = await Promise.all([
      requestAniList(searchTerm),
      searchTMDB(searchTerm).catch(error => {
        console.error("TMDB search error:", error);
        return [];
      })
    ]);

    if (requestNumber !== searchRequestNumber) return;

    // Remove duplicate titles where possible.
    const combined = [...aniListResults, ...tmdbResults];

    const seen = new Set();

    animeList = combined.filter(item => {
      const title = (
        item.title?.english ||
        item.title?.romaji ||
        ""
      ).toLowerCase();

      const key = title.trim();

      if (!key || seen.has(key)) return false;

      seen.add(key);
      return true;
    });

    // Search should not be hidden by an old category selection.
    activeCategory = "All";

    categoryButtons.forEach(button => {
      button.classList.toggle(
        "active",
        button.textContent.trim() === "All"
      );
    });

    filterAnime();

  } catch (error) {
    if (requestNumber !== searchRequestNumber) return;

    if (grid) {
      grid.innerHTML =
        '<p class="loading">Search failed. Please try again.</p>';
    }

    console.error("NOVOCAIN search error:", error);
  }
}

listen(searchInput, "input", () => {
  clearTimeout(searchTimer);

  const term = searchInput.value.trim();

  if (!term) {
    loadAnime();
    return;
  }

  searchTimer = setTimeout(() => {
    searchAnime(term);
  }, 500);
});

// =============================================
// ANIMATION DETAILS
// =============================================

function openAnimeDetails(anime) {
  if (!anime || !modal) return;

  selectedAnime = anime;

  if (episodeAnimeId) {
    episodeAnimeId.value =
      anime.source === "TMDB"
        ? String(anime.tmdbId)
        : String(anime.id);
  }

  const image = get("modalImage");

  if (image) {
    image.src = anime.coverImage?.large || "";
  }

  setText(
    "modalTitle",
    anime.title?.english ||
    anime.title?.romaji ||
    "Unknown title"
  );

  setText(
    "modalDescription",
    anime.description || "No description available."
  );

  setText(
    "modalYear",
    anime.seasonYear || "Year unknown"
  );

  setText(
    "modalEpisodes",
    anime.source === "TMDB"
      ? (
          anime.mediaType === "tv"
            ? "Animated TV Series"
            : "Animated Movie"
        )
      : `Episodes: ${anime.episodes || "Unknown"}`
  );

  updateListButton();

  modal.classList.add("show");

  if (episodeList) {
    episodeList.innerHTML = "<p>Loading episodes...</p>";
  }

  loadEpisodes();
}

// =============================================
// ADMIN VERIFICATION
// =============================================

async function checkAdmin() {
  try {
    const { data: { user }, error: userError } =
      await supabaseClient.auth.getUser();

    if (userError || !user) {
   false;
  setDisplay(adminEpisodeManager, "none");
  setDisplay(adminNavBtn, "none");
  await loadPinnedAnime();
  return false;
    }

    const { data, error } =
      await supabaseClient.rpc("is_novocain_admin");

    if (error) throw error;

const wasAdmin = isAdmin;
isAdmin = data === true;

await loadPinnedAnime();

if (wasAdmin !== isAdmin) {
  filterAnime();
}

setDisplay(
  adminEpisodeManager,
  isAdmin ? "block" : "none"
);

    return isAdmin;

  } catch (error) {
     false;

    setDisplay(adminEpisodeManager, "none");
    setDisplay(adminNavBtn, "none");

    console.error("Admin verification failed:", error);

    return false;
  }
}

// =============================================
// LOAD INDIVIDUAL EPISODES
// =============================================

async function loadEpisodes() {
  if (!selectedAnime || !episodeList) return;

  const animeAtRequest = selectedAnime;

  try {
    const adminStatus = await checkAdmin();

    if (selectedAnime !== animeAtRequest) return;

    const isTMDB = animeAtRequest.source === "TMDB";

    let query = supabaseClient
      .from("anime_episodes")
      .select("*")
      .eq("source", isTMDB ? "TMDB" : "AniList");

    if (isTMDB) {
      query = query
        .eq("tmdb_id", animeAtRequest.tmdbId)
        .eq("media_type", animeAtRequest.mediaType);
    } else {
      query = query.eq("anime_id", Number(animeAtRequest.id));
    }

    const { data: episodes, error } = await query
      .order("episode_number", { ascending: true });

    if (error) throw error;

    if (selectedAnime !== animeAtRequest) return;

    episodeList.innerHTML = "";

    if (!episodes || episodes.length === 0) {
      episodeList.innerHTML =
        "<p>No episodes have been added yet.</p>";
      return;
    }

    episodes.forEach(episode => {
      const item = document.createElement("div");
      item.className = "episode-item";

      const title = document.createElement("h4");

      title.textContent =
        `Episode ${episode.episode_number}` +
        (
          episode.episode_title
            ? " - " + episode.episode_title
            : ""
        );

      item.appendChild(title);

      if (episode.watch_url) {
        const watchButton = document.createElement("button");

        watchButton.type = "button";
        watchButton.textContent = "▶ Watch";

        watchButton.addEventListener("click", () => {
          playEpisode(episode.watch_url, title.textContent);
        });

        item.appendChild(watchButton);
      }

      if (episode.download_url) {
        const downloadLink = document.createElement("a");

        downloadLink.href = episode.download_url;
        downloadLink.textContent = "Download";
        downloadLink.target = "_blank";
        downloadLink.rel = "noopener noreferrer";

        item.appendChild(downloadLink);
      }

      if (adminStatus) {
        const deleteButton = document.createElement("button");

        deleteButton.type = "button";
        deleteButton.textContent = "Delete";

        deleteButton.addEventListener("click", async () => {
          if (!confirm("Delete this episode?")) return;

          const { error: deleteError } = await supabaseClient
            .from("anime_episodes")
            .delete()
            .eq("id", episode.id);

          if (deleteError) {
            alert(deleteError.message);
            return;
          }

          loadEpisodes();
        });

        item.appendChild(deleteButton);
      }

      episodeList.appendChild(item);
    });

  } catch (error) {
    console.error("Episode loading error:", error);

    episodeList.innerHTML =
      "<p>Could not load episodes. Please try again.</p>";
  }
}

// =============================================
// ADD EPISODE
// =============================================

async function addEpisode() {
  try {
    if (!await checkAdmin()) {
      alert("Admin access required.");
      return;
    }

    if (!selectedAnime) {
      alert("Please select an animation first.");
      return;
    }

    const number = Number(episodeNumberInput?.value);
    const title = episodeTitleInput?.value.trim() || "";
    const watchUrl = episodeWatchUrl?.value.trim() || "";
    const downloadUrl = episodeDownloadUrl?.value.trim() || "";

    if (!Number.isInteger(number) || number < 1) {
      alert("Enter a valid episode number.");
      return;
    }

    if (!watchUrl && !downloadUrl) {
      alert("Enter a watch or download URL.");
      return;
    }

    for (const link of [watchUrl, downloadUrl]) {
      if (link) {
        let parsed;

        try {
          parsed = new URL(link);
        } catch {
          alert("One of the links is invalid.");
          return;
        }

        if (parsed.protocol !== "https:") {
          alert("Only HTTPS links are allowed.");
          return;
        }
      }
    }

    const isTMDB = selectedAnime.source === "TMDB";

    const episodeData = {
      anime_id: isTMDB ? null : Number(selectedAnime.id),
      source: isTMDB ? "TMDB" : "AniList",
      tmdb_id: isTMDB ? selectedAnime.tmdbId : null,
      media_type: isTMDB ? selectedAnime.mediaType : null,
      episode_number: number,
      episode_title: title || null,
      watch_url: watchUrl || null,
      download_url: downloadUrl || null
    };

    const { error } = await supabaseClient
      .from("anime_episodes")
      .insert(episodeData);

    if (error) throw error;

    alert("Episode added successfully!");

    if (episodeNumberInput) episodeNumberInput.value = "";
    if (episodeTitleInput) episodeTitleInput.value = "";
    if (episodeWatchUrl) episodeWatchUrl.value = "";
    if (episodeDownloadUrl) episodeDownloadUrl.value = "";

    setText("adminEpisodeMessage", "Episode saved successfully.");

    await loadEpisodes();

  } catch (error) {
    console.error("Episode upload error:", error);

    alert("Could not add episode: " + error.message);
  }
}

listen(addEpisodeButton, "click", addEpisode);

// =============================================
// BUILT-IN VIDEO PLAYER
// =============================================

function playEpisode(url, title) {
  if (!url || !novocainPlayer || !videoPlayerContainer) {
    alert("No video link is available.");
    return;
  }

  try {
    const parsedUrl = new URL(url);

    if (parsedUrl.protocol !== "https:") {
      alert("Only secure HTTPS video links are accepted.");
      return;
    }

    videoPlayerContainer.style.display = "block";

    if (nowPlayingTitle) {
      nowPlayingTitle.textContent = title;
    }

    novocainPlayer.pause();
    novocainPlayer.src = parsedUrl.href;
    novocainPlayer.load();

    videoPlayerContainer.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });

  } catch {
    alert("Invalid video link.");
  }
}

function closePlayer() {
  if (!novocainPlayer) return;

  novocainPlayer.pause();
  novocainPlayer.removeAttribute("src");
  novocainPlayer.load();

  setDisplay(videoPlayerContainer, "none");
}

listen(closeVideoPlayer, "click", closePlayer);

// =============================================
// MY LIST
// =============================================

function getSavedList() {
  try {
    return JSON.parse(
      localStorage.getItem("novocain-list") || "[]"
    );
  } catch {
    return [];
  }
}

function updateListButton() {
  if (!selectedAnime || !addToListButton) return;

  const exists = getSavedList().some(
    item => item.id === selectedAnime.id
  );

  addToListButton.textContent = exists
    ? "✓ Added to My List"
    : "♡ Add to My List";
}

listen(addToListButton, "click", () => {
  if (!selectedAnime) return;

  const saved = getSavedList();

  const exists = saved.some(
    item => item.id === selectedAnime.id
  );

  const updated = exists
    ? saved.filter(item => item.id !== selectedAnime.id)
    : [
        ...saved,
        {
          id: selectedAnime.id,
          title:
            selectedAnime.title?.english ||
            selectedAnime.title?.romaji ||
            "Unknown title",
          image: selectedAnime.coverImage?.large || ""
        }
      ];

  localStorage.setItem("novocain-list", JSON.stringify(updated));

  updateListButton();
});

function renderMyList() {
  if (!myListGrid) return;

  const saved = getSavedList();

  myListGrid.innerHTML = "";

  setDisplay(emptyList, saved.length ? "none" : "block");

  saved.forEach(anime => {
    const card = document.createElement("article");
    card.className = "anime-card";

    const image = document.createElement("img");

    image.src = anime.image ||
      "https://placehold.co/300x450?text=NOVOCAIN";

    image.alt = anime.title;

    const info = document.createElement("div");
    info.className = "anime-info";

    const heading = document.createElement("h3");
    heading.textContent = anime.title;

    const removeButton = document.createElement("button");

    removeButton.type = "button";
    removeButton.textContent = "Remove";

    removeButton.addEventListener("click", () => {
      const updated = getSavedList().filter(
        item => item.id !== anime.id
      );

      localStorage.setItem(
        "novocain-list",
        JSON.stringify(updated)
      );

      renderMyList();
    });

    info.append(heading, removeButton);
    card.append(image, info);

    myListGrid.appendChild(card);
  });
}

// =============================================
// MODAL CONTROLS
// =============================================

function closeAnimeModal() {
  if (modal) modal.classList.remove("show");
  closePlayer();
}

listen(closeModal, "click", closeAnimeModal);

listen(modal, "click", event => {
  if (event.target === modal) {
    closeAnimeModal();
  }
});
// =============================================
// PAGE NAVIGATION
// =============================================

function hideAllPages() {
  homeSections.forEach(section => {
    section.style.display = "none";
  });

  setDisplay(myListPage, "none");
  setDisplay(profilePage, "none");
  setDisplay(loginPage, "none");
  setDisplay(registerPage, "none");
  setDisplay(adminPage, "none");
}

function showHome() {
  hideAllPages();

  homeSections.forEach(section => {
    section.style.display = "block";
  });

  filterAnime();
}

function showMyList() {
  hideAllPages();
  setDisplay(myListPage, "block");
  renderMyList();
}

function showProfile() {
  hideAllPages();
  setDisplay(profilePage, "block");
}

function showLogin() {
  hideAllPages();
  setDisplay(loginPage, "block");
}

function showRegister() {
  hideAllPages();
  setDisplay(registerPage, "block");
}

async function showAdmin() {
  hideAllPages();

  if (!await checkAdmin()) {
    alert("Admin access denied.");
    showHome();
    return;
  }

  setDisplay(adminPage, "block");
  await loadAdminUsers();
}

// =============================================
// REGISTRATION
// =============================================

listen(registerForm, "submit", async event => {
  event.preventDefault();

  const username = get("registerName")?.value.trim();
  const email = get("registerEmail")?.value.trim();
  const password = get("registerPassword")?.value;
  const confirmPassword = get("confirmPassword")?.value;

  if (!username || !email) {
    alert("Please complete all fields.");
    return;
  }

  if (password !== confirmPassword) {
    alert("Passwords do not match.");
    return;
  }

  if (!password || password.length < 8) {
    alert("Password must be at least 8 characters.");
    return;
  }

  try {
    const { error } = await supabaseClient.auth.signUp({
      email,
      password,
      options: {
        data: { username }
      }
    });

    if (error) throw error;

    alert("Account created! Check your email to confirm your account.");

    registerForm.reset();
    showLogin();

  } catch (error) {
    alert("Registration failed: " + error.message);
  }
});

// =============================================
// SIGN IN
// =============================================

listen(loginForm, "submit", async event => {
  event.preventDefault();

  const email = get("loginEmail")?.value.trim();
  const password = get("loginPassword")?.value;

  try {
    const { error } =
      await supabaseClient.auth.signInWithPassword({
        email,
        password
      });

    if (error) throw error;

    alert("Welcome back to NOVOCAIN!");

    loginForm.reset();
    showHome();

  } catch (error) {
    alert("Sign in failed: " + error.message);
  }
});

// =============================================
// LOGOUT
// =============================================

listen(logoutBtn, "click", async () => {
  logoutBtn.disabled = true;
  logoutBtn.textContent = "Logging out...";

  try {
    const { error } = await supabaseClient.auth.signOut();

    if (error) throw error;

    alert("You have logged out successfully.");

    showHome();

  } catch (error) {
    alert("Could not log out: " + error.message);

  } finally {
    logoutBtn.disabled = false;
    logoutBtn.textContent = "Log Out";
  }
});

// =============================================
// ADMIN USER DASHBOARD
// =============================================

function displayAdminUsers(users) {
  if (!adminUsersList) return;

  adminUsersList.innerHTML = "";

  if (!users.length) {
    adminUsersList.innerHTML =
      '<tr><td colspan="3">No matching users found.</td></tr>';

    return;
  }

  users.forEach(user => {
    const row = document.createElement("tr");

    const email = document.createElement("td");
    email.textContent = user.email || "No email";

    const joined = document.createElement("td");

    joined.textContent = user.created_at
      ? new Date(user.created_at).toLocaleDateString()
      : "Unknown";

    const verified = document.createElement("td");

    verified.textContent =
      user.email_confirmed ? "Yes" : "No";

    row.append(email, joined, verified);

    adminUsersList.appendChild(row);
  });
}

async function loadAdminUsers() {
  setText("adminMessage", "Loading registered users...");

  if (adminUsersList) adminUsersList.innerHTML = "";

  if (userCount) userCount.textContent = "Loading...";

  if (!await checkAdmin()) {
    setText("adminMessage", "Access denied.");
    return;
  }

  try {
    const { data, error } =
      await supabaseClient.functions.invoke("dynamic-handler");

    if (error) throw error;
    if (data?.error) throw new Error(data.error);

    adminUsersCache = data?.users || [];

    const total = adminUsersCache.length;

    const verified = adminUsersCache.filter(
      user => user.email_confirmed
    ).length;

    const sevenDaysAgo =
      Date.now() - 7 * 24 * 60 * 60 * 1000;

    const recent = adminUsersCache.filter(user =>
      user.created_at &&
      new Date(user.created_at).getTime() >= sevenDaysAgo
    ).length;

    setText("totalUsers", total);
    setText("verifiedUsers", verified);
    setText("unverifiedUsers", total - verified);
    setText("newUsers", recent);

    if (userCount) {
      userCount.textContent =
        "Total registered users shown: " + total;
    }

    displayAdminUsers(adminUsersCache);

    setText("adminMessage", "Users loaded successfully.");

  } catch (error) {
    setText(
      "adminMessage",
      "Could not load users: " + error.message
    );

    setText("totalUsers", "—");
    setText("verifiedUsers", "—");
    setText("unverifiedUsers", "—");
    setText("newUsers", "—");

    if (userCount) {
      userCount.textContent = "Unable to load users.";
    }

    console.error("Admin dashboard error:", error);
  }
}

listen(adminUserSearch, "input", () => {
  const term = adminUserSearch.value.trim().toLowerCase();

  displayAdminUsers(
    adminUsersCache.filter(user =>
      (user.email || "").toLowerCase().includes(term)
    )
  );
});

// =============================================
// AUTH SESSION
// =============================================

async function initialiseSession() {
  try {
    const { data, error } =
      await supabaseClient.auth.getSession();

    if (error) throw error;

    currentUser = data.session?.user || null;

    updateGuestAccess();

    if (currentUser) {
      filterAnime();
    }

  } catch (error) {
    console.error("Session initialisation error:", error);
  }
}

supabaseClient.auth.onAuthStateChange((event, session) => {
  currentUser = session?.user || null;

  updateGuestAccess();

  if (event === "SIGNED_IN" || event === "SIGNED_OUT") {
    filterAnime();
  }
});

initialiseSession();

// =============================================
// NAVIGATION BUTTONS
// =============================================

listen(homeNav, "click", showHome);
listen(exploreNav, "click", showHome);
listen(myListNav, "click", showMyList);
listen(profileNav, "click", showProfile);

listen(loginButton, "click", showLogin);
listen(registerButton, "click", showRegister);

listen(backToProfile, "click", showProfile);
listen(backFromRegister, "click", showProfile);

listen(adminNavBtn, "click", showAdmin);
listen(backFromAdmin, "click", showHome);

document.querySelectorAll(".nav-item").forEach(button => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".nav-item").forEach(item =>
      item.classList.remove("active")
    );

    button.classList.add("active");
  });
});

// =============================================
// WATCH AND DOWNLOAD MESSAGES
// =============================================

listen(watchAnimeButton, "click", () => {
  setText("videoMessage", "Choose an episode below to watch.");
});

listen(downloadAnimeButton, "click", () => {
  setText("videoMessage", "Choose an episode below to download.");
});

// =============================================
// INTERNET ARCHIVE DISCOVERY
// =============================================

async function searchArchive() {
  const searchTerm = archiveSearch?.value.trim();

  if (!searchTerm) {
    setText("archiveSearchMessage", "Enter an animation title first.");
    return;
  }

  const requestNumber = ++archiveRequestNumber;

  if (searchArchiveButton) {
    searchArchiveButton.disabled = true;
  }

  setText("archiveSearchMessage", "Searching...");
  if (archiveResults) archiveResults.innerHTML = "";

  try {
    const params = new URLSearchParams({
      q: `mediatype:movies AND title:("${searchTerm.replace(/["\\]/g, "")}")`,
      fl: "identifier,title,creator,year,licenseurl",
      rows: "10",
      page: "1",
      output: "json"
    });

    const response = await fetch(
      `https://archive.org/advancedsearch.php?${params}`
    );

    if (!response.ok) throw new Error("Search failed.");

    const result = await response.json();

    if (requestNumber !== archiveRequestNumber) return;

    const items = result.response?.docs || [];

    if (!items.length) {
      setText("archiveSearchMessage", "No results found.");
      return;
    }

    setText(
      "archiveSearchMessage",
      `${items.length} results found.`
    );

    for (const item of items) {
      if (requestNumber !== archiveRequestNumber) return;

      await displayArchiveItem(item);
    }

  } catch (error) {
    setText(
      "archiveSearchMessage",
      "Search failed. Check your internet connection."
    );

    console.error("Archive search error:", error);

  } finally {
    if (searchArchiveButton) {
      searchArchiveButton.disabled = false;
    }
  }
}

async function displayArchiveItem(item) {
  if (!archiveResults) return;

  const card = document.createElement("div");
  card.className = "archive-result";

  const heading = document.createElement("h4");
  heading.textContent = item.title || item.identifier;

  const creator = document.createElement("p");
  creator.textContent =
    "Creator: " + (item.creator || "Not specified");

  const year = document.createElement("p");
  year.textContent = "Year: " + (item.year || "Unknown");

  const rights = document.createElement("p");
  rights.textContent = "Checking licence information...";

  const filesText = document.createElement("p");

  const reviewLink = document.createElement("a");

  reviewLink.href =
    `https://archive.org/details/${encodeURIComponent(item.identifier)}`;

  reviewLink.target = "_blank";
  reviewLink.rel = "noopener noreferrer";
  reviewLink.textContent = "Review item on Internet Archive";

  card.append(
    heading,
    creator,
    year,
    rights,
    filesText,
    reviewLink
  );

  archiveResults.appendChild(card);

  try {
    const response = await fetch(
      `https://archive.org/metadata/${encodeURIComponent(item.identifier)}`
    );

    if (!response.ok) throw new Error("Metadata unavailable.");

    const metadata = await response.json();
    const meta = metadata.metadata || {};

    const license = meta.licenseurl || item.licenseurl || "";
    const rightsText = meta.rights || "";

    rights.textContent = license
      ? "Licence listed: " + license
      : rightsText
        ? "Rights statement: " + rightsText
        : "No clear licence found. Permission must be verified.";

    const videoFiles = (metadata.files || []).filter(file => {
      const name = (file.name || "").toLowerCase();
      const format = (file.format || "").toLowerCase();

      return (
        name.endsWith(".mp4") ||
        name.endsWith(".webm") ||
        format.includes("mpeg4")
      );
    });

    filesText.textContent = videoFiles.length
      ? `Possible video files: ${videoFiles.length}`
      : "No supported video file found.";

    videoFiles.forEach(file => {
      const encodedFileName = file.name
        .split("/")
        .map(encodeURIComponent)
        .join("/");

      const fileUrl =
        `https://archive.org/download/${encodeURIComponent(item.identifier)}/${encodedFileName}`;

      const fileLink = document.createElement("a");

      fileLink.href = fileUrl;
      fileLink.target = "_blank";
      fileLink.rel = "noopener noreferrer";
      fileLink.textContent = "Inspect video: " + file.name;

      const selectButton = document.createElement("button");

      selectButton.type = "button";
      selectButton.textContent = "Use this video link";

      selectButton.addEventListener("click", () => {
        if (!isAdmin) {
          alert("Admin access is required.");
          return;
        }

        if (!confirm(
          "Have you verified that this exact video is authorised for redistribution and downloading?"
        )) return;

        if (episodeTitleInput) {
          episodeTitleInput.value = file.name;
        }

        if (episodeDownloadUrl) {
          episodeDownloadUrl.value = fileUrl;
        }

        setText(
          "adminEpisodeMessage",
          "Video link added. Check the episode number before saving."
        );

        adminEpisodeManager?.scrollIntoView({
          behavior: "smooth",
          block: "start"
        });
      });

      card.append(fileLink, selectButton);
    });

    const warning = document.createElement("p");

    warning.textContent =
      "A listed licence is not automatic proof of permission. Verify the terms before using this video.";

    card.appendChild(warning);

  } catch (error) {
    rights.textContent =
      "Could not verify licence or file information.";

    console.error("Archive metadata error:", error);
  }
}

listen(searchArchiveButton, "click", searchArchive);

listen(archiveSearch, "keydown", event => {
  if (event.key === "Enter") {
    searchArchive();
  }
});

// =============================================
// START APPLICATION
// =============================================
loadPinnedAnime();
loadAnime();
