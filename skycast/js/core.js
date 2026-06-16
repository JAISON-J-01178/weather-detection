// ============================================================
//  SkyCast Pro — Shared API + Utilities (No API Key)
//  Open-Meteo + OpenStreetMap Nominatim
// ============================================================

const METEO  = 'https://api.open-meteo.com/v1/forecast';
const NOMI   = 'https://nominatim.openstreetmap.org';

// ---- WMO Weather Code Map ----
const WMO_MAP = {
  0:{label:'Clear Sky',emoji:'☀️',theme:'t-sunny'},
  1:{label:'Mainly Clear',emoji:'🌤',theme:'t-sunny'},
  2:{label:'Partly Cloudy',emoji:'⛅',theme:'t-cloudy'},
  3:{label:'Overcast',emoji:'☁️',theme:'t-cloudy'},
  45:{label:'Foggy',emoji:'🌫',theme:'t-foggy'},
  48:{label:'Icy Fog',emoji:'🌫',theme:'t-foggy'},
  51:{label:'Light Drizzle',emoji:'🌦',theme:'t-rainy'},
  53:{label:'Drizzle',emoji:'🌦',theme:'t-rainy'},
  55:{label:'Heavy Drizzle',emoji:'🌧',theme:'t-rainy'},
  61:{label:'Light Rain',emoji:'🌧',theme:'t-rainy'},
  63:{label:'Rain',emoji:'🌧',theme:'t-rainy'},
  65:{label:'Heavy Rain',emoji:'🌧',theme:'t-rainy'},
  71:{label:'Light Snow',emoji:'🌨',theme:'t-snowy'},
  73:{label:'Snow',emoji:'❄️',theme:'t-snowy'},
  75:{label:'Heavy Snow',emoji:'❄️',theme:'t-snowy'},
  77:{label:'Snow Grains',emoji:'🌨',theme:'t-snowy'},
  80:{label:'Light Showers',emoji:'🌦',theme:'t-rainy'},
  81:{label:'Showers',emoji:'🌧',theme:'t-rainy'},
  82:{label:'Heavy Showers',emoji:'🌧',theme:'t-rainy'},
  85:{label:'Snow Showers',emoji:'🌨',theme:'t-snowy'},
  86:{label:'Heavy Snow Showers',emoji:'❄️',theme:'t-snowy'},
  95:{label:'Thunderstorm',emoji:'⛈',theme:'t-stormy'},
  96:{label:'Thunderstorm + Hail',emoji:'⛈',theme:'t-stormy'},
  99:{label:'Severe Thunderstorm',emoji:'⛈',theme:'t-stormy'},
};
function wmo(code){ return WMO_MAP[code]||{label:'Unknown',emoji:'🌡',theme:'t-cloudy'}; }

// ---- Unit System ----
let _unit = localStorage.getItem('skycast_unit')||'C';

function getUnit(){ return _unit; }
function setUnit(u){
  _unit = u; localStorage.setItem('skycast_unit',u);
  document.querySelectorAll('.u-btn').forEach(b=>{
    b.classList.toggle('active', b.dataset.unit===u);
  });
  document.querySelectorAll('.unit-label').forEach(el=>el.textContent=`°${u}`);
  if(window._wx && window._geo) window._renderAll && window._renderAll(window._wx, window._geo);
}
function C(v){ return _unit==='F'?Math.round(v*9/5+32):Math.round(v); }
function windStr(ms){ return _unit==='F'?`${(ms*2.237).toFixed(1)} mph`:`${ms.toFixed(1)} m/s`; }
function windDirLabel(deg){
  const d=['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSW','SW','WSW','W','WNW','NW','NNW'];
  return d[Math.round(deg/22.5)%16];
}
function fmtTime(iso){ return new Date(iso).toLocaleTimeString('en-US',{hour:'2-digit',minute:'2-digit'}); }
function dayLabel(iso,i){
  if(i===0)return'Today';
  if(i===1)return'Tomorrow';
  return new Date(iso).toLocaleDateString('en-US',{weekday:'short'});
}

// ---- Geocoding ----
async function geocodeCity(city){
  const r = await fetch(`${NOMI}/search?q=${encodeURIComponent(city)}&format=json&limit=1`,
    {headers:{'Accept-Language':'en'}});
  if(!r.ok) throw new Error('Geocoding failed');
  const d = await r.json();
  if(!d.length) throw new Error(`City not found: "${city}"`);
  return {lat:+d[0].lat,lon:+d[0].lon,city:d[0].name||d[0].display_name.split(',')[0],display:d[0].display_name};
}

async function reverseGeocode(lat,lon){
  try{
    const r = await fetch(`${NOMI}/reverse?lat=${lat}&lon=${lon}&format=json`,{headers:{'Accept-Language':'en'}});
    const d = await r.json();
    const a = d.address||{};
    return {
      city: a.city||a.town||a.village||a.county||'Your Location',
      region: [a.state,a.country].filter(Boolean).join(', '),
      display: d.display_name||'',
    };
  }catch{ return {city:'Your Location',region:'',display:''}; }
}

// ---- Weather Fetch ----
async function fetchWeather(lat,lon){
  const p = new URLSearchParams({
    latitude:lat, longitude:lon,
    current:[
      'temperature_2m','relative_humidity_2m','apparent_temperature',
      'weather_code','wind_speed_10m','wind_direction_10m','wind_gusts_10m',
      'surface_pressure','visibility','dew_point_2m','uv_index',
      'precipitation','is_day','cloud_cover',
    ].join(','),
    hourly:[
      'temperature_2m','weather_code','precipitation_probability',
      'precipitation','relative_humidity_2m','apparent_temperature',
      'wind_speed_10m','uv_index',
    ].join(','),
    daily:[
      'weather_code','temperature_2m_max','temperature_2m_min',
      'precipitation_sum','sunrise','sunset','uv_index_max',
      'wind_speed_10m_max','precipitation_probability_max',
    ].join(','),
    timezone:'auto',
    forecast_days:7,
  });
  const r = await fetch(`${METEO}?${p}`);
  if(!r.ok) throw new Error('Weather service unavailable');
  return r.json();
}

// ---- Theme ----
function applyTheme(code){
  const body = document.body;
  body.className = body.className.replace(/\bt-\w+\b/g,'').trim();
  const t = wmo(code).theme;
  if(t) body.classList.add(t);
}

// ---- Particles ----
let _pRaf=null, _pList=[], _pType='stars';
function startParticles(type){
  _pType=type;
  const cv=document.getElementById('bgCanvas');
  if(!cv)return;
  cv.width=innerWidth; cv.height=innerHeight;
  if(_pRaf)cancelAnimationFrame(_pRaf);
  _pList=[];
  const n=type==='rain'?130:type==='snow'?70:90;
  for(let i=0;i<n;i++) _pList.push(mkPart(type,cv,true));
  animPart(cv);
}
function mkPart(t,cv,sc){
  const y=sc?Math.random()*cv.height:-12;
  if(t==='rain') return{x:Math.random()*cv.width,y,spd:9+Math.random()*10,len:14+Math.random()*16,op:.2+Math.random()*.35};
  if(t==='snow') return{x:Math.random()*cv.width,y,spd:.6+Math.random()*1.3,r:1.5+Math.random()*3,op:.35+Math.random()*.5,dr:(Math.random()-.5)*.4};
  if(t==='stars') return{x:Math.random()*cv.width,y:Math.random()*cv.height,r:.4+Math.random()*1.4,op:Math.random(),tw:Math.random()*Math.PI*2,ts:.01+Math.random()*.025};
  return{x:Math.random()*cv.width,y:Math.random()*cv.height,r:.8+Math.random()*2,op:.06+Math.random()*.1,vx:(Math.random()-.5)*.2,vy:(Math.random()-.5)*.2};
}
function animPart(cv){
  const ctx=cv.getContext('2d'); ctx.clearRect(0,0,cv.width,cv.height);
  _pList.forEach((p,i)=>{
    if(_pType==='rain'){
      ctx.beginPath();ctx.strokeStyle=`rgba(150,210,255,${p.op})`;ctx.lineWidth=1;
      ctx.moveTo(p.x,p.y);ctx.lineTo(p.x-1.5,p.y+p.len);ctx.stroke();
      p.y+=p.spd; if(p.y>cv.height+p.len)_pList[i]=mkPart('rain',cv);
    }else if(_pType==='snow'){
      ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,Math.PI*2);ctx.fillStyle=`rgba(255,255,255,${p.op})`;ctx.fill();
      p.y+=p.spd;p.x+=p.dr; if(p.y>cv.height+10)_pList[i]=mkPart('snow',cv);
    }else if(_pType==='stars'){
      p.tw+=p.ts;const o=p.op*(.4+.6*Math.sin(p.tw));
      ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,Math.PI*2);ctx.fillStyle=`rgba(255,255,255,${o})`;ctx.fill();
    }else{
      ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,Math.PI*2);ctx.fillStyle=`rgba(200,220,255,${p.op})`;ctx.fill();
      p.x+=p.vx;p.y+=p.vy;
      if(p.x<0||p.x>cv.width)p.vx*=-1;if(p.y<0||p.y>cv.height)p.vy*=-1;
    }
  });
  _pRaf=requestAnimationFrame(()=>animPart(cv));
}
window.addEventListener('resize',()=>{
  const cv=document.getElementById('bgCanvas');
  if(cv){cv.width=innerWidth;cv.height=innerHeight;}
});

// ---- AI Suggestions ----
function buildAI(wx){
  const c=wx&&wx.current?wx.current:{};
  const tmp=c.temperature_2m??20, fl=c.apparent_temperature??tmp;
  const hum=c.relative_humidity_2m??50, wnd=c.wind_speed_10m??0;
  const uv=c.uv_index??0, wco=c.weather_code??0;
  const isRain=[51,53,55,61,63,65,80,81,82].includes(wco);
  const isSnow=[71,73,75,77,85,86].includes(wco);
  const isStorm=[95,96,99].includes(wco);
  const isFog=[45,48].includes(wco);
  const cards=[];

  // Clothing
  let ct='';
  if(fl<0)ct='Heavy winter coat, thermal underlayers, gloves, scarf, and a warm hat are essential.';
  else if(fl<8)ct='Thick jacket, warm socks, and layering is key today.';
  else if(fl<14)ct='Light to medium jacket recommended. Layers work well throughout the day.';
  else if(fl<20)ct='Long-sleeve shirt or light sweater with a jacket for evenings.';
  else if(fl<26)ct="T-shirt weather! Light breathable clothes. Sunglasses if sunny.";
  else if(fl<32)ct='Light loose-fitting clothes in cotton or linen. Stay hydrated.';
  else ct='Extreme heat. Minimal breathable clothing. Avoid dark colors. Stay in shade.';
  if(isRain)ct+=' Bring a waterproof jacket or umbrella.';
  if(isSnow)ct='Snow gear required! Waterproof boots, thick coat, gloves, and a warm hat.';
  cards.push({ico:'👕',title:'What to Wear',text:ct});

  // Activity
  let ai='🏃',at='';
  if(isStorm){ai='⛈';at='Severe storm. Stay indoors, avoid all outdoor activities. Watch for lightning.';}
  else if(isSnow){ai='⛷';at='Snowy! Great for winter sports. Drive with extra care on icy roads.';}
  else if(isRain){ai='☔';at='Rain today — indoor workouts or covered areas are ideal. Waterproof gear if going out.';}
  else if(uv>8){ai='🏖';at=`Very high UV (${uv.toFixed(1)}). Limit 10am–4pm sun. Exercise early morning or evening.`;}
  else if(tmp>=18&&tmp<=27){ai='🚴';at='Perfect outdoor conditions! Great for cycling, hiking, or a park walk.';}
  else if(tmp>30){ai='🌊';at='Hot day — water sports ideal. Intense exercise before 9am or after 6pm.';}
  else at='Manageable for outdoor activities. Dress for the conditions.';
  cards.push({ico:ai,title:'Activity Advice',text:at});

  // Health
  let hi='🩺',ht='';
  if(uv>=8){hi='🕶';ht=`Dangerously high UV at ${uv.toFixed(1)}. SPF 50+ sunscreen, UV glasses, cover up.`;}
  else if(uv>=5)ht=`UV moderate-high (${uv.toFixed(1)}). Sunscreen and hat recommended outside.`;
  else if(hum>80){hi='💦';ht=`High humidity (${hum}%) feels muggy. Stay hydrated, wear breathable fabrics.`;}
  else if(hum<25){hi='🌵';ht=`Very dry air (${hum}%). Moisturize, drink extra water.`;}
  else if(tmp>35){hi='🥵';ht='Heat stress risk. Drink 2–3L water. Watch for dizziness. Extra care for elderly/children.';}
  else if(tmp<0){hi='🧊';ht='Freezing! Frostbite risk on exposed skin. Cover extremities and limit outdoor time.';}
  else ht='Comfortable conditions. Maintain regular hydration and enjoy the day!';
  cards.push({ico:hi,title:'Health & Wellness',text:ht});

  // Travel
  let ti='🚗',tt='';
  if(isStorm||wnd>15){ti='⛔';tt='Storm/high winds may disrupt travel. Check road conditions, allow extra time.';}
  else if(isSnow){ti='🚨';tt='Snow and ice on roads. Reduce speed, increase following distance. Check closures.';}
  else if(isFog)tt='Fog reducing visibility. Use fog lights, slow down, extra caution at junctions.';
  else if(isRain)tt='Wet roads increase braking distance. Use headlights, watch for flooding.';
  else tt='Good travel conditions. No major weather advisories. Drive safe!';
  cards.push({ico:ti,title:'Travel & Commute',text:tt});

  // Planning
  try{
    if(wx.daily){
      const r3=wx.daily.precipitation_sum.slice(1,4).filter(v=>v>1).length;
      const mx=Math.max(...wx.daily.temperature_2m_max.slice(1,4).filter(v=>typeof v==='number'));
      let pt='';
      if(r3>=2)pt=`Rain expected for ${r3} of next 3 days. Prepare rain gear, reschedule outdoor plans.`;
      else if(mx>tmp+6)pt=`Temperatures rising to ${C(mx)}°${getUnit()} soon. Plan outdoor activities early.`;
      else pt='Next few days look stable. Good window for planning outdoor events!';
      cards.push({ico:'📅',title:'Planning Ahead',text:pt});
    }
  }catch{}
  return cards;
}

// ---- Voice Assistant ----
let _recog=null, _recogOn=false;
function setupVoice(){
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!SR){document.getElementById('vpStatus').textContent='Voice not supported. Use Chrome or Edge.';return;}
  _recog=new SR();_recog.lang='en-US';_recog.interimResults=false;
  _recog.onstart=()=>{_recogOn=true;document.getElementById('vpBars').classList.add('active');document.getElementById('vpStatus').textContent='🎙 Listening…';document.querySelectorAll('.nav-mic').forEach(b=>b.classList.add('on'));};
  _recog.onend=()=>{_recogOn=false;document.getElementById('vpBars').classList.remove('active');document.getElementById('vpStatus').textContent='Tap a command or speak';document.querySelectorAll('.nav-mic').forEach(b=>b.classList.remove('on'));};
  _recog.onerror=()=>{_recogOn=false;document.querySelectorAll('.nav-mic').forEach(b=>b.classList.remove('on'));};
  _recog.onresult=e=>handleVoice(e.results[0][0].transcript);
}
function toggleVoice(){
  const vp=document.getElementById('voicePanel');
  vp.classList.toggle('open');
  if(!_recog)setupVoice();
  if(vp.classList.contains('open')&&_recog&&!_recogOn){try{_recog.start();}catch(e){}}
  else if(!vp.classList.contains('open')&&_recog&&_recogOn)_recog.stop();
}
function askVoice(t){document.getElementById('voicePanel').classList.add('open');handleVoice(t);}
function handleVoice(q){
  document.getElementById('vpHeard').textContent=`"${q}"`;
  const ans=document.getElementById('vpAnswer');
  ans.textContent='…';
  const wx=window._wx, geo=window._geo;
  if(!wx){ans.textContent='No weather data yet. Search for a city first!';return;}
  const c=wx.current, city=geo?geo.city:'your city';
  const tmp=C(c.temperature_2m), fl=C(c.apparent_temperature);
  const hum=c.relative_humidity_2m, wnd=windStr(c.wind_speed_10m);
  const uv=c.uv_index??0, desc=wmo(c.weather_code).label, unit=getUnit();
  const ql=q.toLowerCase();
  let r='';
  if(ql.match(/weather|today|current|outside/))r=`${city}: ${desc}, ${tmp}°${unit}, feels like ${fl}°${unit}. Humidity ${hum}%.`;
  else if(ql.match(/temp|hot|cold|warm|degree/))r=`${city} temperature: ${tmp}°${unit}, feels like ${fl}°${unit}.`;
  else if(ql.match(/rain|umbrella|wet/)){const rn=[51,53,55,61,63,65,80,81,82].includes(c.weather_code);r=rn?`Yes, it's ${desc.toLowerCase()} in ${city}. Bring an umbrella!`:`No rain in ${city} right now (${desc.toLowerCase()}).`;}
  else if(ql.match(/wind/))r=`Wind in ${city}: ${windStr(c.wind_speed_10m)}, direction ${windDirLabel(c.wind_direction_10m)}. Gusts up to ${windStr(c.wind_gusts_10m||c.wind_speed_10m)}.`;
  else if(ql.match(/humid/))r=`Humidity in ${city}: ${hum}%. ${hum>75?'Quite muggy!':hum<30?'Very dry air.':'Comfortable.'}`;
  else if(ql.match(/wear|dress|outfit/))r=buildAI(wx)[0].text;
  else if(ql.match(/uv|sunscreen/))r=uv>=8?`Very high UV (${uv.toFixed(1)})! Sunscreen essential.`:uv>=5?`UV is ${uv.toFixed(1)}, moderate. Sunscreen recommended.`:`Low UV (${uv.toFixed(1)}). No special protection needed.`;
  else if(ql.match(/forecast|week|days/)){if(wx.daily){const days=wx.daily.time.slice(1,4).map((t,i)=>`${dayLabel(t,i+1)}: ${wmo(wx.daily.weather_code[i+1]).label}, ${C(wx.daily.temperature_2m_max[i+1])}°/${C(wx.daily.temperature_2m_min[i+1])}°`);r=`Forecast for ${city}: ${days.join('; ')}.`;}}
  else if(ql.match(/sunrise|sunset/)){r=`Sunrise: ${fmtTime(wx.daily.sunrise[0])}, Sunset: ${fmtTime(wx.daily.sunset[0])}.`;}
  else if(ql.match(/hello|hi |hey/))r=`Hello! SkyCast Pro tracking weather in ${city}. Ask me anything!`;
  else r=`I can help with temperature, rain, wind, humidity, UV, forecast, what to wear, sunrise/sunset. Try asking!`;
  ans.textContent=r;
  if('speechSynthesis'in window){speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(r);u.rate=0.95;speechSynthesis.speak(u);}
}

// ---- Chart Helpers ----
const CHART_OPTS = {
  responsive:true, maintainAspectRatio:true,
  plugins:{
    legend:{display:false},
    tooltip:{
      backgroundColor:'rgba(6,11,24,0.96)',borderColor:'rgba(255,255,255,0.08)',borderWidth:1,
      titleColor:'#e8f0fe',bodyColor:'rgba(232,240,254,0.6)',padding:12,cornerRadius:10,
    },
  },
  scales:{
    x:{grid:{color:'rgba(255,255,255,0.04)',drawBorder:false},ticks:{color:'rgba(232,240,254,0.4)',font:{family:'Nunito',size:11}}},
    y:{grid:{color:'rgba(255,255,255,0.04)',drawBorder:false},ticks:{color:'rgba(232,240,254,0.4)',font:{family:'Nunito',size:11}}},
  },
};
