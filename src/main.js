import "./style.css";
import { invoke } from "@tauri-apps/api/core";

const app = document.querySelector("#app");
const apiKey = import.meta.env.VITE_YOUTUBE_API_KEY || "";
const MALLOW_ICON = new URL("../layout-ui/Mallowtubeicon.png", import.meta.url).href;
const HOME_BUTTON = new URL("../layout-ui/Home Button.png", import.meta.url).href;
const SHORTS_BUTTON = new URL("../layout-ui/shorts button.png", import.meta.url).href;

app.innerHTML = `
  <aside class="sidebar">
    <div class="brand"><img class="brand-icon" src="${MALLOW_ICON}" alt="MallowTube"><span>YouTube</span></div>
    <nav>
      <button class="nav-item active" data-view="home"><img src="${HOME_BUTTON}" alt=""> Home</button>
      <button class="nav-item" data-view="shorts"><img src="${SHORTS_BUTTON}" alt=""> Shorts</button>
      <div class="nav-divider"></div><div class="nav-label">Subscriptions <span>›</span></div><div id="subscription-list"></div>
      <div class="nav-divider"></div><div class="nav-label">You <span>›</span></div>
      <button class="nav-item" data-view="history"><span>◷</span> History</button><button class="nav-item" data-view="playlists"><span>▤</span> Playlists</button><button class="nav-item" data-view="playlists"><span>◷</span> Watch later</button><button class="nav-item" data-view="playlists"><span>♡</span> Liked videos</button><button class="nav-item" data-view="playlists"><span>▣</span> Your videos</button><button class="nav-item"><span>↓</span> Downloads</button>
    </nav>
    <div class="sidebar-bottom"><div class="account-avatar" id="account-avatar">G</div><div class="account-copy"><strong id="account-name">Not signed in</strong><small id="account-email">Google account</small></div><button id="signin" class="signin-small">Sign in</button><button id="signout" class="signin-small hidden">Sign out</button></div>
  </aside>
  <main class="main">
    <header class="topbar">
      <button class="menu-button" aria-label="Menu">☰</button>
      <form id="search-form" class="search" role="search">
        <input id="search-input" placeholder="Search" autocomplete="off" aria-label="Search YouTube">
        <button aria-label="Search">⌕</button>
        <div id="search-suggestions" class="search-suggestions hidden"></div>
      </form>
      <div class="top-actions"><button class="create-button">＋ Create</button><button class="bell-button" aria-label="Notifications">♧</button><button id="signin-top" class="profile-button">G</button></div>
    </header>
    <section class="content home-content" id="home-view">
<div class="topic-row"><button>＋ Custom feed</button><button class="selected">All</button><button>Gaming</button><button>Wardogs</button><button>Mods</button><button>Minecraft modding</button><button>Arma Reforger</button><button>Role-playing</button><button>Audio commentaries</button><button>Game engines</button><button>Music</button><button>Grand Theft Auto VI</button><button>Live</button></div>
<div id="home-feed" class="home-feed"><div class="loading-state">Loading videos for you…</div></div>
<section class="home-shorts"><h2><img src="${SHORTS_BUTTON}" alt=""> Shorts</h2><div id="home-shorts-feed" class="home-shorts-grid"></div></section>
</section>
    <section class="content hidden" id="search-view">
      <div class="search-page-intro"><p class="eyebrow">FIND YOUR NEXT FAVORITE</p><h1>Search YouTube</h1><p>Creators, music, gaming, tutorials and everything in between.</p></div>
      <div id="search-results" class="search-results"><div class="empty-state"><span>⌕</span><h2>What are you looking for?</h2><p>Type something in the search bar above to get started.</p></div></div>
    </section>
    <section class="content hidden" id="shorts-view"><div class="search-page-intro shorts-heading"><div><p class="eyebrow">QUICK WATCH</p><h1>Shorts</h1><p>Scroll through short videos. Use the down arrow or your ↓ key for the next Short.</p></div><button id="shorts-next" class="shorts-next" type="button" aria-label="Next Short">↓</button></div><div id="shorts-feed" class="shorts-feed"><div class="loading-state">Loading Shorts…</div></div></section>
    <section class="content hidden" id="video-view">
      <button id="back-to-results" class="back-button">← Back to videos</button>
      <div class="watch-layout">
        <div class="watch-primary">
          <div class="player-wrap"><iframe id="player" title="YouTube video player" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>
          <div class="player-caption"><div><h1 id="now-title"></h1><p id="now-channel"></p></div><a id="open-youtube" target="_blank" rel="noreferrer">Watch on YouTube ↗</a></div>
          <div class="watch-actions"><button id="copy-video">↗ Share</button><button id="copy-video-link">▣ Copy link</button><button id="video-comments">▤ Comments</button></div>
        </div>
        <aside class="watch-sidebar"><h2>Up next</h2><div id="up-next"></div></aside>
      </div>
    </section>
    <section class="content hidden" id="other-view"><div class="empty-state"><span>✦</span><h2 id="other-title">Coming soon</h2><p id="other-message">Sign in with Google to connect this section to your YouTube account.</p><button id="import-history" class="primary-button hidden" type="button">Import YouTube watch history</button><input id="history-import-file" class="hidden" type="file" accept=".json,application/json"></div></section>
  </main>
`;

// Persistent mini-player and read-only comments panel.
document.body.insertAdjacentHTML("beforeend", `
  <aside id="mini-player" class="mini-player hidden" aria-label="Mini player">
    <div class="mini-player-toolbar"><button id="mini-expand" title="Return to video">↗</button><button id="mini-close" title="Close player">×</button></div>
    <div id="mini-player-host"></div><button id="mini-toggle" class="mini-toggle" title="Pause or play">Ⅱ</button>
  </aside>
  <section id="comments-panel" class="comments-panel hidden" role="dialog" aria-modal="true" aria-label="Comments">
    <div class="comments-header"><h2 id="comments-title">Comments</h2><button id="comments-close" aria-label="Close comments">×</button></div>
    <div id="comments-content" class="comments-content"><p>Loading comments…</p></div>
  </section>`);
const miniPlayer=document.querySelector("#mini-player");
const miniHost=document.querySelector("#mini-player-host");
const playerHome=document.querySelector(".player-wrap");
const commentsPanel=document.querySelector("#comments-panel");
function sendPlayerCommand(command) { player.contentWindow?.postMessage(JSON.stringify({event:"command",func:command,args:[]}),"*"); }
function showMiniPlayer() { if(!activeVideo||!player.src)return; miniHost.appendChild(player);miniPlayer.classList.remove("hidden"); }
function restoreFullPlayer() { if(player.parentElement!==playerHome)playerHome.appendChild(player);miniPlayer.classList.add("hidden"); }
function closePlayer() { player.src="";activeVideo=null;miniPlayer.classList.add("hidden"); }
async function showComments(video,kind="video") {
 if(!video?.id)return;
 document.querySelector("#comments-title").textContent="Comments";
 document.querySelector("#comments-content").innerHTML='<p class="comments-loading">Loading comments…</p>';
 commentsPanel.classList.remove("hidden");
 try {
  const data=await youtubeRequest("commentThreads",{part:"snippet,replies",videoId:video.id,order:"relevance",maxResults:"20"});
  const rows=data.items||[];
  document.querySelector("#comments-content").innerHTML=rows.length?rows.map(item=>{
   const comment=item.snippet?.topLevelComment?.snippet||{}, replies=Number(item.snippet?.totalReplyCount||0);
   return '<article class="comment-item"><div class="comment-avatar">'+(comment.authorProfileImageUrl?'<img src="'+escapeHtml(comment.authorProfileImageUrl)+'" alt="">':'●')+'</div><div><strong>'+escapeHtml(comment.authorDisplayName||"YouTube user")+'</strong><p>'+escapeHtml(comment.textDisplay||comment.textOriginal||"")+'</p><small>'+escapeHtml(comment.likeCount||0)+' likes'+(replies?' · '+replies+' replies':'')+'</small></div></article>';
  }).join(""):'<p class="comments-empty">No public comments are available for this '+kind+'.</p>';
 } catch(error) { document.querySelector("#comments-content").innerHTML='<p class="comments-empty">'+escapeHtml(error.message||"Comments could not be loaded. Comments may be disabled for this video.")+'</p>'; }
}
document.querySelector("#comments-close").addEventListener("click",()=>commentsPanel.classList.add("hidden"));
document.querySelector("#mini-close").addEventListener("click",closePlayer);
document.querySelector("#mini-expand").addEventListener("click",()=>{restoreFullPlayer();setView("video");});
document.querySelector("#mini-toggle").addEventListener("click",()=>{
 const button=document.querySelector("#mini-toggle"),paused=button.dataset.paused==="true";
 sendPlayerCommand(paused?"playVideo":"pauseVideo");button.dataset.paused=String(!paused);button.textContent=paused?"Ⅱ":"▶";
});
const homeView = document.querySelector("#home-view");
const searchView = document.querySelector("#search-view");
document.querySelector("#home-feed").addEventListener("click",event=>{const card=event.target.closest("[data-video-id]");if(!card)return;const video=currentVideos.find(item=>item.id===card.dataset.videoId);if(video)playVideo(video);});
const videoView = document.querySelector("#video-view");
const shortsView = document.querySelector("#shorts-view");
const otherView = document.querySelector("#other-view");
const searchInput = document.querySelector("#search-input");
const suggestions = document.querySelector("#search-suggestions");
const searchResults = document.querySelector("#search-results");
const player = document.querySelector("#player");
let googleProfile = null;
let currentVideos = [];
let previousView = "home";
let activeVideo = null;
let searchTimer = null;
let accountSubscriptions = [];
let accountLikedVideos = [];
let importedWatchHistory = JSON.parse(localStorage.getItem("mallowtube-watch-history") || "[]");
let watchedVideoIds = new Set(JSON.parse(localStorage.getItem("mallowtube-watched-ids") || "[]"));

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
function setView(view) {
  if(view==="video") restoreFullPlayer();
  else if(activeVideo && player.src && player.parentElement===playerHome) showMiniPlayer();
  if(view!=="shorts") {
    document.querySelectorAll("#shorts-feed .short-player-slot").forEach(slot=>{slot.innerHTML="";});
    document.querySelectorAll("#shorts-feed .short-card").forEach(card=>card.classList.remove("is-playing"));
  }
  [homeView, searchView, shortsView, videoView, otherView].forEach(section => section.classList.add("hidden"));
  const target = ({home:homeView,search:searchView,shorts:shortsView,video:videoView,other:otherView})[view];
  target?.classList.remove("hidden");
  document.querySelectorAll("[data-view]").forEach(button => button.classList.toggle("active", button.dataset.view === view));
  suggestions.classList.add("hidden");
  if (view === "search") setTimeout(() => searchInput.focus(), 30);
}
function normalizeVideo(item) {
  const id = typeof item.id === "string" ? item.id : item.id?.videoId;
  return {id,title:item.snippet?.title || "Untitled video",channel:item.snippet?.channelTitle || "YouTube creator",channelId:item.snippet?.channelId || "",thumb:item.snippet?.thumbnails?.medium?.url || item.snippet?.thumbnails?.high?.url || item.snippet?.thumbnails?.default?.url || "",date:item.snippet?.publishedAt || "",avatar:"",subscribers:""};
}
function videoCard(video, compact = false) {
  return `<button class="video-card ${compact ? "compact" : ""}" data-video-id="${escapeHtml(video.id)}" data-channel-id="${escapeHtml(video.channelId || "")}" data-channel-name="${escapeHtml(video.channel || "")}">
    <div class="thumbnail"><img src="${escapeHtml(video.thumb)}" alt="" loading="lazy"><span class="play">▶</span><span class="card-duration">▶</span></div>
    <div class="video-meta"><div class="channel-avatar">${video.avatar ? `<img src="${escapeHtml(video.avatar)}" alt="" loading="lazy">` : escapeHtml((video.channel || "Y").slice(0,1).toUpperCase())}</div><div><h3>${escapeHtml(video.title)}</h3><p>${escapeHtml(video.channel)}</p><small>${video.subscribers ? `${escapeHtml(video.subscribers)} subscribers · ` : ""}${video.date ? new Date(video.date).toLocaleDateString() : "YouTube"}</small></div></div>
  </button>`;
}
function wireCards(container) {
  container.querySelectorAll("[data-video-id]").forEach(card => card.addEventListener("click", event => {
    if (event.target.closest(".video-meta") && card.dataset.channelId) { event.preventDefault(); event.stopPropagation(); loadChannel(card.dataset.channelId, card.dataset.channelName); return; }
    const video = currentVideos.find(item => item.id === card.dataset.videoId); if (video) playVideo(video);
  }));
}
function compactCount(value) { const n=Number(value); if (!Number.isFinite(n)) return ""; if(n>=1e9)return (n/1e9).toFixed(1).replace(/\.0$/,"")+"B"; if(n>=1e6)return (n/1e6).toFixed(1).replace(/\.0$/,"")+"M"; if(n>=1e3)return (n/1e3).toFixed(1).replace(/\.0$/,"")+"K"; return String(n); }
async function enrichChannels(videos) {
  const ids=[...new Set(videos.map(v=>v.channelId).filter(Boolean))].slice(0,50);
  if(!ids.length)return videos;
  try { const data=await youtubeRequest("channels",{part:"snippet,statistics",id:ids.join(",")}); const byId=new Map((data.items||[]).map(ch=>[ch.id,{avatar:ch.snippet?.thumbnails?.high?.url||ch.snippet?.thumbnails?.medium?.url||ch.snippet?.thumbnails?.default?.url||"",subscribers:ch.statistics?.hiddenSubscriberCount?"":compactCount(ch.statistics?.subscriberCount)}])); videos.forEach(v=>Object.assign(v,byId.get(v.channelId)||{})); } catch(error) { console.warn("Channel details unavailable",error); }
  return videos;
}
function renderShelf(title, videos, subtitle = "") {
  if (!videos.length) return "";
  return `<section class="shelf"><div class="shelf-heading"><div><h2>${title}</h2>${subtitle ? `<p>${subtitle}</p>` : ""}</div><span class="shelf-arrow">›</span></div><div class="shelf-row">${videos.map(v => videoCard(v)).join("")}</div></section>`;
}
async function youtubeRequest(endpoint, params) {
  if (!apiKey) throw new Error("Your YouTube Data API key is not configured in this build.");
  const url = new URL(`https://www.googleapis.com/youtube/v3/${endpoint}`);
  url.search = new URLSearchParams({...params,key:apiKey});
  const token = await invoke("google_get_access_token").catch(() => null);
  const response = await fetch(url, {headers: token ? {Authorization: `Bearer ${token}`} : {}});
  const data = await response.json();
  if (!response.ok) throw new Error(data.error?.message || "YouTube request failed");
  return data;
}
async function loadHome() {
 const feed=document.querySelector('#home-feed');
 try {
  let items=[];
  if(accountSubscriptions.length) {
   const results=await Promise.allSettled(accountSubscriptions.slice(0,10).map(sub=>youtubeRequest('search',{part:'snippet',type:'video',channelId:sub.id,order:'date',maxResults:'4'})));
   for(const r of results) if(r.status==='fulfilled') items.push(...(r.value.items||[]).map(normalizeVideo));
  }
  const seen=new Set(watchedVideoIds);
  let unique=[...new Map(items.filter(v=>v.id&&!seen.has(v.id)).map(v=>[v.id,v])).values()];
  if(unique.length<12) {
   const trending=await youtubeRequest('videos',{part:'snippet',chart:'mostPopular',regionCode:'US',maxResults:'24'});
   for(const v of (trending.items||[]).map(normalizeVideo)) if(!seen.has(v.id)&&!unique.some(x=>x.id===v.id)) unique.push(v);
  }
  currentVideos=unique; await enrichChannels(currentVideos);
  feed.innerHTML='<h2 class="recommendation-heading">'+(accountSubscriptions.length?'New from your subscriptions':'Recommended for you')+'</h2><div class="home-video-grid">'+currentVideos.slice(0,24).map(v=>videoCard(v)).join('')+'</div>'; wireCards(feed);
  const sd=await youtubeRequest('search',{part:'snippet',type:'video',videoDuration:'short',order:'viewCount',maxResults:'6',q:'shorts'});
  const shorts=(sd.items||[]).map(normalizeVideo); const sf=document.querySelector('#home-shorts-feed');
  sf.innerHTML=shorts.map((v,i)=>'<button class="home-short-card" data-short-i="'+i+'" data-video-id="'+escapeHtml(v.id)+'"><img src="'+escapeHtml(v.thumb)+'" alt="" loading="lazy" referrerpolicy="no-referrer"><span>'+escapeHtml(v.title)+'</span></button>').join('');
  sf.querySelectorAll('[data-video-id]').forEach(card=>card.addEventListener('click',()=>{const v=shorts[Number(card.dataset.shortI)];if(v)playVideo(v,{isShort:true});}));
 } catch(error) { feed.innerHTML='<div class="empty-state"><h2>Could not load YouTube videos</h2><p>'+escapeHtml(error.message)+'</p></div>'; }
}
async function renderSearch(items, query) {
  currentVideos = items.map(normalizeVideo);
  await enrichChannels(currentVideos);
  searchResults.innerHTML = `<div class="search-result-heading"><h2>Results for “${escapeHtml(query)}”</h2><span>${items.length} videos</span></div><div class="results-grid">${currentVideos.map(v => videoCard(v)).join("")}</div>`;
  wireCards(searchResults);
}
async function runSearch(query) {
  if (!query.trim()) return;
  setView("search");
  searchResults.innerHTML = `<div class="loading-state">Searching YouTube for “${escapeHtml(query)}”…</div>`;
  try {
    const data = await youtubeRequest("search", {part:"snippet",type:"video",maxResults:"30",q:query});
    await renderSearch(data.items || [], query);
  } catch (error) {
    searchResults.innerHTML = `<div class="empty-state"><span>!</span><h2>Couldn't load results</h2><p>${escapeHtml(error.message)}</p></div>`;
  }
}
function playVideo(video, options = {}) {
  previousView = !shortsView.classList.contains("hidden") ? "shorts" : (!searchView.classList.contains("hidden") ? "search" : "home");
  activeVideo = video;
  watchedVideoIds.add(video.id);
  localStorage.setItem("mallowtube-watched-ids", JSON.stringify([...watchedVideoIds].slice(-2000)));
  document.querySelector(".player-wrap")?.classList.toggle("short-player", Boolean(options.isShort));
  player.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(video.id)}?autoplay=1&rel=0&vq=hd1080&playsinline=1&enablejsapi=1`;
  document.querySelector("#now-title").textContent = video.title;
  document.querySelector("#now-channel").textContent = video.channel;
  document.querySelector("#open-youtube").href = `https://www.youtube.com/watch?v=${encodeURIComponent(video.id)}`;
  const upNext = currentVideos.filter(v => v.id !== video.id).slice(0,6);
  document.querySelector("#up-next").innerHTML = upNext.map(v => videoCard(v,true)).join("");
  setView("video");
  wireCards(document.querySelector("#up-next"));
  window.scrollTo({top:0,behavior:"smooth"});
}
document.querySelector("#back-to-results").addEventListener("click", () => {
  setView(previousView);
});
document.querySelector("#search-form").addEventListener("submit", event => {
  event.preventDefault();
  const query = searchInput.value.trim();
  suggestions.classList.add("hidden");
  if (query) runSearch(query);
});
searchInput.addEventListener("focus", () => {
  suggestions.innerHTML = `<button type="button" data-suggestion="popular videos">⌕ <span>Popular videos</span></button><button type="button" data-suggestion="gaming">⌕ <span>Gaming</span></button><button type="button" data-suggestion="music">⌕ <span>Music</span></button>`;
  suggestions.classList.remove("hidden");
  suggestions.querySelectorAll("[data-suggestion]").forEach(button => button.addEventListener("click", () => {
    searchInput.value = button.dataset.suggestion;
    runSearch(searchInput.value);
  }));
});
searchInput.addEventListener("input", () => {
  clearTimeout(searchTimer);
  const query = searchInput.value.trim();
  if (!query) return;
  searchTimer = setTimeout(() => {
    suggestions.innerHTML = `<button type="button" data-suggestion="${escapeHtml(query)}">⌕ <span>Search for “${escapeHtml(query)}”</span></button>`;
    suggestions.classList.remove("hidden");
    suggestions.querySelector("[data-suggestion]").addEventListener("click", () => runSearch(query));
  }, 180);
});
document.addEventListener("click", event => {
  if (!event.target.closest(".search")) suggestions.classList.add("hidden");
});
document.querySelectorAll(".topic-row button").forEach(button=>button.addEventListener("click",()=>{document.querySelectorAll(".topic-row button").forEach(item=>item.classList.remove("selected"));button.classList.add("selected");const topic=button.textContent.trim().replace(/^＋\\s*/,"");if(topic==="All"||topic==="Custom feed"){loadHome();return;}runSearch(topic);}));
document.querySelectorAll("[data-view]").forEach(button => button.addEventListener("click", () => {
  const view = button.dataset.view;
  if (view === "home" || view === "search" || view === "shorts") { setView(view); if (view === "shorts") loadShorts(); }
  else {
    document.querySelector("#other-title").textContent = ({subscriptions:"Your subscriptions",history:"Watch history",playlists:"Your playlists"})[view] || "Coming soon";
    document.querySelector("#other-message").textContent = "Connect your Google account to bring your YouTube subscriptions, history and playlists into MallowTube.";
    setView("other");
  }
}));
async function syncYouTubeAccount() {
  try {
    const [subsResult, likesResult] = await Promise.allSettled([
      youtubeRequest("subscriptions", {part:"snippet",mine:"true",maxResults:"50",order:"alphabetical"}),
      youtubeRequest("playlistItems", {part:"snippet,contentDetails",playlistId:"LL",maxResults:"50"})
    ]);
    const subs = subsResult.status === "fulfilled" ? subsResult.value : {items:[]};
    const likes = likesResult.status === "fulfilled" ? likesResult.value : {items:[]};
    accountSubscriptions = (subs.items || []).map(item => ({
      id:item.snippet?.resourceId?.channelId,
      title:item.snippet?.title || "Subscribed channel",
      avatar:item.snippet?.thumbnails?.high?.url || item.snippet?.thumbnails?.medium?.url || item.snippet?.thumbnails?.default?.url || ""
    }));
    const subscriptionList = document.querySelector("#subscription-list");
    const renderSubscriptions = (showAll = false) => {
      const visible = showAll ? accountSubscriptions : accountSubscriptions.slice(0, 5);
      subscriptionList.innerHTML = visible.map(sub => `<button class="nav-item sub-item" data-channel-id="${escapeHtml(sub.id || "")}" data-channel-name="${escapeHtml(sub.title)}" title="${escapeHtml(sub.title)}"><img class="subscription-avatar" src="${escapeHtml(sub.avatar)}" alt="">${escapeHtml(sub.title)}</button>`).join("") + (accountSubscriptions.length > 5 ? `<button class="show-all-subs" type="button">${showAll ? "Show less" : "Show all"}</button>` : "");
      subscriptionList.querySelectorAll("[data-channel-id]").forEach(button => button.addEventListener("click", () => loadChannel(button.dataset.channelId, button.dataset.channelName, false)));
      subscriptionList.querySelector(".show-all-subs")?.addEventListener("click", () => renderSubscriptions(!showAll));
    };
    renderSubscriptions();
    accountLikedVideos = (likes.items || []).map(item => ({
      id:item.contentDetails?.videoId,
      title:item.snippet?.title || "Liked video",
      channel:item.snippet?.videoOwnerChannelTitle || item.snippet?.channelTitle || "YouTube creator",
      thumb:item.snippet?.thumbnails?.medium?.url || item.snippet?.thumbnails?.default?.url || "",
      channelId:item.snippet?.videoOwnerChannelId || "", date:item.snippet?.publishedAt || "", avatar:"", subscribers:""
    })).filter(item => item.id);
    await loadHome();
    document.querySelector("#other-title").textContent = "Your YouTube library is connected";
    document.querySelector("#other-message").textContent = "Imported " + accountSubscriptions.length + " subscriptions and " + accountLikedVideos.length + " liked videos. YouTube does not expose watch history through its public API; use Google Takeout to import that separately.";
  } catch(error) {
    document.querySelector("#other-title").textContent = "Your account is connected";
    document.querySelector("#other-message").textContent = "Google sign-in worked, but YouTube library access could not be loaded: " + error.message;
  }
}
async function signInWithGoogle() {
  const buttons=[document.querySelector("#signin"),document.querySelector("#signin-top")];
  buttons.forEach(button=>{button.disabled=true;button.textContent="Opening Google…";});
  document.querySelector("#other-title").textContent="Sign in with Google";
  document.querySelector("#other-message").textContent="Complete sign-in in your browser. MallowTube will return here when Google approves access.";
  setView("other");
  try {
    googleProfile=await invoke("google_sign_in");
    localStorage.setItem("mallowtube-google-profile",JSON.stringify(googleProfile));
    document.querySelector("#account-name").textContent=googleProfile.name || "Google user";
    document.querySelector("#account-email").textContent=googleProfile.email || "Signed in";
    const avatar=document.querySelector("#account-avatar");
    avatar.innerHTML=googleProfile.picture ? '<img src="'+escapeHtml(googleProfile.picture)+'" alt="Profile picture" referrerpolicy="no-referrer" onerror="this.remove()">' : "G";
    document.querySelector("#signin").classList.add("hidden");
    document.querySelector("#signout").classList.remove("hidden");
    document.querySelector("#signin-top").textContent="●";
    document.querySelector("#other-title").textContent="You're signed in!";
    document.querySelector("#other-message").textContent="Google account connected: "+(googleProfile.email || googleProfile.name)+". Importing your YouTube subscriptions and liked videos…";
    await syncYouTubeAccount();
  } catch(error) {
    document.querySelector("#other-title").textContent="Google sign-in didn't finish";
    document.querySelector("#other-message").textContent=String(error);
  } finally {
    buttons.forEach(button=>{button.disabled=false;button.textContent="Sign in";});
    if(googleProfile) buttons.forEach(button=>button.classList.add("hidden"));
  }
}
document.querySelector("#import-history").addEventListener("click",()=>document.querySelector("#history-import-file").click());
document.querySelector("#history-import-file").addEventListener("change",async event=>{
  const file=event.target.files?.[0]; if(!file)return;
  try {
    const rows=JSON.parse(await file.text());
    if(!Array.isArray(rows))throw new Error("This does not look like a Google Takeout watch-history.json file.");
    importedWatchHistory=rows.filter(row=>row.titleUrl&&row.title).map(row=>({title:String(row.title).replace(/^Watched /,""),url:row.titleUrl,time:row.time||"",channel:row.subtitles?.[0]?.name||"YouTube"}));
    localStorage.setItem("mallowtube-watch-history",JSON.stringify(importedWatchHistory));
    document.querySelector("#other-title").textContent="Watch history imported";
    document.querySelector("#other-message").textContent="Imported "+importedWatchHistory.length+" watch-history entries from Google Takeout. This history is stored locally in MallowTube.";
  } catch(error) {
    document.querySelector("#other-title").textContent="Could not import history";
    document.querySelector("#other-message").textContent=error.message;
  }
});
document.querySelector("#signin").addEventListener("click", signInWithGoogle);
document.querySelector("#signin-top").addEventListener("click", () => googleProfile ? loadOwnChannel() : signInWithGoogle());
document.querySelector("#account-avatar").addEventListener("click", () => googleProfile ? loadOwnChannel() : signInWithGoogle());
document.querySelector("#account-name").addEventListener("click", () => googleProfile ? loadOwnChannel() : signInWithGoogle());
document.querySelector("#signout").addEventListener("click", async()=>{
  await invoke("google_sign_out").catch(()=>{});
  googleProfile=null;
  localStorage.removeItem("mallowtube-google-profile");
  document.querySelector("#account-name").textContent="Not signed in";
  document.querySelector("#account-email").textContent="Google account";
  document.querySelector("#account-avatar").textContent="G";
  document.querySelector("#signin").classList.remove("hidden");
  document.querySelector("#signout").classList.add("hidden");
  document.querySelector("#signin-top").classList.remove("hidden");
  document.querySelector("#signin-top").textContent="Sign in";
});
document.querySelector("#copy-video").addEventListener("click", async () => {
  if (activeVideo) await navigator.clipboard.writeText(`https://www.youtube.com/watch?v=${activeVideo.id}`);
});
document.querySelector("#copy-video-link").addEventListener("click", async () => {
  if (activeVideo) await navigator.clipboard.writeText(`https://www.youtube.com/watch?v=${activeVideo.id}`);
});
document.querySelector("#video-comments").addEventListener("click",()=>showComments(activeVideo,"video"));
async function loadOwnChannel() {
  try {
    const data=await youtubeRequest("channels",{part:"snippet,contentDetails,statistics",mine:"true",maxResults:"1"});
    const channel=data.items?.[0];
    if(!channel) throw new Error("YouTube did not return a channel for this account.");
    await loadChannel(channel.id,channel.snippet?.title||googleProfile?.name||"Your channel",channel);
  } catch(error) {
    document.querySelector("#other-title").textContent="Couldn't open your channel";
    document.querySelector("#other-message").textContent=error.message;
    setView("other");
  }
}
async function loadChannel(channelId,fallbackName="YouTube channel",knownChannel=null) {
  if(!channelId)return;
  setView("other"); otherView.innerHTML='<div class="loading-state">Loading channel…</div>';
  try {
    const channel=knownChannel||(await youtubeRequest("channels",{part:"snippet,contentDetails,statistics",id:channelId})).items?.[0];
    if(!channel)throw new Error("This channel could not be found.");
    const playlist=channel.contentDetails?.relatedPlaylists?.uploads;
    const result=playlist?await youtubeRequest("playlistItems",{part:"snippet,contentDetails",playlistId:playlist,maxResults:"24"}):{items:[]};
    const videos=(result.items||[]).map(item=>({id:item.contentDetails?.videoId||item.snippet?.resourceId?.videoId||"",title:item.snippet?.title||"Untitled",channel:channel.snippet?.title||fallbackName,channelId,thumb:item.snippet?.thumbnails?.medium?.url||item.snippet?.thumbnails?.default?.url||"",date:item.snippet?.publishedAt||"",avatar:channel.snippet?.thumbnails?.default?.url||"",subscribers:compactCount(channel.statistics?.subscriberCount)})).filter(v=>v.id);
    const shortsData=await youtubeRequest("search",{part:"snippet",channelId,type:"video",order:"date",maxResults:"12",q:"#shorts"}).catch(()=>({items:[]}));
    const shorts=(shortsData.items||[]).map(item=>({id:item.id?.videoId||"",title:item.snippet?.title||"Short",channel:channel.snippet?.title||fallbackName,channelId,thumb:item.snippet?.thumbnails?.medium?.url||"",date:item.snippet?.publishedAt||"",avatar:channel.snippet?.thumbnails?.default?.url||"",subscribers:compactCount(channel.statistics?.subscriberCount)})).filter(v=>v.id);
    otherView.innerHTML='<section class="channel-page"><header class="channel-banner"><img src="'+escapeHtml(channel.snippet?.thumbnails?.high?.url||channel.snippet?.thumbnails?.default?.url||"")+'" alt=""><div><h1>'+escapeHtml(channel.snippet?.title||fallbackName)+'</h1><p>'+escapeHtml(channel.snippet?.customUrl||"")+' · '+escapeHtml(compactCount(channel.statistics?.subscriberCount))+' subscribers · '+escapeHtml(compactCount(channel.statistics?.videoCount))+' videos</p><p>'+escapeHtml(channel.snippet?.description||"")+'</p></div></header><nav class="channel-tabs"><button class="selected" data-channel-tab="videos">Videos</button><button data-channel-tab="shorts">Shorts</button><button data-channel-tab="posts">Posts</button><button data-channel-tab="about">About</button></nav><div id="channel-content"></div></section>';
    const content=otherView.querySelector("#channel-content");
    const renderTab=tab=>{
      otherView.querySelectorAll("[data-channel-tab]").forEach(b=>b.classList.toggle("selected",b.dataset.channelTab===tab));
      if(tab==="videos"||tab==="shorts"){const list=tab==="videos"?videos:shorts;content.innerHTML=list.length?'<div class="channel-video-grid">'+list.map(videoCard).join("")+'</div>':'<p class="channel-note">No public '+tab+' were returned by YouTube.</p>';wireCards(content);}
      else if(tab==="posts")content.innerHTML='<p class="channel-note">Community posts are not exposed by YouTube’s public Data API, so MallowTube cannot import them yet.</p>';
      else content.innerHTML='<p class="channel-note">'+escapeHtml(channel.snippet?.description||"No channel description.")+'</p>';
    };
    otherView.querySelectorAll("[data-channel-tab]").forEach(b=>b.addEventListener("click",()=>renderTab(b.dataset.channelTab)));
    renderTab("videos");
  }catch(error){otherView.innerHTML='<div class="empty-state"><h2>Could not load channel</h2><p>'+escapeHtml(error.message)+'</p></div>';}
}

let shortsPageToken = "";
let shortsLoading = false;
let shortsExhausted = false;
let shortsObserver = null;
let shortsPageObserver = null;
let shortsSeenIds = new Set();

function activateShort(card) {
  document.querySelectorAll("#shorts-feed .short-card").forEach(item => {
    if(item === card) return;
    const slot=item.querySelector(".short-player-slot");
    if(slot) slot.innerHTML="";
    item.classList.remove("is-playing");
  });
  if(!card || card.classList.contains("is-playing")) return;
  const video=currentShorts.find(v=>v.id===card.dataset.videoId);
  if(!video)return;
  const slot=card.querySelector(".short-player-slot");
  if(!slot)return;
  slot.innerHTML='<iframe title="YouTube Short" src="https://www.youtube-nocookie.com/embed/'+encodeURIComponent(video.id)+'?autoplay=1&mute=1&playsinline=1&controls=1&rel=0&vq=hd1080" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen loading="eager"></iframe>';
  card.classList.add("is-playing");
  watchedVideoIds.add(video.id);
  localStorage.setItem("mallowtube-watched-ids",JSON.stringify([...watchedVideoIds].slice(-2000)));
}
let currentShorts = [];

function observeShortCard(card) {
  if(!shortsObserver) {
    shortsObserver=new IntersectionObserver(entries=>{
      const visible=entries.filter(e=>e.isIntersecting).sort((a,b)=>b.intersectionRatio-a.intersectionRatio);
      const active=document.querySelector("#shorts-feed .short-card.is-playing");
      if(active && entries.some(e=>e.target===active && e.intersectionRatio<0.25)) {
        const slot=active.querySelector(".short-player-slot");
        if(slot) slot.innerHTML="";
        active.classList.remove("is-playing");
      }
      if(visible.length && visible[0].intersectionRatio>=0.65) activateShort(visible[0].target);
    },{root:document.querySelector("#shorts-feed"),threshold:[0.25,0.5,0.65,0.8]});
  }
  shortsObserver.observe(card);
}
async function loadShorts(reset=true) {
  const feed=document.querySelector("#shorts-feed");
  if(shortsLoading || (shortsExhausted && !reset))return;
  if(reset) {
    shortsPageToken="";shortsExhausted=false;shortsSeenIds=new Set();currentShorts=[];
    shortsObserver?.disconnect();shortsObserver=null;shortsPageObserver?.disconnect();shortsPageObserver=null;
    feed.innerHTML='<div class="loading-state">Finding Shorts…</div>';
  }
  shortsLoading=true;
  try {
    const params={part:"snippet",type:"video",order:"date",maxResults:"1",q:"#shorts"};
    if(shortsPageToken)params.pageToken=shortsPageToken;
    const data=await youtubeRequest("search",params);
    shortsPageToken=data.nextPageToken||"";
    if(!shortsPageToken)shortsExhausted=true;
    const found=(data.items||[]).map(normalizeVideo).filter(v=>v.id&&!shortsSeenIds.has(v.id));
    found.forEach(v=>shortsSeenIds.add(v.id));
    const detailData=found.length?await youtubeRequest("videos",{part:"contentDetails",id:found.map(v=>v.id).join(",")}):{items:[]};
    const durationById=new Map((detailData.items||[]).map(item=>[item.id,item.contentDetails?.duration||""]));
    const durationSeconds=iso=>{const m=iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);return m?Number(m[1]||0)*3600+Number(m[2]||0)*60+Number(m[3]||0):Infinity;};
    const shorts=found.filter(v=>durationSeconds(durationById.get(v.id)||"")<=180);
    await enrichChannels(shorts);
    currentShorts.push(...shorts);
    if(reset)feed.innerHTML="";
    const html=shorts.map(v=>'<article class="short-card" data-video-id="'+escapeHtml(v.id)+'"><div class="short-poster"><img src="'+escapeHtml(v.thumb)+'" alt="" loading="lazy"><div class="short-overlay"><strong>'+escapeHtml(v.title)+'</strong><small>'+escapeHtml(v.channel)+'</small></div></div><div class="short-player-slot"></div><button class="short-comments" type="button" data-short-comments="${escapeHtml(v.id)}">▤ Comments</button></article>').join("");
    const oldSentinel=feed.querySelector("#shorts-load-more");
    oldSentinel?.remove();
    feed.insertAdjacentHTML("beforeend",html);
    feed.querySelectorAll(".short-card:not([data-observed])").forEach(card=>{card.dataset.observed="true";observeShortCard(card);});
    feed.querySelectorAll("[data-short-comments]").forEach(button=>button.addEventListener("click",event=>{event.stopPropagation();const v=currentShorts.find(item=>item.id===button.dataset.shortComments);showComments(v,"Short");}));
    if(!shortsExhausted) {
      feed.insertAdjacentHTML("beforeend",'<div id="shorts-load-more" class="shorts-loading-more">Loading more Shorts…</div>');
      const sentinel=feed.querySelector("#shorts-load-more");
      if(!shortsPageObserver)shortsPageObserver=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting))loadShorts(false);},{root:feed,rootMargin:"350px 0px"});
      shortsPageObserver.observe(sentinel);
    } else if(!currentShorts.length)feed.innerHTML='<div class="empty-state"><h2>No Shorts found</h2><p>Try again later.</p></div>';
  } catch(error) {
    if(reset)feed.innerHTML='<div class="empty-state"><h2>Could not load Shorts</h2><p>'+escapeHtml(error.message)+'</p></div>';
    else feed.insertAdjacentHTML("beforeend",'<p class="shorts-loading-more">Could not load more Shorts. Scroll to retry.</p>');
  } finally {shortsLoading=false;}
}
function scrollToNextShort(card) {
  const next=card?.nextElementSibling;
  if(next?.classList.contains("short-card"))next.scrollIntoView({behavior:"smooth",block:"start"});
}

async function restoreGoogleSession() {
  try {
    const saved = localStorage.getItem("mallowtube-google-profile");
    if (!saved) return;
    const token = await invoke("google_get_access_token");
    if (!token) { localStorage.removeItem("mallowtube-google-profile"); return; }
    googleProfile = JSON.parse(saved);
    document.querySelector("#account-name").textContent = googleProfile.name || "Google user";
    document.querySelector("#account-email").textContent = googleProfile.email || "Signed in";
    document.querySelector("#account-avatar").innerHTML = googleProfile.picture ? '<img src="' + escapeHtml(googleProfile.picture) + '" alt="Profile picture" referrerpolicy="no-referrer" onerror="this.remove()">' : "G";
    document.querySelector("#signin-top").innerHTML = googleProfile.picture ? '<img src="' + escapeHtml(googleProfile.picture) + '" alt="Profile" referrerpolicy="no-referrer" onerror="this.remove()">' : "G";
    document.querySelector("#signin").classList.add("hidden");
    document.querySelector("#signout").classList.remove("hidden");
    await syncYouTubeAccount();
  } catch (error) { console.warn("Could not restore Google session", error); }
}

restoreGoogleSession();
loadHome();
