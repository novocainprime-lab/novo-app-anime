
const discoverySearch = document.getElementById("discoverySearch");
const discoveryButton = document.getElementById("discoverySearchButton");
const discoveryStatus = document.getElementById("discoveryStatus");
const discoveryResults = document.getElementById("discoveryResults");

const peerTubeInput = document.getElementById("peerTubeInstance");

function discoveryMessage(message) {
  discoveryStatus.textContent = message;
}

function discoveryCard(source, title, description, videoUrl, pageUrl, licence) {
  const card = document.createElement("div");
  card.style.cssText =
    "padding:14px;margin:12px 0;border:1px solid #888;border-radius:12px;overflow-wrap:anywhere;";

  const heading = document.createElement("h4");
  heading.textContent = title || "Untitled video";

  const details = document.createElement("p");
  details.textContent =
    source + " • " + (licence || "Licence not verified") +
    (description ? " • " + description : "");

  const pageLink = document.createElement("a");
  pageLink.href = pageUrl;
  pageLink.target = "_blank";
  pageLink.rel = "noopener noreferrer";
  pageLink.textContent = "Review source and licence";

  const videoLink = document.createElement("a");
  videoLink.href = videoUrl;
  videoLink.target = "_blank";
  videoLink.rel = "noopener noreferrer";
  videoLink.textContent = "Open video file";
  videoLink.style.display = "block";

  const useButton = document.createElement("button");
  useButton.type = "button";
  useButton.textContent = "Use as episode download URL";

  useButton.addEventListener("click", () => {
    const allowed = confirm(
      "Have you personally checked that this video may legally be redistributed and downloaded through NOVOCAIN?"
    );

    if (!allowed) return;

    const urlField = document.getElementById("episodeDownloadUrl");
    if (urlField) urlField.value = videoUrl;

    const titleField = document.getElementById("episodeTitle");
    if (titleField && !titleField.value.trim()) {
      titleField.value = title || "";
    }

    discoveryMessage(
      "URL selected. Verify the licence and episode details before adding it."
    );
  });

  card.append(heading, details, pageLink, videoLink, useButton);
  discoveryResults.appendChild(card);
}

async function searchInternetArchive(query) {
  const searchUrl =
    "https://archive.org/advancedsearch.php?q=" +
    encodeURIComponent(query + " AND mediatype:movies") +
    "&fl[]=identifier,title&rows=8&page=1&output=json";

  const response = await fetch(searchUrl);
  if (!response.ok) throw new Error("Internet Archive search failed");

  const data = await response.json();
  const items = data.response?.docs || [];

  for (const item of items) {
    try {
      const metadataResponse = await fetch(
        "https://archive.org/metadata/" + encodeURIComponent(item.identifier)
      );

      if (!metadataResponse.ok) continue;

      const metadata = await metadataResponse.json();
      const files = metadata.files || [];

      const video = files.find(file =>
        /\.(mp4|webm|ogv|mpeg4)$/i.test(file.name || "") &&
        !file.name.includes("_")
      );

      if (!video) continue;

      const rights =
        metadata.metadata?.licenseurl ||
        metadata.metadata?.rights ||
        metadata.metadata?.license ||
        "Licence not verified";

      const videoUrl =
        "https://archive.org/download/" +
        encodeURIComponent(item.identifier) +
        "/" +
        encodeURIComponent(video.name);

      discoveryCard(
        "Internet Archive",
        item.title,
        item.identifier,
        videoUrl,
        "https://archive.org/details/" + encodeURIComponent(item.identifier),
        rights
      );
    } catch (error) {
      console.warn("Archive item skipped:", error);
    }
  }
}

async function searchWikimedia(query) {
  const api = new URL("https://commons.wikimedia.org/w/api.php");

  api.search = api.search; // No effect; URL parameters are set below.
  api.searchParams.set("action", "query");
  api.searchParams.set("generator", "search");
  api.searchParams.set("gsrsearch", query + " filetype:video");
  api.searchParams.set("gsrnamespace", "6");
  api.searchParams.set("gsrlimit", "8");
  api.searchParams.set("prop", "imageinfo");
  api.searchParams.set("iiprop", "url|extmetadata");
  api.searchParams.set("format", "json");
  api.searchParams.set("origin", "*");

  const response = await fetch(api);
  if (!response.ok) throw new Error("Wikimedia search failed");

  const data = await response.json();
  const pages = Object.values(data.query?.pages || {});

  for (const page of pages) {
    const info = page.imageinfo?.[0];
    if (!info?.url || !/\.(mp4|webm|ogv)$/i.test(info.url)) continue;

    const metadata = info.extmetadata || {};
    const licence =
      metadata.LicenseShortName?.value ||
      metadata.UsageTerms?.value ||
      "Licence not verified";

    discoveryCard(
      "Wikimedia Commons",
      page.title,
      "",
      info.url,
      info.descriptionurl || "https://commons.wikimedia.org/",
      licence
    );
  }
}

async function searchPeerTube(query) {
  const instance = peerTubeInput.value.trim().replace(/\/+$/, "");

  if (!instance.startsWith("https://")) {
    throw new Error("PeerTube instance must use HTTPS");
  }

  const api = new URL(instance + "/api/v1/search/videos");
  api.searchParams.set("search", query);
  api.searchParams.set("count", "8");
  api.searchParams.set("sort", "-match");

  const response = await fetch(api);
  if (!response.ok) throw new Error("PeerTube search failed");

  const data = await response.json();

  for (const item of data.data || []) {
    const videoUrl = item.files?.find(file =>
      /\.(mp4|webm)$/i.test(file.fileUrl || "")
    )?.fileUrl;

    if (!videoUrl) continue;

    discoveryCard(
      "PeerTube",
      item.name,
      item.description || "",
      videoUrl,
      item.url || instance,
      "Check the creator's licence"
    );
  }
}

async function runDiscovery() {
  const query = discoverySearch.value.trim();

  if (!query) {
    discoveryMessage("Enter an animation title first.");
    return;
  }

  discoveryResults.replaceChildren();
  discoveryMessage("Searching available sources...");

  const sources = [
    ["Internet Archive", () => searchInternetArchive(query)],
    ["Wikimedia Commons", () => searchWikimedia(query)],
    ["PeerTube", () => searchPeerTube(query)]
  ];

  const outcomes = await Promise.allSettled(
    sources.map(async ([name, search]) => {
      await search();
      return name;
    })
  );

  const failed = outcomes
    .filter(result => result.status === "rejected")
    .length;

  if (!discoveryResults.children.length) {
    discoveryMessage(
      "No usable video files found. Some sources may be unavailable or have no matching videos."
    );
  } else {
    discoveryMessage(
      "Search finished. Review every result's licence before using it. " +
      failed + " source(s) could not be searched."
    );
  }
}

if (discoveryButton) {
  discoveryButton.addEventListener("click", runDiscovery);
}

if (discoverySearch) {
  discoverySearch.addEventListener("keydown", event => {
    if (event.key === "Enter") runDiscovery();
  });
}
