
// =============================================
// NOVOCAIN - MAIN APPLICATION
// =============================================

// SUPABASE CONNECTION
const SUPABASE_URL = "https://vaumdktlszqixblbwjwk.supabase.co";
const SUPABASE_KEY = "sb_publishable_ul-gAJnsFwWsvdvXJivOVw_jcXSXV0b";

const supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_KEY
);

const API = "https://graphql.anilist.co";
const GUEST_LIMIT = 15;

const get = id => document.getElementById(id);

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

const homeSection = document.querySelector("main .section");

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
const episodeNumber = get("episodeNumber");
const episodeTitle = get("episodeTitle");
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
let activeCategory = "All";
let adminUsersCache = [];
let currentUser = null;
let searchTimer;

// =============================================
// ACCOUNT ACCESS
// =============================================

function isLoggedIn() {
  return !!currentUser;
}

function updateGuestAccess() {
  if (guestAccessPrompt) {
    guestAccessPrompt.style.display =
      isLoggedIn() ? "none" : "block";
  }

  loginButton.style.display = isLoggedIn() ? "none" : "block";
  registerButton.style.display = isLoggedIn() ? "none" : "block";
  logoutBtn.style.display = isLoggedIn() ? "block" : "none";

  profileMessage.textContent = currentUser
    ? "Signed in as " + currentUser.email
    : "You are currently signed out.";

  checkAdmin();
}

guestRegisterBtn.addEventListener("click", showRegister);
guestLoginBtn.addEventListener("click", showLogin);

// =============================================
// THEME SYSTEM
// =============================================

const savedTheme = localStorage.getItem("novocain-theme");

if (savedTheme === "dark") {
  document.body.classList.add("dark");
}

function updateThemeButton() {
  themeToggle.textContent =
    document.body.classList.contains("dark") ? "☀️" : "🌙";
}

updateThemeButton();

themeToggle.addEventListener("click", () => {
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
// LOAD ANIME
// =============================================

async function loadAnime() {
  try {
    grid.innerHTML =
      '<p class="loading">Loading anime universe...</p>';

    const response = await fetch(API, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Accept": "application/json"
      },
      body: JSON.stringify({ query: createAnimeQuery() })
    });

    if (!response.ok) throw new Error("Anime request failed.");

    const result = await response.json();

    if (result.errors) throw new Error("AniList API error.");

    animeList = result.data.Page.media || [];
    filterAnime();

  } catch (error) {
    grid.innerHTML =
      '<p class="loading">Could not load anime. Check your internet.</p>';

    console.error(error);
  }
}

// =============================================
// DISPLAY ANIME
// =============================================

function displayAnime(list) {
  grid.innerHTML = "";

  const visibleAnime = isLoggedIn()
    ? list
    : list.slice(0, GUEST_LIMIT);

  if (!visibleAnime.length) {
    grid.innerHTML = '<p class="loading">No anime found.</p>';
  }

  visibleAnime.forEach(anime => {
    const title = anime.title.english || anime.title.romaji;

    const card = document.createElement("article");
    card.className = "anime-card";

    const image = document.createElement("img");
    image.src = anime.coverImage.large;
    image.alt = title;
    image.loading = "lazy";

    const info = document.createElement("div");
    info.className = "anime-info";

    const heading = document.createElement("h3");
    heading.textContent = title;

    const details = document.createElement("p");
    details.textContent =
      `${anime.episodes || "?"} episodes · ★ ${
        anime.averageScore
          ? (anime.averageScore / 10).toFixed(1)
          : "N/A"
      }`;

    info.append(heading, details);
    card.append(image, info);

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
// SEARCH AND CATEGORIES
// =============================================

function filterAnime() {
  const search = searchInput.value.trim().toLowerCase();

  const filtered = animeList.filter(anime => {
    const title = (
      anime.title.english || anime.title.romaji
    ).toLowerCase();

    const matchesSearch = title.includes(search);

    const matchesCategory =
      activeCategory === "All" ||
      (anime.genres || []).includes(activeCategory);

    return matchesSearch && matchesCategory;
  });

  displayAnime(filtered);
}

// =============================================
// ADVANCED ANIME SEARCH
// =============================================

searchInput.addEventListener("input", () => {
  clearTimeout(searchTimer);

  const searchTerm = searchInput.value.trim();

  if (!searchTerm) {
    loadAnime();
    return;
  }

  searchTimer = setTimeout(() => {
    searchAnime(searchTerm);
  }, 500);
});

async function searchAnime(searchTerm) {
  try {
    grid.innerHTML =
      '<p class="loading">Searching the anime universe...</p>';

    const response = await fetch(API, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Accept": "application/json"
      },
      body: JSON.stringify({
        query: createAnimeQuery(searchTerm),
        variables: { search: searchTerm }
      })
    });

    if (!response.ok) throw new Error("Search request failed.");

    const result = await response.json();

    if (result.errors) throw new Error("AniList search error.");

    animeList = result.data.Page.media || [];
    filterAnime();

  } catch (error) {
    grid.innerHTML =
      '<p class="loading">Search failed. Please try again.</p>';

    console.error(error);
  }
}

categoryButtons.forEach(button => {
  button.addEventListener("click", () => {
    categoryButtons.forEach(btn =>
      btn.classList.remove("active")
    );

    button.classList.add("active");
    activeCategory = button.textContent.trim();

    filterAnime();
  });
});

// =============================================
// ANIME DETAILS
// =============================================

function openAnimeDetails(anime) {
  selectedAnime = anime;

  episodeAnimeId.value = anime.id;

  get("modalImage").src = anime.coverImage.large;
  get("modalTitle").textContent =
    anime.title.english || anime.title.romaji;

  get("modalDescription").textContent =
    anime.description
      ? anime.description.replace(/<[^>]*>/g, "")
      : "No description available.";

  get("modalYear").textContent =
    "Year: " + (anime.seasonYear || "Unknown");

  get("modalEpisodes").textContent =
    "Episodes: " + (anime.episodes || "Unknown");

  const genres = get("modalGenres");
  genres.innerHTML = "";

  (anime.genres || []).forEach(genre => {
    const tag = document.createElement("span");
    tag.className = "genre-tag";
    tag.textContent = genre;
    genres.appendChild(tag);
  });

  updateListButton();

  videoMessage.textContent = "";
  modal.classList.add("show");

  loadEpisodes(anime.id);
}

// =============================================
// LOAD INDIVIDUAL EPISODES
// =============================================

async function loadEpisodes(animeId) {
  episodeList.innerHTML = "<p>Loading episodes...</p>";

  const { data, error } = await supabaseClient
    .from("anime_episodes")
    .select("*")
    .eq("anime_id", animeId)
    .order("episode_number");

  if (error) {
    episodeList.innerHTML = "<p>Could not load episodes.</p>";
    console.error(error);
    return;
  }

  if (!data || data.length === 0) {
    episodeList.innerHTML = "<p>No episodes available yet.</p>";
    return;
  }

  episodeList.innerHTML = "<h3>Episodes</h3>";

  const isAdmin = await checkAdmin();

  data.forEach(episode => {
    const item = document.createElement("div");
    item.className = "episode-item";

    const title = document.createElement("p");
    title.textContent =
      `Episode ${episode.episode_number}: ${episode.episode_title || ""}`;

    const watch = document.createElement("button");
    watch.type = "button";
    watch.textContent = "▶ Watch";

    watch.addEventListener("click", () => {
      playEpisode(
        episode.watch_url || episode.download_url,
        `Episode ${episode.episode_number}: ${episode.episode_title || ""}`
      );
    });

    const download = document.createElement("button");
    download.type = "button";
    download.textContent = "⬇ Download";

    download.addEventListener("click", () => {
      openEpisodeLink(episode.download_url, "download");
    });

    item.append(title, watch, download);

    if (isAdmin) {
      const deleteButton = document.createElement("button");
      deleteButton.type = "button";
      deleteButton.textContent = "🗑 Delete";

      deleteButton.addEventListener("click", async () => {
        if (!confirm(`Delete Episode ${episode.episode_number}?`)) return;

        const { error } = await supabaseClient
          .from("anime_episodes")
          .delete()
          .eq("id", episode.id);

        if (error) {
          alert("Could not delete episode: " + error.message);
          return;
        }

        alert("Episode deleted successfully!");
        loadEpisodes(animeId);
      });

      item.appendChild(deleteButton);
    }

    episodeList.appendChild(item);
  });
}

// =============================================
// BUILT-IN VIDEO PLAYER
// =============================================

function playEpisode(url, title) {
  if (!url) {
    alert("No authorised video link is available.");
    return;
  }

  try {
    const parsedUrl = new URL(url);

    if (parsedUrl.protocol !== "https:") {
      alert("Only secure HTTPS video links are accepted.");
      return;
    }

    videoPlayerContainer.style.display = "block";
    nowPlayingTitle.textContent = title;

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
  novocainPlayer.pause();
  novocainPlayer.removeAttribute("src");
  novocainPlayer.load();
  videoPlayerContainer.style.display = "none";
}

closeVideoPlayer.addEventListener("click", closePlayer);

function openEpisodeLink(url, action) {
  if (!url) {
    alert(`No authorised ${action} link available.`);
    return;
  }

  try {
    const parsedUrl = new URL(url);

    if (parsedUrl.protocol !== "https:") {
      alert("Only secure HTTPS links are accepted.");
      return;
    }

    window.open(parsedUrl.href, "_blank", "noopener,noreferrer");

  } catch {
    alert("This episode link is invalid.");
  }
}

// =============================================
// MY LIST
// =============================================

function getSavedList() {
  try {
    return JSON.parse(localStorage.getItem("novocain-list") || "[]");
  } catch {
    return [];
  }
}

function updateListButton() {
  if (!selectedAnime) return;

  const exists = getSavedList().some(
    item => item.id === selectedAnime.id
  );

  addToListButton.textContent = exists
    ? "✓ Added to My List"
    : "♡ Add to My List";
}

addToListButton.addEventListener("click", () => {
  if (!selectedAnime) return;

  const saved = getSavedList();

  const exists = saved.some(
    item => item.id === selectedAnime.id
  );

  const updated = exists
    ? saved.filter(item => item.id !== selectedAnime.id)
    : [...saved, {
        id: selectedAnime.id,
        title: selectedAnime.title.english ||
          selectedAnime.title.romaji,
        image: selectedAnime.coverImage.large
      }];

  localStorage.setItem("novocain-list", JSON.stringify(updated));
  updateListButton();
});

function renderMyList() {
  const saved = getSavedList();

  myListGrid.innerHTML = "";
  emptyList.style.display = saved.length ? "none" : "block";

  saved.forEach(anime => {
    const card = document.createElement("article");
    card.className = "anime-card";

    const image = document.createElement("img");
    image.src = anime.image;
    image.alt = anime.title;

    const info = document.createElement("div");
    info.className = "anime-info";

    const heading = document.createElement("h3");
    heading.textContent = anime.title;

    const removeButton = document.createElement("button");
    removeButton.textContent = "Remove";
    removeButton.type = "button";

    removeButton.addEventListener("click", () => {
      const updated = getSavedList().filter(
        item => item.id !== anime.id
      );

      localStorage.setItem("novocain-list", JSON.stringify(updated));
      renderMyList();
    });

    info.append(heading, removeButton);
    card.append(image, info);
    myListGrid.appendChild(card);
  });
}

// =============================================
// LOGOUT
// =============================================

logoutBtn.addEventListener("click", async () => {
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
// MODAL CONTROLS
// =============================================

function closeAnimeModal() {
  modal.classList.remove("show");
  closePlayer();
}

closeModal.addEventListener("click", closeAnimeModal);

modal.addEventListener("click", event => {
  if (event.target === modal) closeAnimeModal();
});

// =============================================
// PAGE NAVIGATION
// =============================================

function hideAllPages() {
  homeSection.style.display = "none";
  myListPage.style.display = "none";
  profilePage.style.display = "none";
  loginPage.style.display = "none";
  registerPage.style.display = "none";
  adminPage.style.display = "none";
}

function showHome() {
  hideAllPages();
  homeSection.style.display = "block";
  filterAnime();
}

function showMyList() {
  hideAllPages();
  myListPage.style.display = "block";
  renderMyList();
}

function showProfile() {
  hideAllPages();
  profilePage.style.display = "block";
}

function showLogin() {
  hideAllPages();
  loginPage.style.display = "block";
}

function showRegister() {
  hideAllPages();
  registerPage.style.display = "block";
}

async function showAdmin() {
  hideAllPages();

  if (!await checkAdmin()) {
    alert("Admin access denied.");
    showHome();
    return;
  }

  adminPage.style.display = "block";
  await loadAdminUsers();
}

// =============================================
// REGISTRATION
// =============================================

registerForm.addEventListener("submit", async event => {
  event.preventDefault();

  const username = get("registerName").value.trim();
  const email = get("registerEmail").value.trim();
  const password = get("registerPassword").value;
  const confirmPassword = get("confirmPassword").value;

  if (!username) {
    alert("Please enter a username.");
    return;
  }

  if (password !== confirmPassword) {
    alert("Passwords do not match.");
    return;
  }

  if (password.length < 8) {
    alert("Password must be at least 8 characters.");
    return;
  }

  try {
    const { error } = await supabaseClient.auth.signUp({
      email,
      password,
      options: { data: { username } }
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

loginForm.addEventListener("submit", async event => {
  event.preventDefault();

  const email = get("loginEmail").value.trim();
  const password = get("loginPassword").value;

  try {
    const { error } = await supabaseClient.auth.signInWithPassword({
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
// ADMIN VERIFICATION
// =============================================

async function checkAdmin() {
  try {
    const { data: { user }, error: userError } =
      await supabaseClient.auth.getUser();

    if (userError || !user) {
      adminEpisodeManager.style.display = "none";
      adminNavBtn.style.display = "none";
      return false;
    }

    const { data, error } =
      await supabaseClient.rpc("is_novocain_admin");

    if (error) throw error;

    const isAdmin = data === true;

    adminEpisodeManager.style.display = isAdmin ? "block" : "none";
    adminNavBtn.style.display = isAdmin ? "block" : "none";

    return isAdmin;

  } catch (error) {
    adminEpisodeManager.style.display = "none";
    adminNavBtn.style.display = "none";
    console.error("Admin verification failed:", error);
    return false;
  }
}

// =============================================
// ADMIN USER SEARCH
// =============================================

function displayAdminUsers(users) {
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
    verified.textContent = user.email_confirmed ? "Yes" : "No";

    row.append(email, joined, verified);
    adminUsersList.appendChild(row);
  });
}

async function loadAdminUsers() {
  adminMessage.textContent = "Loading registered users...";
  adminUsersList.innerHTML = "";

  if (userCount) userCount.textContent = "Loading...";

  if (!await checkAdmin()) {
    adminMessage.textContent = "Access denied.";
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

    const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;

    const recent = adminUsersCache.filter(user =>
      user.created_at &&
      new Date(user.created_at).getTime() >= sevenDaysAgo
    ).length;

    totalUsers.textContent = total;
    verifiedUsers.textContent = verified;
    unverifiedUsers.textContent = total - verified;
    newUsers.textContent = recent;

    if (userCount) {
      userCount.textContent = "Total registered users shown: " + total;
    }

    displayAdminUsers(adminUsersCache);
    adminMessage.textContent = "Users loaded successfully.";

  } catch (error) {
    adminMessage.textContent = "Could not load users: " + error.message;

    totalUsers.textContent = "—";
    verifiedUsers.textContent = "—";
    unverifiedUsers.textContent = "—";
    newUsers.textContent = "—";

    if (userCount) userCount.textContent = "Unable to load users.";

    console.error(error);
  }
}

adminUserSearch.addEventListener("input", () => {
  const searchTerm = adminUserSearch.value.trim().toLowerCase();

  displayAdminUsers(adminUsersCache.filter(user =>
    (user.email || "").toLowerCase().includes(searchTerm)
  ));
});

// =============================================
// AUTH SESSION
// =============================================

supabaseClient.auth.getSession().then(({ data, error }) => {
  if (error) {
    console.error("Session error:", error);
    return;
  }

  currentUser = data.session?.user || null;
  updateGuestAccess();

  if (currentUser) {
    filterAnime();
  }
});

supabaseClient.auth.onAuthStateChange((event, session) => {
  currentUser = session?.user || null;

  updateGuestAccess();

  if (event === "SIGNED_IN" || event === "SIGNED_OUT") {
    setTimeout(() => {
      filterAnime();
    }, 0);
  }
});

// =============================================
// ADD EPISODE
// =============================================

async function addEpisode() {
  adminEpisodeMessage.textContent = "";

  if (!await checkAdmin()) {
    adminEpisodeMessage.textContent = "Admin access required.";
    return;
  }

  const animeId = Number(episodeAnimeId.value);
  const number = Number(episodeNumber.value);
  const title = episodeTitle.value.trim();
  const watchUrl = episodeWatchUrl.value.trim();
  const downloadUrl = episodeDownloadUrl.value.trim();

  if (!animeId || !number || number < 1) {
    adminEpisodeMessage.textContent =
      "Enter a valid anime ID and episode number.";
    return;
  }

  function validLink(url) {
    if (!url) return true;

    try {
      return new URL(url).protocol === "https:";
    } catch {
      return false;
    }
  }

  if (!validLink(watchUrl) || !validLink(downloadUrl)) {
    adminEpisodeMessage.textContent = "Links must use HTTPS.";
    return;
  }

  if (!watchUrl && !downloadUrl) {
    adminEpisodeMessage.textContent =
      "Enter at least one episode link.";
    return;
  }

  addEpisodeButton.disabled = true;
  addEpisodeButton.textContent = "Saving...";

  try {
    const { error } = await supabaseClient
      .from("anime_episodes")
      .insert({
        anime_id: animeId,
        episode_number: number,
        episode_title: title,
        watch_url: watchUrl || null,
        download_url: downloadUrl || null
      });

    if (error) throw error;

    adminEpisodeMessage.textContent = "Episode added successfully!";

    episodeNumber.value = "";
    episodeTitle.value = "";
    episodeWatchUrl.value = "";
    episodeDownloadUrl.value = "";

    if (selectedAnime?.id === animeId) {
      await loadEpisodes(animeId);
    }

  } catch (error) {
    adminEpisodeMessage.textContent =
      "Could not save episode: " + error.message;

  } finally {
    addEpisodeButton.disabled = false;
    addEpisodeButton.textContent = "Add Episode";
  }
}

addEpisodeButton.addEventListener("click", addEpisode);

// =============================================
// NAVIGATION BUTTONS
// =============================================

homeNav.addEventListener("click", showHome);
exploreNav.addEventListener("click", showHome);
myListNav.addEventListener("click", showMyList);
profileNav.addEventListener("click", showProfile);

loginButton.addEventListener("click", showLogin);
registerButton.addEventListener("click", showRegister);

backToProfile.addEventListener("click", showProfile);
backFromRegister.addEventListener("click", showProfile);

adminNavBtn.addEventListener("click", showAdmin);
backFromAdmin.addEventListener("click", showHome);

document.querySelectorAll(".nav-item").forEach(button => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".nav-item").forEach(item =>
      item.classList.remove("active")
    );

    button.classList.add("active");
  });
});

// =============================================
// WATCH AND DOWNLOAD PLACEHOLDERS
// =============================================

watchAnimeButton.addEventListener("click", () => {
  videoMessage.textContent = "Choose an episode below to watch.";
});

downloadAnimeButton.addEventListener("click", () => {
  videoMessage.textContent = "Choose an episode below to download.";
});

// =============================================
// INTERNET ARCHIVE DISCOVERY
// =============================================

async function searchArchive() {
  const searchTerm = archiveSearch.value.trim();

  if (!searchTerm) {
    archiveSearchMessage.textContent = "Enter an animation title first.";
    return;
  }

  searchArchiveButton.disabled = true;
  archiveSearchMessage.textContent = "Searching...";
  archiveResults.innerHTML = "";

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
    const items = result.response.docs || [];

    if (!items.length) {
      archiveSearchMessage.textContent = "No results found.";
      return;
    }

    archiveSearchMessage.textContent = `${items.length} results found.`;

    for (const item of items) {
      await displayArchiveItem(item);
    }

  } catch (error) {
    archiveSearchMessage.textContent =
      "Search failed. Check your internet connection.";
    console.error(error);

  } finally {
    searchArchiveButton.disabled = false;
  }
}

async function displayArchiveItem(item) {
  const card = document.createElement("div");
  card.className = "archive-result";

  const heading = document.createElement("h4");
  heading.textContent = item.title || item.identifier;

  const creator = document.createElement("p");
  creator.textContent = "Creator: " + (item.creator || "Not specified");

  const year = document.createElement("p");
  year.textContent = "Year: " + (item.year || "Unknown");

  const rights = document.createElement("p");
  rights.textContent = "Checking licence information...";

  const filesText = document.createElement("p");

  const reviewLink = document.createElement("a");
  reviewLink.href = `https://archive.org/details/${encodeURIComponent(item.identifier)}`;
  reviewLink.target = "_blank";
  reviewLink.rel = "noopener noreferrer";
  reviewLink.textContent = "Review item on Internet Archive";

  card.append(heading, creator, year, rights, filesText, reviewLink);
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

      return name.endsWith(".mp4") ||
        name.endsWith(".webm") ||
        format.includes("mpeg4");
    });

    filesText.textContent = videoFiles.length
      ? `Possible video files: ${videoFiles.length}`
      : "No supported video file found.";

    videoFiles.forEach(file => {
      const fileUrl =
        `https://archive.org/download/${encodeURIComponent(item.identifier)}/${file.name.split("/").map(encodeURIComponent).join("/")}`;

      const fileLink = document.createElement("a");
      fileLink.href = fileUrl;
      fileLink.target = "_blank";
      fileLink.rel = "noopener noreferrer";
      fileLink.textContent = "Inspect video: " + file.name;

      const selectButton = document.createElement("button");
      selectButton.type = "button";
      selectButton.textContent = "Use this video link";

      selectButton.addEventListener("click", () => {
        if (!adminEpisodeManager ||
            adminEpisodeManager.style.display === "none") {
          alert("Admin access is required.");
          return;
        }

        if (!confirm(
          "Have you personally verified that this exact video is authorised for redistribution and downloading?"
        )) return;

        episodeTitle.value = file.name;
        episodeDownloadUrl.value = fileUrl;

        adminEpisodeMessage.textContent =
          "Video link added. Check the anime ID and episode number before saving.";

        adminEpisodeManager.scrollIntoView({
          behavior: "smooth",
          block: "start"
        });
      });

      card.append(fileLink, selectButton);
    });

    const warning = document.createElement("p");
    warning.textContent =
      "A listed licence is not automatic proof of permission. Verify its terms before using this video.";

    card.appendChild(warning);

  } catch (error) {
    rights.textContent =
      "Could not verify licence or file information.";
    console.error(error);
  }
}

searchArchiveButton.addEventListener("click", searchArchive);

archiveSearch.addEventListener("keydown", event => {
  if (event.key === "Enter") searchArchive();
});

// =============================================
// START APPLICATION
// =============================================

loadAnime();
