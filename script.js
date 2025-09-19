let currentUser = localStorage.getItem("currentUser");
let map, markerGroup, allCafes = [];

// ========================
// Elements
// ========================
const loginModal = document.getElementById("loginModal");
const homePage = document.getElementById("homePage");
const searchPage = document.getElementById("searchPage");
const logoutBtn = document.getElementById("logoutBtn");
const logoutBtn2 = document.getElementById("logoutBtn2");
const submitLogin = document.getElementById("submitLogin");
const toggleForm = document.getElementById("toggleForm");
const goSearchBtn = document.getElementById("goSearchBtn");
const backHomeBtn = document.getElementById("backHomeBtn");
const cityInput = document.getElementById("cityInput");
const sidebar = document.getElementById("sidebar");
const sidebarToggle = document.getElementById("sidebarToggle");
let isRegister = false;

// ========================
// AUTH
// ========================
function updateAuthUI() {
  if (currentUser) {
    loginModal.style.display = "none";
    homePage.style.display = "block";
    searchPage.style.display = "none";
  } else {
    loginModal.style.display = "flex";
    homePage.style.display = "none";
    searchPage.style.display = "none";
  }
}
updateAuthUI();

toggleForm.onclick = (e) => {
  e.preventDefault();
  isRegister = !isRegister;
  document.getElementById("modalTitle").innerText = isRegister ? "Register" : "Login";
  submitLogin.innerText = isRegister ? "Register" : "Login";
  toggleForm.innerHTML = isRegister
    ? `Already have an account? <a href="#">Login</a>`
    : `Don't have an account? <a href="#">Register</a>`;
};

submitLogin.onclick = () => {
  const username = document.getElementById("username").value.trim();
  const password = document.getElementById("password").value.trim();

  if (!username || !password) {
    alert("Please fill all fields");
    return;
  }

  let users = JSON.parse(localStorage.getItem("users")) || {};

  if (isRegister) {
    if (users[username]) {
      alert("User already exists!");
      return;
    }
    users[username] = password;
    localStorage.setItem("users", JSON.stringify(users));
    alert("Registered successfully! Please login.");
    isRegister = false;
  } else {
    if (users[username] && users[username] === password) {
      currentUser = username;
      localStorage.setItem("currentUser", username);
      alert("Login successful!");
    } else {
      alert("Invalid username or password");
      return;
    }
  }
  updateAuthUI();
};

function logout() {
  currentUser = null;
  localStorage.removeItem("currentUser");
  updateAuthUI();
}
logoutBtn.onclick = logout;
logoutBtn2.onclick = logout;

// ========================
// FAVORITES
// ========================
function getFavorites() {
  return JSON.parse(localStorage.getItem(`favorites_${currentUser}`)) || [];
}
function saveFavorites(favs) {
  localStorage.setItem(`favorites_${currentUser}`, JSON.stringify(favs));
}
function toggleFavorite(cafe) {
  let favs = getFavorites();
  let exists = favs.find(f => f.name === cafe.name);
  if (exists) {
    favs = favs.filter(f => f.name !== cafe.name);
    alert(`Removed ${cafe.name} from favorites`);
  } else {
    favs.push(cafe);
    alert(`Added ${cafe.name} to favorites`);
  }
  saveFavorites(favs);
  renderFavorites();
}
function renderFavorites() {
  let favs = getFavorites();
  let favSection = document.createElement("div");
  favSection.innerHTML = "<h2>⭐ Favorites</h2>";
  if (favs.length === 0) {
    favSection.innerHTML += "<p>No favorites yet.</p>";
  } else {
    favs.forEach(cafe => {
      const card = document.createElement("div");
      card.className = "card";
      card.innerHTML = `<h3>${cafe.name}</h3>
        <button class="removeBtn">❌ Remove</button>`;
      card.querySelector(".removeBtn").onclick = () => toggleFavorite(cafe);
      favSection.appendChild(card);
    });
  }
  sidebar.appendChild(favSection);
}

// ========================
// MAP
// ========================
function initMap() {
  if (!map) {
    map = L.map('map').setView([20.5937, 78.9629], 5); // India default
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors'
    }).addTo(map);
    markerGroup = L.layerGroup().addTo(map);
  }
}

// ========================
// SEARCH
// ========================
goSearchBtn.onclick = async () => {
  const city = cityInput.value.trim();
  if (!city) return alert("Enter a city name");

  homePage.style.display = "none";
  searchPage.style.display = "block";
  initMap();
  await searchCity(city);
};

backHomeBtn.onclick = () => {
  searchPage.style.display = "none";
  homePage.style.display = "block";
};

// Distance calculator
function getDistance(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) *
    Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return (R * c).toFixed(2);
}

// MAIN SEARCH FUNCTION
async function searchCity(city) {
  sidebar.innerHTML = `<div class="sidebar-loading">☕ Searching cafés…</div>`;

  try {
    const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${city}`);
    const data = await res.json();
    if (!data.length) {
      sidebar.innerHTML = "<h2>No results found</h2>";
      return;
    }
    const { lat, lon } = data[0];
    const cityCenter = { lat: parseFloat(lat), lon: parseFloat(lon) };

    map.flyTo([lat, lon], 14);

    // Fetch cafes
    const overpassUrl = `https://overpass-api.de/api/interpreter?data=[out:json];node(around:2000,${lat},${lon})[amenity=cafe];out;`;
    const cafeRes = await fetch(overpassUrl);
    const cafeData = await cafeRes.json();

    allCafes = cafeData.elements.map(el => ({
      name: el.tags.name || "Unnamed Cafe",
      lat: el.lat,
      lng: el.lon,
      distance: parseFloat(getDistance(cityCenter.lat, cityCenter.lon, el.lat, el.lon))
    }));

    allCafes.sort((a, b) => a.distance - b.distance);
    renderCafeList(allCafes);
  } catch (err) {
    sidebar.innerHTML = "<h2>Error searching city</h2>";
  }
}

// RENDER CAFES
function renderCafeList(cafes) {
  sidebar.innerHTML = `
    <h2>☕ Cafés Nearby (Sorted)</h2>
    <input type="text" id="filterInput" placeholder="Search café..." style="width:90%;padding:6px;margin:10px 0;border-radius:8px;border:1px solid #ccc;" />
    <div id="cafeList"></div>
  `;

  const cafeList = document.getElementById("cafeList");
  cafeList.innerHTML = "";
  markerGroup.clearLayers();

  cafes.forEach(cafe => {
    const marker = L.marker([cafe.lat, cafe.lng]).addTo(markerGroup)
      .bindPopup(`<b>${cafe.name}</b><br>${cafe.distance} km from city center`);

    const card = document.createElement("div");
    card.className = "card";
    card.innerHTML = `
      <h3>${cafe.name}</h3>
      <p>${cafe.distance} km away</p>
      <button class="favBtn">⭐ Favorite</button>
    `;
    card.onclick = () => {
      map.setView([cafe.lat, cafe.lng], 16);
      marker.openPopup();
    };
    card.querySelector(".favBtn").onclick = (e) => {
      e.stopPropagation();
      toggleFavorite(cafe);
    };
    cafeList.appendChild(card);
  });

  document.getElementById("filterInput").addEventListener("input", (e) => {
    const query = e.target.value.toLowerCase();
    const filtered = allCafes.filter(c => c.name.toLowerCase().includes(query));
    renderCafeList(filtered);
  });

  renderFavorites();
}

// ========================
// SIDEBAR TOGGLE
// ========================
sidebarToggle.onclick = () => {
  sidebar.classList.toggle("sidebar-hidden");
  sidebarToggle.textContent = sidebar.classList.contains("sidebar-hidden") ? "📂" : "📑";
};
