import "./style.css";

const app = document.querySelector("#app");
const params = new URLSearchParams(window.location.search);
const apiKey = import.meta.env.VITE_YOUTUBE_API_KEY || "";

app.innerHTML = `
  <aside class="sidebar">
    <div class="brand"><span class="brand-mark">m</span><span>MallowTube</span></div>
    <nav>
      <button class="nav-item active" data-view="home"><span>⌂</span> Home</button>
      <button class="nav-item" data-view="search"><span>⌕</span> Explore</button>
      <button class="nav-item" data-view="subscriptions"><span>▤</span> Subscriptions</button>
      <div class="nav-label">YOU</div>
      <button class="nav-item" data-view="history"><span>◷</span> History</button>
      <button class="nav-item" data-view="playlists"><span>▣</span> Playlists</button>
    </nav>
    <div class="sidebar-bottom"><div class="account-avatar">G</div><div><strong>Not signed in</strong><small>Google account</small></div><button id="signin" class="signin-small">Sign in</button></div>
  </aside>
  <main class="main">
    <header class="topbar">
      <div class="mobile-brand">mallowtube</div>
      <form id="search-form" class="search"><input id="search-input" placeholder="Search YouTube" autocomplete="off"><button aria-label="Search">⌕</button></form>
      <button id="signin-top" class="signin">Sign in with Google</button>
    </header>
    <section class="content">
      <div class="welcome"><div><p class="eyebrow">YOUR VIDEO SPACE</p><h1>Good videos.<br><span>Less clutter.</span></h1><p class="subhead">A calmer way to explore YouTube.</p></div><div class="welcome-art">m<span>✦</span></div></div>
      <div class="section-heading"><div><h2 id="section-title">Explore videos</h2><p id="section-subtitle">Search YouTube to find something to watch.</p></div><span class="official">OFFICIAL YOUTUBE PLAYER</span></div>
      <div id="results" class="results empty"><div class="empty-icon">⌕</div><h3>What are you in the mood for?</h3><p>Search for creators, topics, music, tutorials and more.</p></div>
      <section id="player-section" class="player-section hidden">
        <div class="player-wrap"><iframe id="player" title="YouTube video player" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>
        <div class="player-caption"><h2 id="now-title"></h2><a id="open-youtube" target="_blank" rel="noreferrer">Open on YouTube ↗</a></div>
      </section>
    </section>
  </main>
`;

const results = document.querySelector("#results");
const playerSection = document.querySelector("#player-section");
const player = document.querySelector("#player");

function showMessage(title, message) {
  results.className = "results empty";
  results.innerHTML = `<div class="empty-icon">✦</div><h3>${title}</h3><p>${message}</p>`;
}
function playVideo(video) {
  player.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(video.id)}?autoplay=1&rel=0`;
  document.querySelector("#now-title").textContent = video.title;
  document.querySelector("#open-youtube").href = `https://www.youtube.com/watch?v=${encodeURIComponent(video.id)}`;
  playerSection.classList.remove("hidden");
  playerSection.scrollIntoView({behavior:"smooth", block:"start"});
}
function renderVideos(items) {
  results.className = "results";
  results.innerHTML = items.map(item => {
    const video = item.id?.videoId ? {id:item.id.videoId,title:item.snippet.title,channel:item.snippet.channelTitle,thumb:item.snippet.thumbnails.medium?.url || item.snippet.thumbnails.default.url,date:item.snippet.publishedAt} : item;
    return `<button class="video-card" data-video="${encodeURIComponent(JSON.stringify(video))}">
      <div class="thumbnail"><img src="${video.thumb}" alt=""><span class="play">▶</span></div>
      <div class="video-meta"><div class="channel-avatar">${(video.channel || "Y").slice(0,1).toUpperCase()}</div><div><h3>${escapeHtml(video.title)}</h3><p>${escapeHtml(video.channel || "")}</p><small>${video.date ? new Date(video.date).toLocaleDateString() : ""}</small></div></div>
    </button>`;
  }).join("");
  results.querySelectorAll(".video-card").forEach(card => card.addEventListener("click", () => playVideo(JSON.parse(decodeURIComponent(card.dataset.video)))));
}
function escapeHtml(value="") {
  return String(value).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
document.querySelector("#search-form").addEventListener("submit", async event => {
  event.preventDefault();
  const query = document.querySelector("#search-input").value.trim();
  if (!query) return;
  document.querySelector("#section-title").textContent = `Results for “${query}”`;
  document.querySelector("#section-subtitle").textContent = "Searching YouTube…";
  if (!apiKey) {
    showMessage("Search is almost ready", "Add a YouTube Data API v3 key as VITE_YOUTUBE_API_KEY in your local .env file to enable search. The official player can still play videos once a video ID is provided.");
    document.querySelector("#section-subtitle").textContent = "API key required";
    return;
  }
  try {
    const url = new URL("https://www.googleapis.com/youtube/v3/search");
    url.search = new URLSearchParams({part:"snippet",type:"video",maxResults:"24",q:query,key:apiKey});
    const response = await fetch(url);
    if (!response.ok) throw new Error((await response.json()).error?.message || "YouTube search failed");
    const data = await response.json();
    document.querySelector("#section-subtitle").textContent = `${data.pageInfo.totalResults.toLocaleString()} results from YouTube`;
    renderVideos(data.items);
  } catch (error) {
    showMessage("Couldn't load results", error.message);
  }
});
document.querySelectorAll("[data-view]").forEach(button => button.addEventListener("click", () => {
  document.querySelectorAll("[data-view]").forEach(item => item.classList.toggle("active", item === button));
  const view = button.dataset.view;
  document.querySelector("#section-title").textContent = ({home:"Explore videos",search:"Search YouTube",subscriptions:"Subscriptions",history:"Watch history",playlists:"Your playlists"})[view];
  showMessage(view === "home" ? "What are you in the mood for?" : "Google sign-in is coming next", view === "home" ? "Search YouTube to find something to watch." : "This section needs the Google OAuth setup and YouTube account permissions.");
}));
for (const id of ["signin","signin-top"]) document.getElementById(id).addEventListener("click", () => {
  showMessage("Google sign-in setup required", "To securely connect your account, the app needs its own Google OAuth desktop client ID and registered redirect flow. No password is collected by MallowTube.");
});
