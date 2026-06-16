# 🌤 SkyCast Pro — Multi-Page Weather Intelligence

No API key · No backend · No signup · Open in VS Code Live Server → Done.

## 📁 Structure
```
skycast/
├── index.html              ← Home (current weather + AI)
├── css/
│   ├── main.css            ← Shared styles + nav + themes
│   ├── home.css            ← Home page layout
│   └── pages.css           ← Inner pages layout
├── js/
│   ├── core.js             ← Shared API, utils, particles, voice, AI
│   └── home.js             ← Home page controller
└── pages/
    ├── forecast.html       ← 7-day + hourly + charts
    ├── map.html            ← World map + 12 global cities
    ├── stats.html          ← Detailed weather statistics
    └── alerts.html         ← Smart weather alerts + safety tips
```

## 🚀 Run in VS Code
1. Open folder in VS Code
2. Right-click `index.html` → Open with Live Server
3. Done — no setup needed!

## 🌍 Pages
| Page | Features |
|---|---|
| **Home** | Current weather, AI suggestions, 7-day strip, charts, hourly, sun arc, wind compass |
| **Forecast** | Daily list with temp bars, hourly table (24h), 3 chart types, city search |
| **World Map** | OpenStreetMap embed with layer toggle + live weather for 12 global cities |
| **Stats** | Big stat cards, AQI estimate, weekly analysis charts, summary table |
| **Alerts** | Auto-generated alerts from conditions, 7-day risk forecast, safety guidelines |

## ✨ Features
- Zero API key required (Open-Meteo + OpenStreetMap)
- Animated backgrounds: rain, snow, stars, dust particles
- 6 weather themes (sunny, rainy, stormy, snowy, foggy, cloudy)
- Voice assistant (Chrome/Edge)
- °C/°F toggle persistent across pages
- Fully mobile responsive
- Multi-tab forecasts with 5 different charts
- AI smart suggestions (5 categories)
- Live sun arc animation
- Wind compass with real direction
