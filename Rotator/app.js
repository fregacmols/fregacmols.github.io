"use strict";
const $=id=>document.getElementById(id), HOUR=3600000, DB="evilroot.rotator.planner.v1", SCHEMA="evilroot.rotator.field";
const presets=[
 ["57166","METEOR-M N2-3","L-band HRPT · 1700 MHz · current RF setup"],
 ["59051","METEOR-M N2-4","L-band HRPT · 1700 MHz · current RF setup"],
 ["38771","METOP-B","L-band AHRPT · 1701.3 / 1707 MHz · wider signal; RTL-SDR reception may be challenging"],
 ["43689","METOP-C","L-band AHRPT · 1701.3 / 1707 MHz · wider signal; RTL-SDR reception may be challenging"],
 ["43013","NOAA-20","X-band HRD · 7812 MHz · requires different RF equipment"],
 ["54234","NOAA-21","X-band HRD · 7812 MHz · requires different RF equipment"],
 ["25544","ISS","VHF/UHF amateur radio · separate antenna; check activity"],
 ["27607","SO-50","VHF/UHF FM amateur radio · separate antenna; check activity"],
 ["43017","AO-91","VHF/UHF FM amateur radio · separate antenna; check activity"],
 ["60133","GOES-19","L-band HRIT · 1694.1 MHz · geostationary"],
 ["41866","GOES-16","L-band HRIT · 1694.1 MHz nominal · check service status"],
 ["43226","GOES-17","L-band HRIT · 1694.1 MHz nominal · check service status"],
 ["51850","GOES-18","L-band HRIT · 1694.1 MHz · geostationary"]
];
const initial=()=>({objects:presets.slice(0,4).map(([id,name])=>({id,name})),location:null,blockedUntil:0,days:3,minPeak:20});
let state=initial(),storageOK=true,busy=false,predictToken=0;
try{const raw=localStorage.getItem(DB);if(raw){const s=JSON.parse(raw);if(Array.isArray(s.objects)){state={...state,...s};if(!Orbit.locationValid(state.location))state.location=null}}}catch(e){storageOK=false}
function save(){try{localStorage.setItem(DB,JSON.stringify(state));storageOK=true;return true}catch(e){storageOK=false;notice("Device storage is unavailable. Export your package before closing this page.",true);return false}}
function notice(s,warn=false){$("notice").textContent=s;$("notice").classList.toggle("warn",warn)}
function el(tag,cls,text){const x=document.createElement(tag);if(cls)x.className=cls;if(text!==undefined)x.textContent=text;return x}
function network(){const online=navigator.onLine;$("connectivity").textContent=online?"Online":"Offline";$("connectivity").classList.toggle("online",online);$("update").disabled=busy||!online}
function age(epoch){const h=(Date.now()-Date.parse(epoch))/HOUR;if(!Number.isFinite(h))return "Unknown epoch";if(h<0)return "Future epoch";if(h<24)return Math.floor(h)+"h old";return (h/24).toFixed(1)+"d old"}
function invalidate(){predictToken++;$("passes").replaceChildren();$("remaining-passes").replaceChildren();$("more-passes").hidden=true;$("pass-status").textContent="Settings or data changed. Calculate passes.";$("predict").disabled=busy}
function showLocation(){const l=state.location;if(l){$("lat").value=l.lat;$("lon").value=l.lon;$("alt").value=l.alt;$("location-info").textContent="Saved: "+l.lat.toFixed(5)+"°, "+l.lon.toFixed(5)+"°, "+Math.round(l.alt)+" m."}else{$("location-info").textContent="No observer location saved. GPS coordinates stay on this device unless you export them."}}
function setLocation(l){if(!Orbit.locationValid(l)){notice("Enter valid latitude, longitude and altitude.",true);return false}state.location=l;showLocation();invalidate();if(save())notice("Observer location saved.");return true}
$("save-location").onclick=()=>{const lat=$("lat").value.trim(),lon=$("lon").value.trim(),alt=$("alt").value.trim();if(!lat||!lon){notice("Latitude and longitude are required.",true);return}setLocation({lat:Number(lat),lon:Number(lon),alt:alt?Number(alt):0})};
$("gps").onclick=()=>{if(!navigator.geolocation){notice("GPS is unavailable. Enter coordinates manually.",true);return}$("gps").disabled=true;notice("Waiting for location permission and GPS…");navigator.geolocation.getCurrentPosition(p=>{const a=p.coords;$("gps").disabled=false;setLocation({lat:a.latitude,lon:a.longitude,alt:a.altitude==null?0:a.altitude});},e=>{$("gps").disabled=false;notice("Could not obtain GPS: "+e.message+". Enter coordinates manually.",true)},{enableHighAccuracy:true,timeout:20000,maximumAge:60000})};
function renderObjects(){
 const box=$("objects");box.replaceChildren();
 let count=0;
 for(const obj of state.objects){
  const row=el("div","object"),info=el("div");
  info.append(el("strong","",obj.name));
  const preset=presets.find(p=>p[0]===obj.id);if(preset)info.append(el("small","",preset[2]));
  let label="NORAD "+obj.id+" · ";
  if(obj.record){count++;label+=obj.record.format.toUpperCase()+" · epoch "+age(obj.record.epoch)}else label+="No orbital data";
  const stale=obj.record&&Date.now()-Date.parse(obj.record.epoch)>72*HOUR;
  info.append(el("small",stale?"stale":"",label));
  const remove=el("button","secondary","Remove");remove.type="button";remove.disabled=busy;remove.setAttribute("aria-label","Remove "+obj.name);
  remove.onclick=()=>{state.objects=state.objects.filter(x=>x.id!==obj.id);save();renderObjects();invalidate()};
  row.append(info,remove);box.append(row);
 }
 if(!state.objects.length)box.append(el("p","muted","No objects selected. Add satellites below."));
 $("summary").textContent=count+" of "+state.objects.length+" objects have cached data";
 const cat=$("catalog");cat.replaceChildren();
 for(const [id,name,kind] of presets){if(state.objects.some(x=>x.id===id))continue;const b=el("button","secondary","+ "+name+" · "+kind);b.title="NORAD "+id;b.type="button";b.disabled=busy;b.onclick=()=>addObject(id,name);cat.append(b)}
 $("export-json").disabled=count===0;$("export-tle").disabled=!state.objects.some(x=>x.record?.format==="tle");
 $("custom").querySelector("button").disabled=busy;
}
function addObject(id,name){
 id=String(Number(id));if(!/^\d{1,9}$/.test(id)||Number(id)<1){notice("Enter a valid NORAD catalog number.",true);return}
 if(state.objects.some(x=>x.id===id)){notice("That object is already in your list.",true);return}
 state.objects.push({id,name:(name.trim()||"NORAD "+id).replace(/[\r\n]/g," ")});save();renderObjects();invalidate();
}
$("custom").onsubmit=e=>{e.preventDefault();if(busy)return;addObject($("norad").value,$("sat-name").value);e.target.reset()};
async function refresh(){
 if(busy)return;if(!navigator.onLine){notice("No internet connection. Cached orbital data is still available.",true);return}
 if(Date.now()<state.blockedUntil){notice("CelesTrak requested a pause. Try after "+new Date(state.blockedUntil).toLocaleTimeString()+".",true);return}
 const todo=state.objects.filter(o=>!o.attemptedAt||Date.now()-o.attemptedAt>2*HOUR||(!o.record&&Date.now()-o.attemptedAt>15*60000));
 if(!todo.length){notice("All selected objects were checked recently. CelesTrak updates about every two hours.");return}
 busy=true;network();renderObjects();invalidate();let ok=0,failed=[];
 for(const o of todo){
  notice("Updating "+o.name+" ("+(ok+failed.length+1)+"/"+todo.length+")…");o.attemptedAt=Date.now();save();
  try{
   const modern=Number(o.id)>99999,url="https://celestrak.org/NORAD/elements/gp.php?CATNR="+o.id+"&FORMAT="+(modern?"JSON":"TLE");
   const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);let resp,body;
   try{resp=await fetch(url,{signal:controller.signal,cache:"no-store"});body=await resp.text()}finally{clearTimeout(timer)}
   if(!resp.ok){if(resp.status===403||resp.status===429||resp.status>=500){state.blockedUntil=Date.now()+15*60000;throw Error("Service requested a pause ("+resp.status+")")}throw Error("HTTP "+resp.status)}
   const records=modern?JSON.parse(body).map(Orbit.parseOMM):Orbit.parseTLE(body);
   const rec=records.find(x=>x.id===o.id);if(!rec)throw Error("No matching orbital record");
   if(!window.satellite)throw Error("Orbital library failed to load. Reopen online.");
   Orbit.makeLook(rec,{lat:0,lon:0,alt:0},window.satellite)(Date.now());
   o.record=rec;o.fetchedAt=Date.now();if(o.name.startsWith("NORAD "))o.name=rec.name;ok++;
  }catch(e){failed.push(o.name+": "+e.message);if(!navigator.onLine||Date.now()<state.blockedUntil||e.name==="AbortError"||e instanceof TypeError){state.blockedUntil=Math.max(state.blockedUntil,Date.now()+15*60000);break}}
  save();
 }
 busy=false;save();network();renderObjects();$("predict").disabled=false;
 notice("Updated "+ok+" object"+(ok===1?"":"s")+(failed.length?". "+failed.join("; ")+". Existing cached data was retained. Use Import saved data if direct download fails.":". Orbital data is ready for offline use."),failed.length>0||!storageOK);
}
$("update").onclick=refresh;
function direction(az){return ["N","NNE","NE","ENE","E","ESE","SE","SSE","S","SSW","SW","WSW","W","WNW","NW","NNW"][Math.round(az/22.5)%16]}
function angle(n){return n==null?"—":Math.round(n)+"° "+direction(n)}
function local(t){return new Date(t).toLocaleString(undefined,{weekday:"short",month:"short",day:"numeric",hour:"numeric",minute:"2-digit"})}
function passCard(p){
 const card=el("article","pass"),a=el("div"),peak=el("div","peak",Math.round(p.peakEl)+"°");
 a.append(el("div","pass-name",p.name),el("div","pass-time",p.continuous?"Continuously above horizon":(p.ongoing?"In progress · ":"")+local(p.aos)));
 if(p.stale)a.append(el("small","muted","Orbital epoch older than 3 days"));
 peak.append(el("span","","peak elevation"));card.append(a,peak);
 const meter=el("div","pass-meter"),bar=el("i");bar.style.width=Math.max(0,Math.min(100,p.peakEl/90*100))+"%";meter.append(bar);card.append(meter);
 const details=el("div","pass-details");
 const duration=p.los?Math.round((p.los-p.aos)/60000)+" min":"Beyond forecast";
 for(const [label,value] of [["AOS azimuth",p.continuous?"—":angle(p.aosAz)],["LOS azimuth",angle(p.losAz)],["Duration",duration],["Peak time",local(p.peakTime)],["Peak azimuth",angle(p.peakAz)],["LOS",p.los?local(p.los):"—"]]){
  const d=el("div");d.append(el("b","",label),el("span","",value));details.append(d);
 }
 card.append(details);return card;
}
async function predict(){
 if(busy)return;const token=++predictToken,loc=state.location,objects=state.objects.filter(o=>o.record);
 $("passes").replaceChildren();$("remaining-passes").replaceChildren();$("more-passes").hidden=true;
 if(!Orbit.locationValid(loc)||!objects.length){$("pass-status").textContent="Save a location and update orbital data first.";return}
 if(!window.satellite){$("pass-status").textContent="SGP4 library failed to load. Reopen online before going offline.";return}
 $("predict").disabled=true;const start=Date.now(),end=start+Number($("days").value)*24*HOUR,min=Number($("elevation").value),all=[],errors=[];
 for(let i=0;i<objects.length;i++){
  if(token!==predictToken)return;
  const o=objects[i];$("pass-status").textContent="Calculating "+o.name+" ("+(i+1)+"/"+objects.length+")…";
  await new Promise(r=>setTimeout(r,0));if(token!==predictToken)return;
  try{const look=Orbit.makeLook(o.record,loc,window.satellite);for(const p of Orbit.findPasses(look,start,end,min))all.push({...p,name:o.name,stale:Date.now()-Date.parse(o.record.epoch)>72*HOUR})}
  catch(e){errors.push(o.name+": "+e.message)}
 }
 if(token!==predictToken)return;
 all.sort((a,b)=>a.aos-b.aos);$("passes").append(...all.slice(0,20).map(passCard));if(all.length>20){$("remaining-passes").append(...all.slice(20).map(passCard));$("more-passes").hidden=false}
 $("pass-status").textContent=all.length+" matching passes or visibility windows"+(errors.length?". Could not calculate "+errors.join("; "):". Predictions assume a clear, unobstructed horizon and are not a reception guarantee.");$("predict").disabled=false;
}
$("predict").onclick=predict;
for(const [id,key] of [["days","days"],["elevation","minPeak"]]){$(id).value=String(state[key]);$(id).onchange=()=>{state[key]=Number($(id).value);save();invalidate()}}
function download(name,content,type){const url=URL.createObjectURL(new Blob([content],{type}));const a=el("a");a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)}
function stamp(){return new Date().toISOString().slice(0,10)}
$("export-json").onclick=()=>{const sats=state.objects.filter(o=>o.record).map(o=>({...o.record,name:o.name,fetchedAt:o.fetchedAt||null}));if(!sats.length)return;const data={schema:SCHEMA,version:1,exportedAt:new Date().toISOString(),observer:state.location, satellites:sats};download("rotator-field-"+stamp()+".json",JSON.stringify(data,null,2),"application/json");notice("Field package prepared with "+sats.length+" orbital records.")};
$("export-tle").onclick=()=>{const sats=state.objects.filter(o=>o.record?.format==="tle");if(!sats.length)return;download("rotator-"+stamp()+".tle",sats.map(o=>o.name.replace(/[\r\n]/g," ")+"\n"+o.record.line1+"\n"+o.record.line2).join("\n")+"\n","text/plain");notice("TLE download prepared. OMM-only objects are not included.")};
$("import").onchange=async e=>{const file=e.target.files[0];e.target.value="";if(!file||busy)return;if(file.size>1000000){notice("File is larger than 1 MB.",true);return}
 try{
  const raw=await file.text();let incoming,loc=null;
  if(/^\s*[\[{]/.test(raw)){const p=JSON.parse(raw);if(p.schema===SCHEMA&&p.version===1&&Array.isArray(p.satellites)){incoming=p.satellites.map(Orbit.normalizeRecord);if(Orbit.locationValid(p.observer))loc=p.observer}else if(Array.isArray(p)){incoming=p.map(Orbit.parseOMM)}else throw Error("Unsupported JSON package")}
  else incoming=Orbit.parseTLE(raw);
  if(!incoming.length)throw Error("No orbital records in file");
  for(const r of incoming){if(window.satellite)Orbit.makeLook(r,{lat:0,lon:0,alt:0},window.satellite)(Date.now())}
  for(const r of incoming){let o=state.objects.find(x=>x.id===r.id);if(!o){o={id:r.id,name:r.name};state.objects.push(o)}if(!o.record||Date.parse(r.epoch)>=Date.parse(o.record.epoch)){o.record=r;o.fetchedAt=null}}
  if(loc){state.location=loc;showLocation()}save();renderObjects();invalidate();notice("Imported "+incoming.length+" orbital records. Newer cached epochs were preserved.");
 }catch(err){notice("Import failed: "+err.message,true)}
};
window.addEventListener("online",network);window.addEventListener("offline",network);
let installEvent;
window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();installEvent=e;$("install").hidden=false});
$("install").onclick=async()=>{if(!installEvent)return;await installEvent.prompt();await installEvent.userChoice;installEvent=null;$("install").hidden=true};
window.addEventListener("appinstalled",()=>{$("install").hidden=true});
if("serviceWorker" in navigator){navigator.serviceWorker.register("./sw.js").then(()=>{return navigator.serviceWorker.ready}).then(async()=>{const c=await caches.open("rotator-planner-v0.1.1");const hit=await c.match("https://cdn.jsdelivr.net/npm/satellite.js@6.0.2/dist/satellite.min.js");$("offline-ready").textContent=hit?"Offline app ready":"Offline cache incomplete"}).catch(()=>$("offline-ready").textContent="Offline app not installed")}else $("offline-ready").textContent="Offline app not supported";
showLocation();renderObjects();network();
notice(!storageOK?"Persistent storage is unavailable. Export data before leaving.":!window.satellite?"SGP4 library did not load. Reopen while online.":state.objects.some(o=>o.record)?"Cached orbital data loaded. Update online when needed.":"Choose your satellites, update orbital data, and save your location.",!storageOK||!window.satellite);
