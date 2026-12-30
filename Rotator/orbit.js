/* Orbital propagation uses satellite.js; field package and pass calculations are project-specific. */
(function(root){
"use strict";
const rad=Math.PI/180, deg=180/Math.PI, day=86400000;
function parseTLE(text){
 const lines=text.split(/\r?\n/).map(s=>s.trimEnd()).filter(s=>s.trim()&&!s.startsWith("#"));
 const out=[];let name="";
 for(let i=0;i<lines.length;i++){
  const a=lines[i],b=lines[i+1];
  if(a.startsWith("1 ")&&b?.startsWith("2 ")){
   const id=a.slice(2,7).trim();
   if(!/^\d{1,5}$/.test(id)||id!==b.slice(2,7).trim()||a.length<69||b.length<69)throw Error("Invalid TLE catalog number or line length");
   const y=Number(a.slice(18,20)),d=Number(a.slice(20,32));
   if(!Number.isFinite(d)||d<1||d>=367)throw Error("Invalid TLE epoch");
   const epoch=new Date(Date.UTC(y<57?2000+y:1900+y,0,1)+(d-1)*day).toISOString();
   out.push({id:String(Number(id)),name:name.replace(/^0\s+/,"").trim()||"NORAD "+id,format:"tle",line1:a,line2:b,epoch});
   i++;name="";
  }else if(!a.startsWith("1 ")&&!a.startsWith("2 "))name=a.trim();
  else throw Error("TLE line pair missing or malformed");
 }
 if(!out.length)throw Error("No TLE pairs found");
 return out;
}
function parseOMM(record){
 const id=String(record.NORAD_CAT_ID);
 if(!/^\d{1,9}$/.test(id)||Number(id)<1)throw Error("Invalid OMM identifier");
 const required=["MEAN_MOTION","ECCENTRICITY","INCLINATION","RA_OF_ASC_NODE","ARG_OF_PERICENTER","MEAN_ANOMALY","BSTAR","MEAN_MOTION_DOT"];
 if(required.some(k=>record[k]===null||record[k]===""||!Number.isFinite(Number(record[k]))))throw Error("Invalid OMM elements");
 const raw=String(record.EPOCH),epoch=new Date(/Z$|[+-]\d\d:\d\d$/.test(raw)?raw:raw+"Z").toISOString();
 return {id:String(Number(id)),name:String(record.OBJECT_NAME||"NORAD "+id),format:"omm",omm:record,epoch};
}
function normalizeRecord(r){
 if(r.format==="tle"){
  const x=parseTLE(String(r.name||"").replace(/[\r\n]/g," ")+"\n"+r.line1+"\n"+r.line2)[0];
  if(x.id!==String(r.id))throw Error("TLE ID mismatch");return x;
 }
 if(r.format==="omm"){const x=parseOMM(r.omm);if(x.id!==String(r.id))throw Error("OMM ID mismatch");return x}
 throw Error("Unknown orbital format");
}
function locationValid(p){return p&&typeof p.lat==="number"&&typeof p.lon==="number"&&typeof p.alt==="number"&&Number.isFinite(p.lat)&&Math.abs(p.lat)<=90&&Number.isFinite(p.lon)&&Math.abs(p.lon)<=180&&Number.isFinite(p.alt)&&p.alt>=-500&&p.alt<=10000}
function makeLook(record,loc,lib){
 if(!lib)throw Error("SGP4 library is unavailable. Open the planner online once.");
 const sat=record.format==="tle"?lib.twoline2satrec(record.line1,record.line2):lib.json2satrec(record.omm);
 if(sat.error)throw Error("SGP4 initialization failed ("+sat.error+")");
 const observer={latitude:loc.lat*rad,longitude:loc.lon*rad,height:loc.alt/1000};
 return function(t){
  const date=new Date(t),pv=lib.propagate(sat,date);
  if(!pv?.position||sat.error)throw Error("SGP4 propagation failed");
  const a=lib.ecfToLookAngles(observer,lib.eciToEcf(pv.position,lib.gstime(date)));
  const el=a.elevation*deg,az=(a.azimuth*deg+360)%360;
  if(!Number.isFinite(el)||!Number.isFinite(az))throw Error("Invalid look angles");
  return {az,el};
 };
}
function crossing(look,a,b,rising){
 while(b-a>500){const m=(a+b)/2;if((look(m).el>=0)===rising)b=m;else a=m}
 return Math.round((a+b)/2);
}
function findPeak(look,a,b,best){
 const step=30000;
 let lo=Math.max(a,best-step),hi=Math.min(b,best+step);
 while(hi-lo>500){const p=lo+(hi-lo)/3,q=hi-(hi-lo)/3;if(look(p).el<look(q).el)lo=p;else hi=q}
 const t=Math.round((lo+hi)/2);return {time:t,...look(t)};
}
function findPasses(look,start,end,minPeak=0){
 const step=30000,results=[];
 let prevT=start,prev=look(start),aos=null,ongoing=false,best=start,bestEl=prev.el;
 if(prev.el>=0){ongoing=true;aos=start;for(let t=start-step;t>=start-day;t-=step){const e=look(t);if(e.el<0){aos=crossing(look,t,t+step,true);break}aos=t;if(e.el>bestEl){bestEl=e.el;best=t}}}
 const emit=(los,open)=>{
  const from=aos,peak=findPeak(look,from,los,best);
  if(peak.el>=minPeak)results.push({aos:from,los:open?null:los,peakTime:peak.time,peakEl:peak.el,peakAz:peak.az,aosAz:look(from).az,losAz:open?null:look(los).az,ongoing,continuous:open&&ongoing&&from<=start-day+step});
 };
 while(prevT<end){
  const t=Math.min(prevT+step,end),cur=look(t);
  if(prev.el<0&&cur.el>=0){aos=crossing(look,prevT,t,true);ongoing=false;best=t;bestEl=cur.el}
  if(aos!==null&&cur.el>bestEl){bestEl=cur.el;best=t}
  if(aos!==null&&prev.el>=0&&cur.el<0){emit(crossing(look,prevT,t,false),false);aos=null}
  prev=cur;prevT=t;
 }
 if(aos!==null)emit(end,true);
 return results;
}
const api={parseTLE,parseOMM,normalizeRecord,locationValid,makeLook,findPasses};
if(typeof module!=="undefined")module.exports=api;else root.Orbit=api;
})(globalThis);