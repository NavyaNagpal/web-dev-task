// my opencage api key - get yours free at opencagedata.com
const OPENCAGE_KEY = "a9f38658ff0d4ea9af2a49453fc6acc1";
let map;

// hardcoded demo data - works even if apis are down
const demoData = {
  "delhi": {
    lat: 28.6139, lng: 77.2090,
    airData: { aqi: 168, pm25: 89.2 },
    amenityData: { amenityCount: 142 },
    disasterData: { quakeCount: 2, elevation: 216 }
  },
  "mumbai": {
    lat: 19.0760, lng: 72.8777,
    airData: { aqi: 94, pm25: 34.1 },
    amenityData: { amenityCount: 198 },
    disasterData: { quakeCount: 0, elevation: 11 }
  },
  "new york": {
    lat: 40.7128, lng: -74.0060,
    airData: { aqi: 42, pm25: 8.3 },
    amenityData: { amenityCount: 312 },
    disasterData: { quakeCount: 1, elevation: 10 }
  },
  "tokyo": {
    lat: 35.6762, lng: 139.6503,
    airData: { aqi: 38, pm25: 6.1 },
    amenityData: { amenityCount: 287 },
    disasterData: { quakeCount: 18, elevation: 40 }
  }
};

function loadDemo(city) {
  const d = demoData[city];

  // init the map with real coordinates
  initMap(d.lat, d.lng);

  // calculate score using hardcoded data
  const score = calculateScore(
    d.airData.aqi,
    d.amenityData.amenityCount,
    d.disasterData.quakeCount,
    d.disasterData.elevation
  );

  // display everything normally
  displayResults(city.charAt(0).toUpperCase() + city.slice(1),
    d.airData, d.amenityData, d.disasterData, score);
}

// helper to show/hide the loader
function showLoader() {
  document.getElementById("loader").classList.remove("hidden");
  document.getElementById("results").classList.add("hidden");
  document.getElementById("errorBox").classList.add("hidden");
}

function hideLoader() {
  document.getElementById("loader").classList.add("hidden");
}

// show error message to user
function showError(msg) {
  const box = document.getElementById("errorBox");

  // hide the ugly technical error and show something readable
  if (msg.includes("Unexpected token") || msg.includes("XML") || msg.includes("JSON")) {
    box.textContent = "⚠️ One or more data services are temporarily unavailable. Please try a demo location below or try again in a moment.";
  } else if (msg.includes("Address not found")) {
    box.textContent = "📍 Address not found. Try being more specific — e.g. 'Mumbai, India' instead of just 'Mumbai'.";
  } else if (msg.includes("Failed to fetch") || msg.includes("NetworkError")) {
    box.textContent = "🌐 Network error. Please check your internet connection and try again.";
  } else {
    box.textContent = "❌ Something went wrong. Please try a demo location or search again.";
  }

  box.classList.remove("hidden");
}




// color coding based on aqi value
function getAqiColor(aqi) {
  if (aqi <= 50) return "text-green-600";
  if (aqi <= 100) return "text-yellow-500";
  if (aqi <= 150) return "text-orange-500";
  return "text-red-600";
}

function getAqiLabel(aqi) {
  if (aqi <= 50) return "Good";
  if (aqi <= 100) return "Moderate";
  if (aqi <= 150) return "Unhealthy for Sensitive Groups";
  return "Unhealthy";
}

// step 1: convert address to lat/lon
async function geocodeAddress(address) {
  const url = `https://api.opencagedata.com/geocode/v1/json?q=${encodeURIComponent(address)}&key=${OPENCAGE_KEY}&limit=1`;
  const res = await fetch(url);
  const data = await res.json();

  if (data.results.length === 0) {
    throw new Error("Address not found. Try being more specific.");
  }

  const { lat, lng } = data.results[0].geometry;
  return { lat, lng };
}

// step 2a: get air quality from open-meteo (free, no key needed)
async function fetchAirQuality(lat, lng) {
  const url = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lng}&current=us_aqi,pm2_5`;
  const res = await fetch(url);
  const data = await res.json();

  return {
    aqi: data.current.us_aqi,
    pm25: data.current.pm2_5
  };
}

// step 2b: count nearby amenities using overpass api (openstreetmap)
async function fetchAmenities(lat, lng) {
  const query = `
    [out:json][timeout:25];
    (
      node["amenity"](around:1000,${lat},${lng});
      node["shop"](around:1000,${lat},${lng});
      node["leisure"](around:1000,${lat},${lng});
    );
    out count;
  `;

 const res = await fetch("https://overpass-api.de/api/interpreter", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded"
    },
    body: "data=" + encodeURIComponent(query)
  });
  const data = await res.json();

  const count = data.elements[0]?.tags?.total || 0;
  return { amenityCount: parseInt(count) };
}

// step 2c: earthquake data from usgs + elevation for flood risk
async function fetchDisasterData(lat, lng) {
  // get earthquakes within 100km in the past year
  const today = new Date().toISOString().split("T")[0];
  const lastYear = new Date(Date.now() - 365 * 24 * 60 * 60 * 1000)
    .toISOString().split("T")[0];

  const quakeUrl = `https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&starttime=${lastYear}&endtime=${today}&latitude=${lat}&longitude=${lng}&maxradiuskm=100&minmagnitude=3`;
  const quakeRes = await fetch(quakeUrl);
  const quakeData = await quakeRes.json();
  const quakeCount = quakeData.metadata.count;

  // get elevation - lower elevation = higher flood risk
  const elevUrl = `https://api.open-elevation.com/api/v1/lookup?locations=${lat},${lng}`;
  const elevRes = await fetch(elevUrl);
  const elevData = await elevRes.json();
  const elevation = elevData.results[0]?.elevation ?? 50;

  return { quakeCount, elevation };
}

// calculate scores - each factor gives points out of a total of 100
function calculateScore(aqi, amenityCount, quakeCount, elevation) {

  // air quality - out of 30
  let airScore;
  if (aqi <= 50) airScore = 30;
  else if (aqi <= 100) airScore = 22;
  else if (aqi <= 150) airScore = 14;
  else if (aqi <= 200) airScore = 8;
  else airScore = 3;

  // walkability - out of 30
  let walkScore;
  if (amenityCount >= 100) walkScore = 30;
  else if (amenityCount >= 60) walkScore = 24;
  else if (amenityCount >= 30) walkScore = 18;
  else if (amenityCount >= 10) walkScore = 10;
  else walkScore = 4;

  // earthquake risk - out of 20
  let quakeScore;
  if (quakeCount === 0) quakeScore = 20;
  else if (quakeCount <= 5) quakeScore = 15;
  else if (quakeCount <= 15) quakeScore = 9;
  else quakeScore = 3;

  // flood risk based on elevation - out of 20
  let floodScore;
  if (elevation >= 100) floodScore = 20;
  else if (elevation >= 50) floodScore = 15;
  else if (elevation >= 20) floodScore = 10;
  else if (elevation >= 5) floodScore = 5;
  else floodScore = 2;

  const total = airScore + walkScore + quakeScore + floodScore;

  // label based on total
  let label;
  if (total >= 80) label = "Excellent";
  else if (total >= 60) label = "Good";
  else if (total >= 40) label = "Average";
  else label = "Below Average";

  return { total, label, airScore, walkScore, quakeScore, floodScore };
}

// put all the data into the html cards
function displayResults(address, airData, amenityData, disasterData, score) {

  // show location name
  document.getElementById("locationLabel").textContent = "Results for: " + address;

  // air quality
  const aqiEl = document.getElementById("aqiValue");
  aqiEl.textContent = airData.aqi;
  aqiEl.className = "text-4xl font-bold " + getAqiColor(airData.aqi);
  const aqiLabelEl = document.getElementById("aqiLabel");
  aqiLabelEl.textContent = getAqiLabel(airData.aqi);
  aqiLabelEl.className = "text-sm font-medium mt-1 " + getAqiColor(airData.aqi);
  document.getElementById("pm25Value").textContent = airData.pm25;

  // walkability
  const walkColor =
    amenityData.amenityCount >= 60 ? "text-green-600" :
    amenityData.amenityCount >= 30 ? "text-yellow-500" : "text-red-500";

  const walkLabelText =
    amenityData.amenityCount >= 100 ? "Very Walkable" :
    amenityData.amenityCount >= 60 ? "Walkable" :
    amenityData.amenityCount >= 30 ? "Somewhat Walkable" :
    amenityData.amenityCount >= 10 ? "Car Friendly" : "Car Dependent";

  const walkEl = document.getElementById("walkLabel");
  walkEl.textContent = walkLabelText;
  walkEl.className = "text-3xl font-bold " + walkColor;
  document.getElementById("walkCount").textContent =
    amenityData.amenityCount + " amenities found within 1km";

  // earthquake risk
  const quakeRiskText =
    disasterData.quakeCount === 0 ? "Very Low" :
    disasterData.quakeCount <= 5 ? "Low" :
    disasterData.quakeCount <= 15 ? "Moderate" : "High";

  const quakeColor =
    disasterData.quakeCount === 0 ? "text-green-600" :
    disasterData.quakeCount <= 5 ? "text-yellow-500" :
    disasterData.quakeCount <= 15 ? "text-orange-500" : "text-red-600";

  const quakeEl = document.getElementById("quakeRisk");
  quakeEl.textContent = quakeRiskText;
  quakeEl.className = "text-xl font-bold " + quakeColor;
  document.getElementById("quakeCount").textContent =
    disasterData.quakeCount + " quakes (M3+) nearby / 1yr";

  // flood risk
  const floodRiskText =
    disasterData.elevation >= 100 ? "Very Low" :
    disasterData.elevation >= 50 ? "Low" :
    disasterData.elevation >= 20 ? "Moderate" : "High";

  const floodColor =
    disasterData.elevation >= 100 ? "text-green-600" :
    disasterData.elevation >= 50 ? "text-yellow-500" :
    disasterData.elevation >= 20 ? "text-orange-500" : "text-red-600";

  const floodEl = document.getElementById("floodRisk");
  floodEl.textContent = floodRiskText;
  floodEl.className = "text-xl font-bold " + floodColor;
  document.getElementById("elevationVal").textContent =
    "Elevation: " + disasterData.elevation + "m";

  // overall score
  const scoreColor =
    score.total >= 80 ? "text-green-600" :
    score.total >= 60 ? "text-yellow-500" :
    score.total >= 40 ? "text-orange-500" : "text-red-600";

  const scoreEl = document.getElementById("totalScore");
  let current = 0;

const interval = setInterval(()=>{
current++;

scoreEl.textContent = current;

if(current >= score.total){
clearInterval(interval);
}

},20);
  scoreEl.className = "text-6xl font-bold " + scoreColor;

  const scoreLabelEl = document.getElementById("scoreLabel");
  scoreLabelEl.textContent = score.label;
  scoreLabelEl.className = "text-lg font-semibold mt-1 " + scoreColor;
  
  // star rating based on score
const stars =
    score.total >= 80 ? "⭐⭐⭐⭐⭐" :
    score.total >= 60 ? "⭐⭐⭐⭐" :
    score.total >= 40 ? "⭐⭐⭐" :
    score.total >= 20 ? "⭐⭐" : "⭐";

// add stars below score label
document.getElementById("scoreLabel").textContent = score.label + "  " + stars;

  document.getElementById("airPts").textContent = score.airScore;
  document.getElementById("walkPts").textContent = score.walkScore;
  document.getElementById("quakePts").textContent = score.quakeScore;
  document.getElementById("floodPts").textContent = score.floodScore;

  // chart.js bar chart for score breakdown
  const ctx = document.getElementById("scoreChart").getContext("2d");

  // destroy old chart if it exists so it doesn't overlap
  if (window.myChart) window.myChart.destroy();

 window.myChart = new Chart(ctx, {
    type: "bar",
    data: {
      labels: ["Air Quality", "Walkability", "Earthquake", "Flood"],
      datasets: [{
        label: "Points Scored",
        data: [score.airScore, score.walkScore, score.quakeScore, score.floodScore],
        backgroundColor: [
          "rgba(59, 130, 246, 0.85)",
          "rgba(16, 185, 129, 0.85)",
          "rgba(245, 158, 11, 0.85)",
          "rgba(239, 68, 68, 0.85)"
        ],
        borderColor: [
          "rgba(59, 130, 246, 1)",
          "rgba(16, 185, 129, 1)",
          "rgba(245, 158, 11, 1)",
          "rgba(239, 68, 68, 1)"
        ],
        borderWidth: 2,
        borderRadius: 10,
        borderSkipped: false,
		hoverBackgroundColor: [
  "rgba(59, 130, 246, 1)",
  "rgba(16, 185, 129, 1)",
  "rgba(245, 158, 11, 1)",
  "rgba(239, 68, 68, 1)"
],
hoverBorderWidth: 3,
        // makes bars look 3d with a shadow offset
		
        shadowOffsetX: 4,
        shadowOffsetY: 4,
        shadowBlur: 8,
        shadowColor: "rgba(0,0,0,0.3)"
      }]
    },
    options: {
      responsive: true,
      animation: {
        duration: 1200,
        easing: "easeOutBounce" // bars bounce in - looks cool
      },
      plugins: {
  legend: { display: false },
  tooltip: {
    backgroundColor: "rgba(0,0,0,0.8)",
    titleColor: "#fff",
    bodyColor: "#fff",
    padding: 12,
    cornerRadius: 8,
    displayColors: false,
    callbacks: {
      title: function(context) {
        const titles = ["Air Quality", "Walkability", "Earthquake Risk", "Flood Risk"];
        return titles[context[0].dataIndex];
      },
      label: function(context) {
        const maxes = [30, 30, 20, 20];
        const percent = Math.round((context.raw / maxes[context.dataIndex]) * 100);
        return [
          `Score: ${context.raw} / ${maxes[context.dataIndex]} pts`,
          `That's ${percent}% of max`
        ];
      }
    }
  }
},
      scales: {
        y: {
          beginAtZero: true,
          max: 30,
          grid: {
            color: "rgba(200,200,200,0.2)"
          },
          ticks: {
            font: { size: 11 }
          }
        },
        x: {
          grid: { display: false },
          ticks: {
            font: { size: 12, weight: "bold" }
          }
        }
      }
    }
  });

  // finally show the results section
  document.getElementById("results").classList.remove("hidden");
}
function initMap(lat,lng){

if(map){
 map.remove();
}

map = L.map('map').setView([lat,lng],13);

L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{
 attribution:'© OpenStreetMap'
}).addTo(map);

L.marker([lat,lng]).addTo(map);

L.circle([lat,lng],{
 radius:1000
}).addTo(map);

}
// this runs when user clicks Search
async function handleSearch() {
  const address = document.getElementById("addressInput").value.trim();

  if (!address) {
    showError("Please enter an address first.");
    return;
  }

  showLoader();

  try {
    // get coordinates first
    const { lat, lng } = await geocodeAddress(address);
	initMap(lat,lng);

    // then fetch all data at the same time
    const [airData, amenityData, disasterData] = await Promise.all([
      fetchAirQuality(lat, lng),
      fetchAmenities(lat, lng),
      fetchDisasterData(lat, lng)
    ]);

    // calculate the score
    const score = calculateScore(
      airData.aqi,
      amenityData.amenityCount,
      disasterData.quakeCount,
      disasterData.elevation
    );

    // show everything on screen
    displayResults(address, airData, amenityData, disasterData, score);

  } catch (err) {
    // something went wrong - show the error
    console.error(err);
    showError(err.message || "Something went wrong. Please try again.");
  } finally {
    hideLoader();
  }
}
let isDark = false; // track the current mode

function toggleDark() {
  isDark = !isDark; // flip it

  // toggle body
  document.body.classList.toggle("bg-gray-900");
  document.body.classList.toggle("bg-gray-100");
  document.body.classList.toggle("text-white");

  // toggle all cards - search by both classes
  document.querySelectorAll(".bg-white, .bg-gray-800").forEach(card => {
    card.classList.toggle("bg-white");
    card.classList.toggle("bg-gray-800");
    card.classList.toggle("text-white");
  });
}
function getLocation(){

navigator.geolocation.getCurrentPosition(async pos=>{

const lat = pos.coords.latitude;
const lng = pos.coords.longitude;

initMap(lat,lng);

const [airData, amenityData, disasterData] = await Promise.all([
fetchAirQuality(lat,lng),
fetchAmenities(lat,lng),
fetchDisasterData(lat,lng)
]);

const score = calculateScore(
airData.aqi,
amenityData.amenityCount,
disasterData.quakeCount,
disasterData.elevation
);

displayResults("Your Location",airData,amenityData,disasterData,score);
let history = JSON.parse(localStorage.getItem("history")) || [];

history.unshift("Your Location");

history = history.slice(0,5);

localStorage.setItem("history",JSON.stringify(history));
// if dark mode is on, apply it to new cards too
  if (isDark) {
    document.querySelectorAll(".bg-white").forEach(card => {
      card.classList.toggle("bg-white");
      card.classList.toggle("bg-gray-800");
      card.classList.toggle("text-white");
    });
  }

});

}

// also allow pressing Enter key to search
document.getElementById("addressInput").addEventListener("keypress", function(e) {
  if (e.key === "Enter") handleSearch();
});