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

const firebaseConfig = {
  apiKey: "AIzaSyANTpwwnAI3e8tHXGQrEEEEg6WHNrxV6aE",
  authDomain: "r-lofi-01.firebaseapp.com",
  projectId: "r-lofi-01",
  storageBucket: "r-lofi-01.firebasestorage.app",
  messagingSenderId: "71035479557",
  appId: "1:71035479557:web:96df700ce92c8cac305e6c",
  measurementId: "G-XLLJVQLZ0E"
};

// তোমার একমাত্র অ্যাডমিন জিমেইল
const ADMIN_EMAIL = "lofisong001111@gmail.com";

// ডিফল্ট ব্যানার ও লোগো (পরে Admin Panel থেকে যখন খুশি বদলাতে পারবে)
const DEFAULT_SITE = {
  title: "R LOFI 01",
  bio: "Original Songs, Lofi Music & Romantic Vibes",
  banner: "./banner_1795033635146_727.png",
  logo: "./profile_1795033963679_648.png"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const provider = new GoogleAuthProvider();

// DOM Elements
const loginBtn = document.getElementById("loginBtn");
const logoutBtn = document.getElementById("logoutBtn");
const adminBtn = document.getElementById("adminBtn");
const userBox = document.getElementById("userBox");
const userAvatar = document.getElementById("userAvatar");
const songGrid = document.getElementById("songGrid");
const tabs = document.querySelectorAll(".tab");

const headerLogo = document.getElementById("headerLogo");
const headerTitle = document.getElementById("headerTitle");
const heroBannerImg = document.getElementById("heroBannerImg");
const heroLogoImg = document.getElementById("heroLogoImg");
const heroTitle = document.getElementById("heroTitle");
const heroBio = document.getElementById("heroBio");
const siteFavicon = document.getElementById("siteFavicon");

const adminModal = document.getElementById("adminModal");
const closeModalBtn = document.getElementById("closeModalBtn");
const modalTabs = document.querySelectorAll(".modal-tab");
const songForm = document.getElementById("songForm");
const siteForm = document.getElementById("siteForm");

const timerBtn = document.getElementById("timerBtn");
const timerMenu = document.getElementById("timerMenu");
const timerBadge = document.getElementById("timerBadge");

const ytBox = document.getElementById("ytBox");
const ytFrame = document.getElementById("ytFrame");
const closeYtBtn = document.getElementById("closeYtBtn");

const audio = document.getElementById("audio");
const playerCover = document.getElementById("playerCover");
const playerTitle = document.getElementById("playerTitle");
const playerArtist = document.getElementById("playerArtist");
const playPauseBtn = document.getElementById("playPauseBtn");
const playIcon = document.getElementById("playIcon");
const pauseIcon = document.getElementById("pauseIcon");

let siteConfig = { ...DEFAULT_SITE };
let songs = [];
let currentUser = null;
let favorites = [];
let history = [];
let activeTab = "all";
let sleepTimerId = null;
let sleepEndTime = null;

function isAdmin() {
  return currentUser && currentUser.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase();
}

function getYouTubeId(url) {
  if (!url) return "";
  const match = url.match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([A-Za-z0-9_-]{11})/);
  return match ? match[1] : "";
}

function applySiteConfig() {
  document.title = siteConfig.title || DEFAULT_SITE.title;
  headerTitle.textContent = siteConfig.title || DEFAULT_SITE.title;
  heroTitle.textContent = siteConfig.title || DEFAULT_SITE.title;
  heroBio.textContent = siteConfig.bio || DEFAULT_SITE.bio;

  const bannerUrl = siteConfig.banner || DEFAULT_SITE.banner;
  const logoUrl = siteConfig.logo || DEFAULT_SITE.logo;

  heroBannerImg.src = bannerUrl;
  headerLogo.src = logoUrl;
  heroLogoImg.src = logoUrl;
  siteFavicon.href = logoUrl;
  if (!audio.src && ytBox.classList.contains("hidden")) {
    playerCover.src = logoUrl;
  }

  document.getElementById("siteTitleInput").value = siteConfig.title || "";
  document.getElementById("siteBioInput").value = siteConfig.bio || "";
  document.getElementById("siteBannerInput").value = siteConfig.banner || "";
  document.getElementById("siteLogoInput").value = siteConfig.logo || "";
}

async function loadSiteConfig() {
  try {
    const snap = await getDoc(doc(db, "settings", "site"));
    if (snap.exists()) {
      siteConfig = { ...DEFAULT_SITE, ...snap.data() };
    }
  } catch (e) {
    siteConfig = { ...DEFAULT_SITE };
  }
  applySiteConfig();
}

async function loadSongs() {
  try {
    const q = query(collection(db, "songs"), orderBy("createdAt", "desc"));
    const snap = await getDocs(q);
    songs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch (e) {
    const snap = await getDocs(collection(db, "songs"));
    songs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  }
  renderSongs();
}

async function ensureUserDoc(user) {
  const ref = doc(db, "users", user.uid);
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    await setDoc(ref, {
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
  renderSongs();
}

async function toggleFavorite(songId) {
  if (!currentUser) {
    alert("Favorites সেভ করতে Google দিয়ে Sign in করো।");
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
  renderSongs();
}

async function deleteSong(songId) {
  if (!isAdmin()) return;
  if (!confirm("গানটি ডিলিট করতে চাও?")) return;
  await deleteDoc(doc(db, "songs", songId));
  songs = songs.filter(s => s.id !== songId);
  renderSongs();
}

function stopAllPlayback() {
  audio.pause();
  updatePlayIcons(false);
  ytBox.classList.add("hidden");
  ytFrame.src = "";
}

async function playSong(song) {
  playerCover.src = song.cover || siteConfig.logo || DEFAULT_SITE.logo;
  playerTitle.textContent = song.title;
  playerArtist.textContent = song.artist || siteConfig.title || "R LOFI 01";

  const ytId = getYouTubeId(song.youtubeUrl);

  if (song.audioUrl) {
    ytBox.classList.add("hidden");
    ytFrame.src = "";
    audio.src = song.audioUrl;
    audio.play();
    updatePlayIcons(true);
  } else if (ytId) {
    audio.pause();
    updatePlayIcons(false);
    ytFrame.src = `https://www.youtube.com/embed/${ytId}?autoplay=1`;
    ytBox.classList.remove("hidden");
  } else {
    alert("এই গানে কোনো অডিও বা YouTube লিংক দেওয়া নেই।");
  }

  if (currentUser) {
    const ref = doc(db, "users", currentUser.uid);
    history = [song.id, ...history.filter(id => id !== song.id)].slice(0, 30);
    await updateDoc(ref, { history });
  }
}

function updatePlayIcons(isPlaying) {
  playIcon.classList.toggle("hidden", isPlaying);
  pauseIcon.classList.toggle("hidden", !isPlaying);
}

function setSleepTimer(minutes) {
  if (sleepTimerId) {
    clearInterval(sleepTimerId);
    sleepTimerId = null;
  }
  sleepEndTime = null;
  timerBadge.classList.add("hidden");
  timerMenu.classList.add("hidden");

  if (!minutes || minutes <= 0) return;

  sleepEndTime = Date.now() + minutes * 60 * 1000;
  timerBadge.textContent = `${minutes}m`;
  timerBadge.classList.remove("hidden");

  sleepTimerId = setInterval(() => {
    const remainingMs = sleepEndTime - Date.now();
    if (remainingMs <= 0) {
      stopAllPlayback();
      clearInterval(sleepTimerId);
      sleepTimerId = null;
      timerBadge.classList.add("hidden");
    } else {
      const mins = Math.ceil(remainingMs / 60000);
      timerBadge.textContent = `${mins}m`;
    }
  }, 15000);
}

function renderSongs() {
  let list = songs;
  if (activeTab === "favorites") {
    list = songs.filter(s => favorites.includes(s.id));
  } else if (activeTab === "history") {
    list = history.map(id => songs.find(s => s.id === id)).filter(Boolean);
  }

  songGrid.innerHTML = "";
  if (!list.length) {
    const msg =
      activeTab === "all"
        ? "এখনো কোনো গান যোগ করা হয়নি।"
        : "এখানে এখনো কোনো গান নেই।";
    songGrid.innerHTML = `<div class="empty glass">${msg}</div>`;
    return;
  }

  list.forEach(song => {
    const liked = favorites.includes(song.id);
    const card = document.createElement("div");
    card.className = "card glass";
    card.innerHTML = `
      <img class="cover" src="${song.cover || siteConfig.logo || DEFAULT_SITE.logo}" alt="${song.title}" />
      <div>
        <div class="song-title">${song.title}</div>
        <div class="song-artist">${song.artist || siteConfig.title || "R LOFI 01"}</div>
      </div>
      <div class="card-actions">
        <button class="btn play-btn">Play</button>
        <div style="display:flex; gap:4px;">
          <button class="icon-btn like-btn ${liked ? "liked" : ""}" aria-label="Favorite">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="${liked ? "currentColor" : "none"}" stroke="currentColor" stroke-width="2">
              <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path>
            </svg>
          </button>
          ${isAdmin() ? `<button class="icon-btn del-btn" title="Delete" style="color:#f43f5e;">🗑</button>` : ""}
        </div>
      </div>
    `;
    card.querySelector(".play-btn").addEventListener("click", () => playSong(song));
    card.querySelector(".like-btn").addEventListener("click", () => toggleFavorite(song.id));
    if (isAdmin()) {
      card.querySelector(".del-btn").addEventListener("click", () => deleteSong(song.id));
    }
    songGrid.appendChild(card);
  });
}

// Admin Panel Tabs & Events
adminBtn.addEventListener("click", () => adminModal.classList.remove("hidden"));
closeModalBtn.addEventListener("click", () => adminModal.classList.add("hidden"));
modalTabs.forEach(tab => {
  tab.addEventListener("click", () => {
    modalTabs.forEach(t => t.classList.remove("active"));
    tab.classList.add("active");
    const target = tab.dataset.adminTab;
    songForm.classList.toggle("hidden", target !== "song");
    siteForm.classList.toggle("hidden", target !== "site");
  });
});

// Save New Song
songForm.addEventListener("submit", async e => {
  e.preventDefault();
  if (!isAdmin()) return;

  const title = document.getElementById("songTitleInput").value.trim();
  const artist = document.getElementById("songArtistInput").value.trim() || siteConfig.title || "R LOFI 01";
  let cover = document.getElementById("songCoverInput").value.trim();
  const youtubeUrl = document.getElementById("songYoutubeInput").value.trim();
  const audioUrl = document.getElementById("songAudioInput").value.trim();

  if (!youtubeUrl && !audioUrl) {
    alert("অন্তত একটি YouTube লিংক অথবা অডিও লিংক দাও।");
    return;
  }

  const ytId = getYouTubeId(youtubeUrl);
  if (!cover && ytId) {
    cover = `https://img.youtube.com/vi/${ytId}/hqdefault.jpg`;
  }

  const btn = document.getElementById("saveSongBtn");
  btn.textContent = "Saving...";
  btn.disabled = true;

  try {
    await addDoc(collection(db, "songs"), {
      title,
      artist,
      cover,
      youtubeUrl,
      audioUrl,
      createdAt: Date.now()
    });
    songForm.reset();
    document.getElementById("songArtistInput").value = siteConfig.title || "R LOFI 01";
    adminModal.classList.add("hidden");
    await loadSongs();
  } catch (err) {
    alert("Save করতে সমস্যা হয়েছে: " + err.message);
  } finally {
    btn.textContent = "Save & Publish Song";
    btn.disabled = false;
  }
});

// Update Site Info (Banner, Logo, Title, Bio)
siteForm.addEventListener("submit", async e => {
  e.preventDefault();
  if (!isAdmin()) return;

  const btn = document.getElementById("saveSiteBtn");
  btn.textContent = "Updating...";
  btn.disabled = true;

  const updated = {
    title: document.getElementById("siteTitleInput").value.trim() || DEFAULT_SITE.title,
    bio: document.getElementById("siteBioInput").value.trim(),
    banner: document.getElementById("siteBannerInput").value.trim(),
    logo: document.getElementById("siteLogoInput").value.trim()
  };

  try {
    await setDoc(doc(db, "settings", "site"), updated, { merge: true });
    siteConfig = { ...siteConfig, ...updated };
    applySiteConfig();
    adminModal.classList.add("hidden");
  } catch (err) {
    alert("আপডেট করতে সমস্যা হয়েছে: " + err.message);
  } finally {
    btn.textContent = "Update Site Info";
    btn.disabled = false;
  }
});

// Sleep Timer Events
timerBtn.addEventListener("click", () => timerMenu.classList.toggle("hidden"));
timerMenu.querySelectorAll("button").forEach(btn => {
  btn.addEventListener("click", () => setSleepTimer(Number(btn.dataset.min)));
});

// YouTube Close
closeYtBtn.addEventListener("click", () => {
  ytBox.classList.add("hidden");
  ytFrame.src = "";
});

// Auth Events
loginBtn.addEventListener("click", () => signInWithPopup(auth, provider));
logoutBtn.addEventListener("click", () => signOut(auth));

playPauseBtn.addEventListener("click", () => {
  if (!audio.src) return;
  if (audio.paused) {
    audio.play();
    updatePlayIcons(true);
  } else {
    audio.pause();
    updatePlayIcons(false);
  }
});

audio.addEventListener("ended", () => updatePlayIcons(false));

tabs.forEach(tab => {
  tab.addEventListener("click", () => {
    tabs.forEach(t => t.classList.remove("active"));
    tab.classList.add("active");
    activeTab = tab.dataset.tab;
    renderSongs();
  });
});

onAuthStateChanged(auth, async user => {
  currentUser = user;
  if (user) {
    loginBtn.classList.add("hidden");
    userBox.classList.remove("hidden");
    userAvatar.src = user.photoURL || siteConfig.logo || DEFAULT_SITE.logo;
    adminBtn.classList.toggle("hidden", !isAdmin());
    await ensureUserDoc(user);
  } else {
    loginBtn.classList.remove("hidden");
    userBox.classList.add("hidden");
    adminBtn.classList.add("hidden");
    favorites = [];
    history = [];
    renderSongs();
  }
});

loadSiteConfig();
loadSongs();


