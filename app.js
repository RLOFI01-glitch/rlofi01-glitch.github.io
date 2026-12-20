import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
  getFirestore,
  collection,
  getDocs,
  addDoc,
  deleteDoc,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  arrayUnion,
  arrayRemove,
  orderBy,
  query
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import {
  getStorage,
  ref as storageRef,
  uploadBytes,
  getDownloadURL
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-storage.js";

const firebaseConfig = {
  apiKey: "AIzaSyANTpwwnAI3e8tHXGQrEEEEg6WHNrxV6aE",
  authDomain: "r-lofi-01.firebaseapp.com",
  projectId: "r-lofi-01",
  storageBucket: "r-lofi-01.firebasestorage.app",
  messagingSenderId: "71035479557",
  appId: "1:71035479557:web:96df700ce92c8cac305e6c",
  measurementId: "G-XLLJVQLZ0E"
};

const ADMIN_EMAIL = "lofisong001111@gmail.com";

const DEFAULT_SITE = {
  title: "R LOFI 01",
  sub: "LISTEN • RELAX • FEEL • REMEMBER",
  bio: "Original Music | Romantic | Sad | Lofi",
  logo: "./profile_1795033963679_648.png",
  banner: "./banner_1795033635146_727.png",
  ytUrl: "https://youtube.com/@rlofi01",
  ytLabel: "▶ YouTube (@rlofi01)",
  ig1Url: "https://instagram.com/r_lofi_01",
  ig1Label: "Channel IG (@r_lofi_01)",
  ig2Url: "https://instagram.com/rohitzz7",
  ig2Label: "Personal IG (@rohitzz7)",
  about: "Welcome to R LOFI 01 Official Music Website. Discover original music, romantic melodies, emotional songs, sad songs and relaxing lofi vibes."
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const storage = getStorage(app);
const provider = new GoogleAuthProvider();

// Helper
const $ = id => document.getElementById(id);

// Elements
const adminBtn = $("adminBtn");
const installBtn = $("installBtn");
const loginBtn = $("loginBtn");
const logoutBtn = $("logoutBtn");
const audio = $("audio");

const views = {
  home: $("view-home"),
  search: $("view-search"),
  library: $("view-library"),
  profile: $("view-profile")
};
const navItems = document.querySelectorAll(".nav-item");

const miniPlayer = $("miniPlayer");
const fsPlayer = $("fsPlayer");
const timerModal = $("timerModal");
const adminModal = $("adminModal");

// State
let siteConfig = { ...DEFAULT_SITE };
let songs = [];
let currentUser = null;
let favorites = [];
let history = [];
let activeMood = "All";
let activeLibTab = "favorites";
let currentSongIndex = -1;
let sleepTimerId = null;
let sleepEndTime = null;
let deferredPrompt = null;

function isAdmin() {
  return currentUser && currentUser.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase();
}

function getYouTubeId(url) {
  if (!url) return "";
  const match = url.match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([A-Za-z0-9_-]{11})/);
  return match ? match[1] : "";
}

function formatTime(sec) {
  if (!sec || isNaN(sec)) return "0:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

async function uploadFileIfPresent(fileInput, folder) {
  const file = fileInput.files?.[0];
  if (!file) return null;
  const safeName = `${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
  const ref = storageRef(storage, `${folder}/${safeName}`);
  await uploadBytes(ref, file);
  return await getDownloadURL(ref);
}

// PWA Install
window.addEventListener("beforeinstallprompt", e => {
  e.preventDefault();
  deferredPrompt = e;
  installBtn.classList.remove("hidden");
});
installBtn.addEventListener("click", async () => {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  await deferredPrompt.userChoice;
  deferredPrompt = null;
  installBtn.classList.add("hidden");
});

// Site Config
function applySiteConfig() {
  const s = { ...DEFAULT_SITE, ...siteConfig };
  document.title = s.title;
  $("headerTitle").textContent = s.title;
  $("heroTitle").textContent = s.title;
  $("subBrand").textContent = s.title;
  $("socialBrand").textContent = s.title;
  $("aboutBrand").textContent = s.title;
  $("heroSub").textContent = s.sub;
  $("heroBio").textContent = s.bio;
  $("aboutText").textContent = s.about;

  $("headerLogo").src = s.logo;
  $("heroLogoImg").src = s.logo;
  $("heroBannerImg").src = s.banner;
  $("siteFavicon").href = s.logo;

  $("heroYtBtn").href = s.ytUrl;
  $("socialYtLink").href = s.ytUrl;
  $("socialYtLink").textContent = s.ytLabel;
  $("socialIgChannelLink").href = s.ig1Url;
  $("socialIgChannelLink").textContent = s.ig1Label;
  $("socialIgPersonalLink").href = s.ig2Url;
  $("socialIgPersonalLink").textContent = s.ig2Label;

  // Fill Admin Form
  $("siteTitleInput").value = s.title;
  $("siteSubInput").value = s.sub;
  $("siteBioInput").value = s.bio;
  $("siteLogoUrl").value = s.logo;
  $("siteBannerUrl").value = s.banner;
  $("siteYtUrl").value = s.ytUrl;
  $("siteYtLabel").value = s.ytLabel;
  $("siteIg1Url").value = s.ig1Url;
  $("siteIg1Label").value = s.ig1Label;
  $("siteIg2Url").value = s.ig2Url;
  $("siteIg2Label").value = s.ig2Label;
  $("siteAboutInput").value = s.about;
}

async function loadSiteConfig() {
  try {
    const snap = await getDoc(doc(db, "settings", "site"));
    if (snap.exists()) siteConfig = { ...DEFAULT_SITE, ...snap.data() };
  } catch (_) {}
  applySiteConfig();
}

async function loadSongs() {
  try {
    const q = query(collection(db, "songs"), orderBy("createdAt", "desc"));
    const snap = await getDocs(q);
    songs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch (_) {
    const snap = await getDocs(collection(db, "songs"));
    songs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  }
  renderAll();
}

// Navigation (Active Glow)
function switchView(name) {
  Object.keys(views).forEach(k => views[k].classList.toggle("hidden", k !== name));
  navItems.forEach(btn => btn.classList.toggle("active", btn.dataset.view === name));
  window.scrollTo({ top: 0, behavior: "smooth" });
}
navItems.forEach(btn => btn.addEventListener("click", () => switchView(btn.dataset.view)));
$("listenNowBtn").addEventListener("click", () => {
  $("releasesAnchor").scrollIntoView({ behavior: "smooth" });
});

// Create Song Card (1x Tap Play, 2x Tap YT)
function createSongCard(song) {
  const liked = favorites.includes(song.id);
  const card = document.createElement("div");
  card.className = "card glass";
  card.innerHTML = `
    <div class="thumb-wrap">
      <img src="${song.cover || siteConfig.logo || DEFAULT_SITE.logo}" alt="${song.title}" />
      <button class="card-like ${liked ? "liked" : ""}" aria-label="Favorite">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="${liked ? "currentColor" : "none"}" stroke="currentColor" stroke-width="2">
          <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
        </svg>
      </button>
      ${song.youtubeUrl ? `<span class="yt-badge">▶ 2x Tap YT</span>` : ""}
    </div>
    <div class="song-title">${song.title}</div>
    ${song.description ? `<div class="song-desc">${song.description}</div>` : ""}
  `;

  card.querySelector(".card-like").addEventListener("click", e => {
    e.stopPropagation();
    toggleFavorite(song.id);
  });

  // Single vs Double tap logic
  let tapTimer = null;
  card.addEventListener("click", () => {
    if (tapTimer) {
      clearTimeout(tapTimer);
      tapTimer = null;
      if (song.youtubeUrl) window.open(song.youtubeUrl, "_blank", "noopener");
      else playSongById(song.id);
    } else {
      tapTimer = setTimeout(() => {
        tapTimer = null;
        playSongById(song.id);
      }, 260);
    }
  });
  return card;
}

function renderGrid(container, list, emptyMsg) {
  container.innerHTML = "";
  if (!list.length) {
    container.innerHTML = `<div class="empty glass">${emptyMsg}</div>`;
    return;
  }
  list.forEach(s => container.appendChild(createSongCard(s)));
}

function renderAll() {
  const moodList = activeMood === "All" ? songs : songs.filter(s => s.mood === activeMood);
  renderGrid($("homeSongGrid"), moodList, "No songs added yet.");

  const q = $("searchInput").value.trim().toLowerCase();
  const searchList = q
    ? songs.filter(s =>
        (s.title || "").toLowerCase().includes(q) ||
        (s.mood || "").toLowerCase().includes(q) ||
        (s.description || "").toLowerCase().includes(q)
      )
    : songs;
  renderGrid($("searchSongGrid"), searchList, "No matching songs found.");

  const favList = songs.filter(s => favorites.includes(s.id));
  const histList = history.map(id => songs.find(s => s.id === id)).filter(Boolean);

  renderGrid(
    $("librarySongGrid"),
    activeLibTab === "favorites" ? favList : histList,
    activeLibTab === "favorites" ? "No favorite songs yet." : "No recently played songs yet."
  );

  renderGrid($("profileHistoryGrid"), histList, "No listening history yet.");
  renderGrid($("profileFavGrid"), favList, "No liked songs yet.");

  renderManageSongs();
  updatePlayerLikeIcon();
}
// Mood & Library Tabs
document.querySelectorAll("#moodChips .chip").forEach(chip => {
  chip.addEventListener("click", () => {
    document.querySelectorAll("#moodChips .chip").forEach(c => c.classList.remove("active"));
    chip.classList.add("active");
    activeMood = chip.dataset.mood;
    renderAll();
  });
});

document.querySelectorAll("[data-lib-tab]").forEach(chip => {
  chip.addEventListener("click", () => {
    document.querySelectorAll("[data-lib-tab]").forEach(c => c.classList.remove("active"));
    chip.classList.add("active");
    activeLibTab = chip.dataset.libTab;
    renderAll();
  });
});

$("searchInput").addEventListener("input", renderAll);

// Playback (Mini & Full-Screen Player)
function playSongById(id) {
  const idx = songs.findIndex(s => s.id === id);
  if (idx === -1) return;
  currentSongIndex = idx;
  const song = songs[idx];

  const cover = song.cover || siteConfig.logo || DEFAULT_SITE.logo;
  $("miniCover").src = cover;
  $("fsCover").src = cover;
  $("miniTitle").textContent = song.title;
  $("fsTitle").textContent = song.title;
  $("miniArtist").textContent = song.mood || siteConfig.title || "R LOFI 01";
  $("fsArtist").textContent = song.mood || siteConfig.title || "R LOFI 01";

  const lyricsBox = $("fsLyricsBox");
  if (song.lyrics && song.lyrics.trim()) {
    lyricsBox.textContent = song.lyrics.trim();
    lyricsBox.classList.remove("hidden");
  } else {
    lyricsBox.classList.add("hidden");
  }

  $("fsYtBtn").classList.toggle("hidden", !song.youtubeUrl);
  miniPlayer.classList.remove("hidden");

  if (song.audioUrl) {
    audio.src = song.audioUrl;
    audio.play().catch(() => {});
    updatePlayButtons(true);
  } else if (song.youtubeUrl) {
    audio.pause();
    audio.src = "";
    updatePlayButtons(false);
    window.open(song.youtubeUrl, "_blank", "noopener");
  }

  updatePlayerLikeIcon();
  if (currentUser) {
    history = [song.id, ...history.filter(h => h !== song.id)].slice(0, 30);
    updateDoc(doc(db, "users", currentUser.uid), { history }).catch(() => {});
    renderAll();
  }
}

function updatePlayButtons(playing) {
  const sym = playing ? "⏸" : "▶";
  $("miniPlayBtn").textContent = sym;
  $("fsPlayBtn").textContent = sym;
}

function togglePlay() {
  if (!audio.src) return;
  if (audio.paused) {
    audio.play().catch(() => {});
    updatePlayButtons(true);
  } else {
    audio.pause();
    updatePlayButtons(false);
  }
}

function playNext() {
  if (!songs.length) return;
  const next = (currentSongIndex + 1) % songs.length;
  playSongById(songs[next].id);
}

function playPrev() {
  if (!songs.length) return;
  const prev = (currentSongIndex - 1 + songs.length) % songs.length;
  playSongById(songs[prev].id);
}

$("miniPlayBtn").addEventListener("click", e => { e.stopPropagation(); togglePlay(); });
$("miniPrevBtn").addEventListener("click", e => { e.stopPropagation(); playPrev(); });
$("miniNextBtn").addEventListener("click", e => { e.stopPropagation(); playNext(); });
$("fsPlayBtn").addEventListener("click", togglePlay);
$("fsPrevBtn").addEventListener("click", playPrev);
$("fsNextBtn").addEventListener("click", playNext);

$("fsYtBtn").addEventListener("click", () => {
  const song = songs[currentSongIndex];
  if (song?.youtubeUrl) window.open(song.youtubeUrl, "_blank", "noopener");
});

// Expand / Collapse Full-Screen Player (with Swipe Down)
miniPlayer.addEventListener("click", () => fsPlayer.classList.remove("hidden"));
$("fsCloseBtn").addEventListener("click", () => fsPlayer.classList.add("hidden"));

let touchStartY = 0;
fsPlayer.addEventListener("touchstart", e => {
  if (fsPlayer.scrollTop === 0) touchStartY = e.touches[0].clientY;
}, { passive: true });
fsPlayer.addEventListener("touchmove", e => {
  if (fsPlayer.scrollTop === 0) {
    const dy = e.touches[0].clientY - touchStartY;
    if (dy > 0) fsPlayer.style.transform = `translateY(${dy}px)`;
  }
}, { passive: true });
fsPlayer.addEventListener("touchend", e => {
  const dy = e.changedTouches[0].clientY - touchStartY;
  fsPlayer.style.transform = "";
  if (fsPlayer.scrollTop === 0 && dy > 110) {
    fsPlayer.classList.add("hidden");
  }
  touchStartY = 0;
});

// Audio Seek Bar
audio.addEventListener("timeupdate", () => {
  if (!audio.duration) return;
  $("seekBar").value = Math.floor((audio.currentTime / audio.duration) * 100);
  $("curTime").textContent = formatTime(audio.currentTime);
  $("durTime").textContent = formatTime(audio.duration);
});
$("seekBar").addEventListener("input", e => {
  if (!audio.duration) return;
  audio.currentTime = (e.target.value / 100) * audio.duration;
});
audio.addEventListener("ended", playNext);

// Sleep Timer
$("fsTimerBtn").addEventListener("click", () => timerModal.classList.remove("hidden"));
timerModal.addEventListener("click", e => {
  if (e.target === timerModal) timerModal.classList.add("hidden");
});
timerModal.querySelectorAll("button").forEach(btn => {
  btn.addEventListener("click", () => {
    const mins = Number(btn.dataset.min);
    if (sleepTimerId) { clearInterval(sleepTimerId); sleepTimerId = null; }
    timerModal.classList.add("hidden");
    if (mins <= 0) {
      sleepEndTime = null;
      $("timerBadge").textContent = "⏱";
      return;
    }
    sleepEndTime = Date.now() + mins * 60000;
    $("timerBadge").textContent = `${mins}m`;
    sleepTimerId = setInterval(() => {
      const rem = sleepEndTime - Date.now();
      if (rem <= 0) {
        audio.pause();
        updatePlayButtons(false);
        clearInterval(sleepTimerId);
        sleepTimerId = null;
        $("timerBadge").textContent = "⏱";
      } else {
        $("timerBadge").textContent = `${Math.ceil(rem / 60000)}m`;
      }
    }, 15000);
  });
});

// Favorites
function updatePlayerLikeIcon() {
  const song = songs[currentSongIndex];
  const liked = song && favorites.includes(song.id);
  const btn = $("fsLikeBtn");
  btn.classList.toggle("liked", Boolean(liked));
  btn.querySelector("svg").setAttribute("fill", liked ? "currentColor" : "none");
}

$("fsLikeBtn").addEventListener("click", () => {
  const song = songs[currentSongIndex];
  if (song) toggleFavorite(song.id);
});

async function toggleFavorite(songId) {
  if (!currentUser) {
    alert("Please sign in from the 'You' tab to save Favorites.");
    switchView("profile");
    return;
  }
  const ref = doc(db, "users", currentUser.uid);
  if (favorites.includes(songId)) {
    favorites = favorites.filter(id => id !== songId);
    await updateDoc(ref, { favorites: arrayRemove(songId) });
  } else {
    favorites.push(songId);
    await updateDoc(ref, { favorites: arrayUnion(songId) });
  }
  renderAll();
}

// Auth
loginBtn.addEventListener("click", () => signInWithPopup(auth, provider));
logoutBtn.addEventListener("click", () => signOut(auth));

onAuthStateChanged(auth, async user => {
  currentUser = user;
  if (user) {
    loginBtn.classList.add("hidden");
    logoutBtn.classList.remove("hidden");
    const photo = user.photoURL || siteConfig.logo || DEFAULT_SITE.logo;
    $("profileAvatarLg").src = photo;
    $("navAvatar").src = photo;
    $("navAvatar").classList.remove("hidden");
    $("navProfileIcon").classList.add("hidden");
    $("profileName").textContent = user.displayName || "Music Lover";
    $("profileEmail").textContent = user.email || "";
    adminBtn.classList.toggle("hidden", !isAdmin());

    const uRef = doc(db, "users", user.uid);
    const snap = await getDoc(uRef);
    if (!snap.exists()) {
      await setDoc(uRef, {
        name: user.displayName || "",
        email: user.email || "",
        photoURL: user.photoURL || "",
        favorites: [],
        history: []
      });
      favorites = [];
      history = [];
    } else {
      const data = snap.data();
      favorites = data.favorites || [];
      history = data.history || [];
    }
  } else {
    loginBtn.classList.remove("hidden");
    logoutBtn.classList.add("hidden");
    $("profileAvatarLg").src = siteConfig.logo || DEFAULT_SITE.logo;
    $("navAvatar").classList.add("hidden");
    $("navProfileIcon").classList.remove("hidden");
    $("profileName").textContent = "Guest User";
    $("profileEmail").textContent = "Sign in to save Favorites & History";
    adminBtn.classList.add("hidden");
    favorites = [];
    history = [];
  }
  renderAll();
});

// Admin Panel Controls
adminBtn.addEventListener("click", () => adminModal.classList.remove("hidden"));
$("closeAdminBtn").addEventListener("click", () => adminModal.classList.add("hidden"));

const adminTabs = document.querySelectorAll(".admin-tab");
function switchAdminTab(name) {
  adminTabs.forEach(t => t.classList.toggle("active", t.dataset.atab === name));
  $("songForm").classList.toggle("hidden", name !== "upload");
  $("manageList").classList.toggle("hidden", name !== "manage");
  $("siteForm").classList.toggle("hidden", name !== "site");
}
adminTabs.forEach(t => t.addEventListener("click", () => switchAdminTab(t.dataset.atab)));

function resetSongForm() {
  $("songForm").reset();
  $("editSongId").value = "";
  $("saveSongBtn").textContent = "Publish Song";
  $("cancelEditBtn").classList.add("hidden");
}
$("cancelEditBtn").addEventListener("click", resetSongForm);

// Upload / Edit Song Submit
$("songForm").addEventListener("submit", async e => {
  e.preventDefault();
  if (!isAdmin()) return;
  const btn = $("saveSongBtn");
  btn.disabled = true;
  btn.textContent = "Uploading...";

  try {
    const editId = $("editSongId").value;
    const title = $("songTitleInput").value.trim();
    const mood = $("songMoodInput").value;
    const youtubeUrl = $("songYtInput").value.trim();
    const description = $("songDescInput").value.trim();
    const lyrics = $("songLyricsInput").value.trim();

    let audioUrl = $("songAudioUrl").value.trim();
    let cover = $("songCoverUrl").value.trim();

    const uploadedAudio = await uploadFileIfPresent($("songAudioFile"), "songs");
    if (uploadedAudio) audioUrl = uploadedAudio;

    const uploadedCover = await uploadFileIfPresent($("songCoverFile"), "covers");
    if (uploadedCover) cover = uploadedCover;

    if (!cover && youtubeUrl) {
      const ytId = getYouTubeId(youtubeUrl);
      if (ytId) cover = `https://img.youtube.com/vi/${ytId}/hqdefault.jpg`;
    }

    const payload = { title, mood, youtubeUrl, description, lyrics, audioUrl, cover };

    if (editId) {
      await updateDoc(doc(db, "songs", editId), payload);
    } else {
      await addDoc(collection(db, "songs"), { ...payload, createdAt: Date.now() });
    }

    resetSongForm();
    await loadSongs();
    adminModal.classList.add("hidden");
  } catch (err) {
    alert("Error: " + err.message);
  } finally {
    btn.disabled = false;
    btn.textContent = $("editSongId").value ? "Update Song" : "Publish Song";
  }
});

// Manage Songs List
function renderManageSongs() {
  const box = $("manageList");
  box.innerHTML = "";
  if (!songs.length) {
    box.innerHTML = `<div class="empty">No songs uploaded yet.</div>`;
    return;
  }
  songs.forEach(s => {
    const row = document.createElement("div");
    row.className = "manage-item";
    row.innerHTML = `
      <img src="${s.cover || siteConfig.logo || DEFAULT_SITE.logo}" alt="${s.title}" />
      <div class="manage-meta">
        <div style="font-weight:600;">${s.title}</div>
        <div style="font-size:0.74rem; color:var(--muted);">${s.mood || "Lofi"}</div>
      </div>
      <button class="btn btn-ghost" style="padding:5px 10px; font-size:0.75rem;">Edit</button>
      <button class="btn btn-danger" style="padding:5px 10px; font-size:0.75rem;">Delete</button>
    `;
    const [editBtn, delBtn] = row.querySelectorAll("button");
    editBtn.addEventListener("click", () => {
      $("editSongId").value = s.id;
      $("songTitleInput").value = s.title || "";
      $("songMoodInput").value = s.mood || "Lofi";
      $("songYtInput").value = s.youtubeUrl || "";
      $("songDescInput").value = s.description || "";
      $("songLyricsInput").value = s.lyrics || "";
      $("songAudioUrl").value = s.audioUrl || "";
      $("songCoverUrl").value = s.cover || "";
      $("saveSongBtn").textContent = "Update Song";
      $("cancelEditBtn").classList.remove("hidden");
      switchAdminTab("upload");
    });
    delBtn.addEventListener("click", async () => {
      if (!isAdmin() || !confirm(`Delete "${s.title}"?`)) return;
      await deleteDoc(doc(db, "songs", s.id));
      await loadSongs();
    });
    box.appendChild(row);
  });
}

// Update Profile & Banner Settings
$("siteForm").addEventListener("submit", async e => {
  e.preventDefault();
  if (!isAdmin()) return;
  const btn = $("saveSiteBtn");
  btn.disabled = true;
  btn.textContent = "Saving...";

  try {
    let logo = $("siteLogoUrl").value.trim() || DEFAULT_SITE.logo;
    let banner = $("siteBannerUrl").value.trim() || DEFAULT_SITE.banner;

    const upLogo = await uploadFileIfPresent($("siteLogoFile"), "site");
    if (upLogo) logo = upLogo;

    const upBanner = await uploadFileIfPresent($("siteBannerFile"), "site");
    if (upBanner) banner = upBanner;

    const updated = {
      title: $("siteTitleInput").value.trim() || DEFAULT_SITE.title,
      sub: $("siteSubInput").value.trim() || DEFAULT_SITE.sub,
      bio: $("siteBioInput").value.trim() || DEFAULT_SITE.bio,
      logo,
      banner,
      ytUrl: $("siteYtUrl").value.trim() || DEFAULT_SITE.ytUrl,
      ytLabel: $("siteYtLabel").value.trim() || DEFAULT_SITE.ytLabel,
      ig1Url: $("siteIg1Url").value.trim() || DEFAULT_SITE.ig1Url,
      ig1Label: $("siteIg1Label").value.trim() || DEFAULT_SITE.ig1Label,
      ig2Url: $("siteIg2Url").value.trim() || DEFAULT_SITE.ig2Url,
      ig2Label: $("siteIg2Label").value.trim() || DEFAULT_SITE.ig2Label,
      about: $("siteAboutInput").value.trim() || DEFAULT_SITE.about
    };

    await setDoc(doc(db, "settings", "site"), updated, { merge: true });
    siteConfig = { ...siteConfig, ...updated };
    applySiteConfig();
    adminModal.classList.add("hidden");
  } catch (err) {
    alert("Error: " + err.message);
  } finally {
    btn.disabled = false;
    btn.textContent = "Save Site Settings";
  }
});

// Init
loadSiteConfig();
loadSongs();
