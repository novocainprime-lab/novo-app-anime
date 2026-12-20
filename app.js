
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

// ANILIST API
const API = "https://graphql.anilist.co";

// =============================================
// HTML ELEMENTS
// =============================================

const get = id => document.getElementById(id);

const themeToggle = get("themeToggle");
const grid = get("animeGrid");
const searchInput = get("searchInput");
const categoryButtons = document.querySelectorAll(".category");

const homeSection = document.querySelector("main .section");

const homeNav = get("homeNav");
const exploreNav = get("exploreNav");
const myListNav = get("myListNav");
const profileNav = get("profileNav");

const myListPage = get("myListPage");
const myListGrid = get("myListGrid");
const emptyList = get("emptyList");

const profilePage = get("profilePage");
const loginPage = get("loginPage");
const registerPage = get("registerPage");

const loginButton = get("loginButton");
const registerButton = get("registerButton");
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
// BUILT-IN VIDEO PLAYER
const videoPlayerContainer = get("videoPlayerContainer");
const novocainPlayer = get("novocainPlayer");
const nowPlayingTitle = get("nowPlayingTitle");
const closeVideoPlayer = get("closeVideoPlayer");
// ADMIN EPISODE MANAGER
const adminEpisodeManager = get("adminEpisodeManager");
const episodeAnimeId = get("episodeAnimeId");
const episodeNumber = get("episodeNumber");
const episodeTitle = get("episodeTitle");
const episodeWatchUrl = get("episodeWatchUrl");
const episodeDownloadUrl = get("episodeDownloadUrl");
const addEpisodeButton = get("addEpisodeButton");
const adminEpisodeMessage = get("adminEpisodeMessage");
// INTERNET ARCHIVE ELEMENTS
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

const query = `
query {
  Page(page: 1, perPage: 50) {
    media(
      type: ANIME,
      isAdult: false,
      sort: TRENDING_DESC
    ) {
      id
      title {
        english
        romaji
      }
      coverImage {
        large
      }
      episodes
      averageScore
      description
      genres
      seasonYear
    }
  }
}
`;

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
      body: JSON.stringify({ query })
    });

    if (!response.ok) {
      throw new Error("Anime request failed.");
    }

    const result = await response.json();

    if (result.errors) {
      throw new Error("AniList API error.");
    }

    animeList = result.data.Page.media;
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

  if (!list.length) {
    grid.innerHTML =
      '<p class="loading">No anime found.</p>';
    return;
  }

  list.forEach(anime => {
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
      anime.genres.includes(activeCategory);

    return matchesSearch && matchesCategory;
  });

  displayAnime(filtered);
}

// =============================================
// ADVANCED ANIME SEARCH
// =============================================

let searchTimer;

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

    const searchQuery = `
      query ($search: String) {
        Page(page: 1, perPage: 50) {
          media(
            search: $search,
            type: ANIME,
            isAdult: false,
            sort: SEARCH_MATCH
          ) {
            id
            title {
              english
              romaji
            }
            coverImage {
              large
            }
            episodes
            averageScore
            description
            genres
            seasonYear
          }
        }
      }
    `;

    const response = await fetch(API, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Accept": "application/json"
      },
      body: JSON.stringify({
        query: searchQuery,
        variables: {
          search: searchTerm
        }
      })
    });

    if (!response.ok) {
      throw new Error("Search request failed.");
    }

    const result = await response.json();

    if (result.errors) {
      throw new Error("AniList search error.");
    }

    animeList = result.data.Page.media;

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
  if (episodeAnimeId) {
  episodeAnimeId.value = anime.id;
  }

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
  episodeList.innerHTML =
    "<p>Loading episodes...</p>";

  const { data, error } = await supabaseClient
    .from("anime_episodes")
    .select("*")
    .eq("anime_id", animeId)
    .order("episode_number");

  if (error) {
    episodeList.innerHTML =
      "<p>Could not load episodes.</p>";

    console.error("Episode loading error:", error);
    return;
  }

  if (!data || data.length === 0) {
    episodeList.innerHTML =
      "<p>No episodes available yet.</p>";
    return;
  }

  episodeList.innerHTML = "<h3>Episodes</h3>";
const isAdmin = await checkAdmin();
  data.forEach(episode => {
    const item = document.createElement("div");
    item.className = "episode-item";

    const title = document.createElement("p");

    title.textContent =
      `Episode ${episode.episode_number}: ${
        episode.episode_title || ""
      }`;

    const watch = document.createElement("button");
    watch.textContent = "▶ Watch";

    watch.addEventListener("click", () => {
  const videoUrl = episode.watch_url || episode.download_url;

  playEpisode(
    videoUrl,
    `Episode ${episode.episode_number}: ${episode.episode_title || ""}`
  );
});

    const download = document.createElement("button");
    download.textContent = "⬇ Download";

    download.addEventListener("click", () => {
      openEpisodeLink(episode.download_url, "download");
    });

    item.append(title, watch, download);

if (isAdmin) {
  const deleteButton = document.createElement("button");
  deleteButton.textContent = "🗑 Delete";

  deleteButton.addEventListener("click", async () => {
    const confirmDelete = confirm(
      `Delete Episode ${episode.episode_number}?`
    );

    if (!confirmDelete) return;

    const { error } = await supabaseClient
      .from("anime_episodes")
      .delete()
      .eq("id", episode.id);

    if (error) {
      alert("Could not delete episode: " + error.message);
      return;
    }

    alert("Episode deleted successfully!");
    await loadEpisodes(animeId);
  });

  item.appendChild(deleteButton);
}

episodeList.appendChild(item);
  });
}

// =============================================
// NOVOCAIN BUILT-IN VIDEO PLAYER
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

  } catch (error) {
    alert("Invalid video link.");
    console.error(error);
  }
}

// CLOSE PLAYER
closeVideoPlayer.addEventListener("click", () => {
  novocainPlayer.pause();
  novocainPlayer.removeAttribute("src");
  novocainPlayer.load();
  videoPlayerContainer.style.display = "none";
});

// =============================================
// EPISODE LINKS
// =============================================

function openEpisodeLink(url, action) {
  if (!url) {
    alert(
      `No authorised ${action} link available for this episode.`
    );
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
  return JSON.parse(
    localStorage.getItem("novocain-list") || "[]"
  );
}

function updateListButton() {
  if (!selectedAnime) return;

  const saved = getSavedList();

  const exists = saved.some(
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

  localStorage.setItem(
    "novocain-list",
    JSON.stringify(updated)
  );

  updateListButton();
});

// =============================================
// MODAL CONTROLS
// =============================================

closeModal.addEventListener("click", () => {
  modal.classList.remove("show");
});

modal.addEventListener("click", event => {
  if (event.target === modal) {
    modal.classList.remove("show");
  }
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
}

function showHome() {
  hideAllPages();
  homeSection.style.display = "block";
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

// =============================================
// RENDER MY LIST
// =============================================

function renderMyList() {
  const saved = getSavedList();

  myListGrid.innerHTML = "";

  emptyList.style.display =
    saved.length === 0 ? "block" : "none";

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
// USER REGISTRATION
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
    console.error(error);
  }
});

// =============================================
// USER SIGN IN
// =============================================

loginForm.addEventListener("submit", async event => {
  event.preventDefault();

  const email = get("loginEmail").value.trim();
  const password = get("loginPassword").value;

  try {
    const { error } =
      await supabaseClient.auth.signInWithPassword({
        email,
        password
      });

    if (error) throw error;

    alert("Welcome back to NOVOCAIN!");

    loginForm.reset();
    showProfile();

    checkAdmin();

  } catch (error) {
    alert("Sign in failed: " + error.message);
    console.error(error);
  }
});

// =============================================
// ADMIN CHECK
// =============================================

async function checkAdmin() {
  try {
    const { data: { user }, error: userError } =
      await supabaseClient.auth.getUser();

    if (userError || !user) {
      adminEpisodeManager.style.display = "none";
      return false;
    }

    const { data, error } =
      await supabaseClient.rpc("is_novocain_admin");

    if (error) throw error;

    const isAdmin = data === true;

    adminEpisodeManager.style.display =
      isAdmin ? "block" : "none";

    console.log("NOVOCAIN Admin:", isAdmin);

    return isAdmin;

  } catch (error) {
    adminEpisodeManager.style.display = "none";
    console.error("Admin verification failed:", error);
    return false;
  }
}

async function addEpisode() {
  adminEpisodeMessage.textContent = "";

  const isAdmin = await checkAdmin();

  if (!isAdmin) {
    adminEpisodeMessage.textContent =
      "Admin access required.";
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
    adminEpisodeMessage.textContent =
      "Links must use HTTPS.";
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

    adminEpisodeMessage.textContent =
      "Episode added successfully!";

    episodeNumber.value = "";
    episodeTitle.value = "";
    episodeWatchUrl.value = "";
    episodeDownloadUrl.value = "";

    if (selectedAnime && selectedAnime.id === animeId) {
      await loadEpisodes(animeId);
    }

  } catch (error) {
    adminEpisodeMessage.textContent =
      "Could not save episode: " + error.message;

    console.error(error);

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

// =============================================
// ACTIVE NAVIGATION
// =============================================

const navItems = document.querySelectorAll(".nav-item");

navItems.forEach(button => {
  button.addEventListener("click", () => {
    navItems.forEach(item =>
      item.classList.remove("active")
    );

    button.classList.add("active");
  });
});

// =============================================
// WATCH AND DOWNLOAD PLACEHOLDERS
// =============================================

watchAnimeButton.addEventListener("click", () => {
  videoMessage.textContent =
    "Choose an episode below to watch.";
});

downloadAnimeButton.addEventListener("click", () => {
  videoMessage.textContent =
    "Choose an episode below to download.";
});

// =============================================
// START APPLICATION
// =============================================

// =============================================
// INTERNET ARCHIVE DISCOVERY
// =============================================

async function searchArchive() {
  const searchTerm = archiveSearch.value.trim();

  if (!searchTerm) {
    archiveSearchMessage.textContent =
      "Enter an animation title first.";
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
      archiveSearchMessage.textContent =
        "No results found. Try another title.";
      return;
    }

    archiveSearchMessage.textContent =
      `${items.length} results found.`;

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

// =============================================
// DISPLAY ARCHIVE RESULTS
// =============================================

async function displayArchiveItem(item) {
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

    if (license) {
      rights.textContent = "Licence listed: " + license;
    } else if (rightsText) {
      rights.textContent = "Rights statement: " + rightsText;
    } else {
      rights.textContent =
        "No clear licence found. Permission must be verified.";
    }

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

        const permission = confirm(
          "Have you personally verified that this exact video is authorised for redistribution and downloading?"
        );

        if (!permission) return;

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

checkAdmin();
loadAnime();
