// ============================================================
//  SkyCast Pro — Home Page Controller
// ============================================================

let _chartT = null, _chartR = null;

window._renderAll = renderAll;

document.addEventListener('DOMContentLoaded', () => {
  // Init unit buttons
  const u = getUnit();
  document.querySelectorAll('.u-btn').forEach(b => b.classList.toggle('active', b.dataset.unit === u));
  startParticles('stars');
  autoLocate();
});

function autoLocate() {
  show('load'); setMsg('Detecting your location…');
  document.getElementById('heroSearch').style.display = 'none';
  if (!navigator.geolocation) { loadCity('London'); return; }
  navigator.geolocation.getCurrentPosition(
    p => loadCoords(p.coords.latitude, p.coords.longitude),
    () => loadCity('London'),
    { timeout: 8000 }
  );
}

async function loadCoords(lat, lon) {
  try {
    setMsg('Fetching weather…');
    const [geo, wx] = await Promise.all([reverseGeocode(lat, lon), fetchWeather(lat, lon)]);
    window._wx = wx; window._geo = geo;
    renderAll(wx, geo);
  } catch(e) { showErr(e.message || 'Could not load weather. Check your connection.'); }
}

async function loadCity(city) {
  try {
    show('load'); setMsg(`Looking up ${city}…`);
    document.getElementById('heroSearch').style.display = 'none';
    const geo = await geocodeCity(city);
    const wx  = await fetchWeather(geo.lat, geo.lon);
    window._wx = wx; window._geo = geo;
    renderAll(wx, geo);
  } catch(e) { showErr(e.message || 'City not found.'); }
}

function doSearch()  { const v = document.getElementById('searchInput').value.trim();  if(v) loadCity(v); document.getElementById('searchInput').value=''; }
function doSearch2() { const v = document.getElementById('searchInput2').value.trim(); if(v) loadCity(v); document.getElementById('searchInput2').value=''; }
function toggleMobileMenu() { document.getElementById('mobileMenu').classList.toggle('open'); }

// ---- RENDER ALL ----
function renderAll(wx, geo) {
  const c = wx.current;
  const w = wmo(c.weather_code);

  applyTheme(c.weather_code);
  const pt = w.theme;
  if (pt === 't-rainy' || pt === 't-stormy') startParticles('rain');
  else if (pt === 't-snowy') startParticles('snow');
  else if (pt === 't-sunny') startParticles('dust');
  else startParticles('stars');

  // Hero
  document.getElementById('nowCity').textContent  = geo.city;
  document.getElementById('nowRegion').textContent = (geo.region||'').split(',').slice(0,3).join(',');
  document.getElementById('nowEmoji').textContent  = w.emoji;
  document.getElementById('nowTag').textContent    = w.label;
  document.getElementById('nowTemp').textContent   = C(c.temperature_2m);
  document.getElementById('nowDesc').textContent   = w.label;
  document.getElementById('nowFeels').textContent  = `${C(c.apparent_temperature)}°${getUnit()}`;
  document.querySelectorAll('.unit-label').forEach(el => el.textContent = `°${getUnit()}`);

  // Clock
  startClock(wx.timezone);

  // Stats
  renderStats(c);

  // Week
  renderWeek(wx);

  // AI
  renderAI(wx);

  // Charts
  renderCharts(wx);

  // Hourly
  renderHourly(wx);

  // Sun
  renderSun(wx);

  // Wind
  renderWind(c);

  show('content');
}

// ---- Stats ----
function renderStats(c) {
  const stats = [
    { ico:'💧', lbl:'Humidity',    val:`${c.relative_humidity_2m}%` },
    { ico:'💨', lbl:'Wind',        val: windStr(c.wind_speed_10m) },
    { ico:'👁',  lbl:'Visibility', val: c.visibility != null ? `${(c.visibility/1000).toFixed(1)} km` : 'N/A' },
    { ico:'🌡',  lbl:'Dew Point',  val: `${C(c.dew_point_2m??c.temperature_2m)}°` },
    { ico:'☀️', lbl:'UV Index',    val: c.uv_index != null ? c.uv_index.toFixed(1) : 'N/A' },
    { ico:'🌬',  lbl:'Pressure',   val: `${Math.round(c.surface_pressure??1013)} hPa` },
  ];
  document.getElementById('statsGrid').innerHTML = stats.map((s,i) => `
    <div class="card stat-card" style="animation-delay:${i*0.06}s">
      <span class="stat-ico">${s.ico}</span>
      <span class="stat-lbl">${s.lbl}</span>
      <span class="stat-val">${s.val}</span>
    </div>`).join('');
}

// ---- 7-Day ----
function renderWeek(wx) {
  const d = wx.daily, today = new Date().toDateString();
  document.getElementById('weekStrip').innerHTML = d.time.map((t, i) => {
    const hi = C(d.temperature_2m_max[i]), lo = C(d.temperature_2m_min[i]);
    const w  = wmo(d.weather_code[i]);
    const mm = (d.precipitation_sum[i]||0).toFixed(1);
    const isT = new Date(t).toDateString() === today;
    return `<div class="card wday ${isT?'today':''}" style="animation-delay:${i*0.06}s"
      onclick="window.location='pages/forecast.html'">
      <div class="wday-name">${dayLabel(t,i)}</div>
      <div class="wday-ico">${w.emoji}</div>
      <div class="wday-hi">${hi}°</div>
      <div class="wday-lo">${lo}°</div>
      ${parseFloat(mm)>0?`<div class="wday-mm">💧${mm}mm</div>`:''}
    </div>`;
  }).join('');
}

// ---- AI Cards ----
function renderAI(wx) {
  try {
    const cards = buildAI(wx);
    document.getElementById('aiStrip').innerHTML = cards.map((c,i) => `
      <div class="card ai-card" style="animation-delay:${i*0.07}s">
        <div class="ai-card-ico">${c.ico}</div>
        <div class="ai-card-title">${c.title}</div>
        <div class="ai-card-text">${c.text}</div>
      </div>`).join('');
  } catch(e) {
    document.getElementById('aiStrip').innerHTML = '<p style="color:var(--muted);padding:12px;">Could not generate suggestions.</p>';
  }
}

// ---- Charts ----
function renderCharts(wx) {
  // 24h temp
  const hSlice = wx.hourly.time.slice(0, 24);
  const hT = hSlice.map((_,i) => C(wx.hourly.temperature_2m[i]));
  const hF = hSlice.map((_,i) => C(wx.hourly.apparent_temperature[i]));
  const hL = hSlice.map((t,i) => i % 3 === 0 ? new Date(t).toLocaleTimeString('en-US',{hour:'2-digit',minute:'2-digit'}) : '');

  if (_chartT) _chartT.destroy();
  const c1 = document.getElementById('chartTemp').getContext('2d');
  const g1 = c1.createLinearGradient(0,0,0,200); g1.addColorStop(0,'rgba(15,244,198,0.3)'); g1.addColorStop(1,'rgba(15,244,198,0)');
  const g2 = c1.createLinearGradient(0,0,0,200); g2.addColorStop(0,'rgba(79,156,249,0.2)'); g2.addColorStop(1,'rgba(79,156,249,0)');
  _chartT = new Chart(c1, {
    type:'line',
    data:{ labels:hL, datasets:[
      {label:`Temp °${getUnit()}`,data:hT,borderColor:'#0ff4c6',backgroundColor:g1,borderWidth:2.5,fill:true,tension:0.45,pointRadius:0,pointHoverRadius:6,pointBackgroundColor:'#0ff4c6'},
      {label:`Feels Like °${getUnit()}`,data:hF,borderColor:'#4f9cf9',backgroundColor:g2,borderWidth:2,fill:true,tension:0.45,pointRadius:0,pointHoverRadius:5,pointBackgroundColor:'#4f9cf9',borderDash:[5,5]},
    ]},
    options:{...CHART_OPTS,plugins:{...CHART_OPTS.plugins,legend:{display:true,labels:{color:'rgba(232,240,254,0.5)',font:{family:'Nunito',size:11},boxWidth:10,usePointStyle:true}}}},
  });

  // 7d rain
  const dL = wx.daily.time.map((t,i) => dayLabel(t,i));
  const dR = wx.daily.precipitation_sum;
  const dH = wx.daily.temperature_2m_max.map(C);
  if (_chartR) _chartR.destroy();
  const c2 = document.getElementById('chartRain').getContext('2d');
  const g3 = c2.createLinearGradient(0,0,0,200); g3.addColorStop(0,'rgba(79,156,249,0.5)'); g3.addColorStop(1,'rgba(79,156,249,0.05)');
  _chartR = new Chart(c2, {
    type:'bar',
    data:{ labels:dL, datasets:[
      {label:'Rain (mm)',data:dR,backgroundColor:g3,borderColor:'#4f9cf9',borderWidth:1.5,borderRadius:8,yAxisID:'y'},
      {label:`High °${getUnit()}`,data:dH,type:'line',borderColor:'#fcd34d',backgroundColor:'transparent',borderWidth:2,tension:0.4,pointRadius:5,pointBackgroundColor:'#fcd34d',yAxisID:'y1'},
    ]},
    options:{...CHART_OPTS,scales:{
      x:CHART_OPTS.scales.x,
      y:{...CHART_OPTS.scales.y,ticks:{...CHART_OPTS.scales.y.ticks,callback:v=>`${v}mm`}},
      y1:{position:'right',grid:{drawOnChartArea:false},ticks:{color:'rgba(232,240,254,0.4)',font:{family:'Nunito',size:11},callback:v=>`${v}°`}},
    },plugins:{...CHART_OPTS.plugins,legend:{display:true,labels:{color:'rgba(232,240,254,0.5)',font:{family:'Nunito',size:11},boxWidth:10,usePointStyle:true}}}},
  });
}

// ---- Hourly ----
function renderHourly(wx) {
  const now = new Date(); let ni = 0;
  wx.hourly.time.forEach((t,i) => { if(new Date(t) <= now) ni = i; });
  const sl = wx.hourly.time.slice(ni, ni+12);
  document.getElementById('hourlyScroll').innerHTML = sl.map((t,i) => {
    const tmp = C(wx.hourly.temperature_2m[ni+i]);
    const w   = wmo(wx.hourly.weather_code[ni+i]);
    const rn  = wx.hourly.precipitation_probability?.[ni+i] ?? 0;
    const lbl = i === 0 ? 'Now' : new Date(t).toLocaleTimeString('en-US',{hour:'2-digit',minute:'2-digit'});
    return `<div class="hcard ${i===0?'now':''}">
      <div class="hc-t">${lbl}</div>
      <div class="hc-e">${w.emoji}</div>
      <div class="hc-v">${tmp}°</div>
      ${rn>20?`<div class="hc-r">💧${rn}%</div>`:''}
    </div>`;
  }).join('');
}

// ---- Sun ----
function renderSun(wx) {
  const sr = wx.daily.sunrise[0], ss = wx.daily.sunset[0];
  document.getElementById('srTime').textContent = fmtTime(sr);
  document.getElementById('ssTime').textContent = fmtTime(ss);
  const diff = (new Date(ss)-new Date(sr))/1000;
  document.getElementById('dayLen').textContent = `${Math.floor(diff/3600)}h ${Math.floor((diff%3600)/60)}m`;
  const p = Math.max(0,Math.min(1,(Date.now()-new Date(sr))/(new Date(ss)-new Date(sr))));
  document.getElementById('sunArc').style.strokeDashoffset = 340 - p * 340;
  const a = Math.PI*(1-p);
  document.getElementById('sunBall').setAttribute('cx', (120+104*Math.cos(a)).toFixed(1));
  document.getElementById('sunBall').setAttribute('cy', (115-70*Math.sin(a)).toFixed(1));
}

// ---- Wind ----
function renderWind(c) {
  const deg = c.wind_direction_10m ?? 0;
  document.getElementById('needle').setAttribute('transform', `rotate(${deg} 70 70)`);
  document.getElementById('windVal').textContent  = windStr(c.wind_speed_10m);
  document.getElementById('windDir').textContent  = windDirLabel(deg);
  document.getElementById('windGust').textContent = windStr(c.wind_gusts_10m ?? c.wind_speed_10m);
  document.getElementById('pressure').textContent = `${Math.round(c.surface_pressure??1013)} hPa`;
  document.getElementById('visibility').textContent = c.visibility != null ? `${(c.visibility/1000).toFixed(1)} km` : 'N/A';
}

// ---- Clock ----
let _clk = null;
function startClock(tz) {
  if (_clk) clearInterval(_clk);
  const tick = () => {
    try {
      document.getElementById('nowTime').textContent = new Date().toLocaleString('en-US',{timeZone:tz,weekday:'long',year:'numeric',month:'long',day:'numeric',hour:'2-digit',minute:'2-digit'});
    } catch { document.getElementById('nowTime').textContent = new Date().toLocaleString(); }
  };
  tick(); _clk = setInterval(tick, 30000);
}

// ---- UI state helpers ----
function show(s) {
  document.getElementById('stateLoad').style.display = s==='load'?'flex':'none';
  document.getElementById('stateErr').style.display  = s==='err' ?'flex':'none';
  document.getElementById('content').style.display   = s==='content'?'block':'none';
}
function setMsg(m) { document.getElementById('loadMsg').textContent = m; }
function showErr(m) { document.getElementById('errMsg').textContent = m; show('err'); }
