// Uchumika Family App — version 2
// Firebase Authentication + Cloud Firestore, bundled for Android (Capacitor) and the web.
import { initializeApp, deleteApp } from 'firebase/app';
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword,
  sendPasswordResetEmail, signOut, browserLocalPersistence, setPersistence, EmailAuthProvider, reauthenticateWithCredential, deleteUser } from 'firebase/auth';
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, doc, collection, query, where,
  onSnapshot, setDoc as hset, updateDoc as hupd, deleteDoc as hdel, getDoc, getDocs, getDocFromCache, getDocsFromCache, writeBatch } from 'firebase/firestore';
import { LocalNotifications } from '@capacitor/local-notifications';
import { firebaseConfig } from './firebase-config.js';
import { SW } from './i18n.js';

/* ================= language & look ================= */
let lang=lsGet('uch-lang')||'en';
const t=s=>lang==='sw'&&SW[s]?SW[s]:s;
const THEMES=[['teal','#0b5d63'],['blue','#1e4f9c'],['green','#2f6b2f'],['purple','#5b3f8c'],['maroon','#8a2846'],['orange','#b8541b'],['charcoal','#2f3640']];
function applyLook(){
  const c=(THEMES.find(x=>x[0]===lsGet('uch-theme'))||THEMES[0])[1],r=document.documentElement.style;
  r.setProperty('--band',c);r.setProperty('--teal',`light-dark(${c}, color-mix(in srgb, ${c} 45%, white))`);
  r.setProperty('--soft',`light-dark(color-mix(in srgb, ${c} 12%, white), color-mix(in srgb, ${c} 35%, #0d1416))`);
  const m=lsGet('uch-mode')||'auto';if(m==='auto')document.documentElement.removeAttribute('data-theme');else document.documentElement.dataset.theme=m;
  document.querySelector('meta[name=theme-color]')?.setAttribute('content',c);document.documentElement.lang=lang;
}

/* ================= basics ================= */
function lsGet(k){try{return localStorage.getItem(k)}catch(e){return null}}
function lsSet(k,v){try{v==null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch(e){}}
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const ymd=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const today=()=>ymd(new Date());
const pd=s=>{const[y,m,d]=String(s).split('-').map(Number);return new Date(y,(m||1)-1,d||1)};
const addDays=(s,n)=>{const d=pd(s);d.setDate(d.getDate()+n);return ymd(d)};
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const sum=(a,f)=>a.reduce((s,x)=>s+(Number(f(x))||0),0);
const minS=(a,b)=>a<b?a:b,maxS=(a,b)=>a>b?a:b;
const clean=o=>JSON.parse(JSON.stringify(o));
const uniq=a=>[...new Set(a.filter(Boolean))];
const pct=(a,b)=>b?Math.round(a/b*100):0;

/* ================= reference lists ================= */
const WORDS=['First','Second','Third','Fourth','Fifth','Sixth','Seventh','Eighth','Ninth','Tenth','Eleventh','Twelfth','Thirteenth','Fourteenth','Fifteenth','Sixteenth','Seventeenth','Eighteenth','Nineteenth','Twentieth'];
const POS=['Father','Mother',...WORDS.map(w=>w+' child'),'Grandparent','Other relative','Family friend','Neighbor','House help / Cook'];
const posTxt=m=>m?(/^Other|friend|Neighbor/.test(m.pos)&&m.posOther?t(m.pos)+' ('+m.posOther+')':t(m.pos)):'';
const SECS=[['budget','Budget & spending'],['giving','Giving & contributions'],['goals','Goals & activities'],['meals','Meal plan'],['stock','Home stock'],['reports','Family reports'],['chat','Chat']];
const defAccess=p=>p==='House help / Cook'?{meals:true,stock:true,chat:true}:(p==='Family friend'||p==='Neighbor')?{goals:true,chat:true}:{budget:true,giving:true,goals:true,meals:true,stock:true,reports:true,chat:true};
const OUTC=[['Food & groceries','Need'],['Rent & housing','Need'],['Transport','Need'],['Utilities (power, water, gas)','Need'],['Airtime & internet','Need'],['School fees','Need'],['School transport','Need'],['School items & uniforms','Need'],['Health & medicine','Need'],['House help wages','Need'],['Debt repayment','Need'],['Clothing','Want'],['Household items & repairs','Need'],['Leisure & eating out','Want'],['Gifts & celebrations','Want'],['Savings','Saving'],['Emergency fund','Saving'],['Investment','Saving'],['Other','Want']];
const PRI=Object.fromEntries(OUTC);
const INC=['Salary','Business income','Consulting','Rent income','Farm income','Gifts & support','Other income'];
const GIVC=['Tithe','Offering','Church contributions','Weddings','Send-offs','Funerals','Other social contributions','Contingencies','Other'];
const SLOTS=['Breakfast','Lunch','Dinner','Snack','Other'];
const DOWS=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
const LEVELS=[['year','Yearly'],['quarter','Quarterly'],['month','Monthly'],['week','Weekly'],['day','Daily']];
const LVI=Object.fromEntries(LEVELS.map(([k],i)=>[k,i]));
const FREQS=[['daily','Every day'],['weekly','Once a week'],['weekdays','Selected days of the week'],['monthly','Once a month'],['monthdates','Selected dates of the month'],['once','Once, any time before the end']];
const STOCK_CATS=[['food','Food'],['medicine','Medicine'],['clothing','Clothing'],['school','School items'],['cleaning','Cleaning & household'],['toiletries','Toiletries & personal care'],['fuel','Gas, fuel & energy'],['kitchen','Kitchen & utensils'],['other','Other']];
const UNITS=['g','kg','ml','L','pcs','packets','bottles','tablets','boxes','bags','tins','pairs','sets','bunches','loaves','trays','Other'];
const CONV={g:['w',1],kg:['w',1000],ml:['v',1],L:['v',1000]};
const convert=(q,from,to)=>{if(from===to)return q;const a=CONV[from],b=CONV[to];return a&&b&&a[0]===b[0]?q*a[1]/b[1]:null};
const CURS=['TZS','KES','UGX','RWF','USD','EUR','GBP'];
const EMOJI=['😀','😂','😍','🙏','👍','👏','🎉','❤️','😢','😮','🔥','🙌','🤝','✅','💪','🍲'];
const isOther=v=>/^Other/.test(v||'');

/* ================= periods ================= */
function isoWeek(s){const d=pd(s);const x=new Date(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate()));const k=x.getUTCDay()||7;x.setUTCDate(x.getUTCDate()+4-k);const y=x.getUTCFullYear();return y+'-W'+pad(Math.ceil(((x-Date.UTC(y,0,1))/864e5+1)/7))}
function weekStart(key){const y=+key.slice(0,4),w=+key.slice(6);const j4=new Date(y,0,4);const k=j4.getDay()||7;return ymd(new Date(y,0,4-k+1+(w-1)*7))}
function keyOf(per,s){return per==='day'?s:per==='week'?isoWeek(s):per==='month'?s.slice(0,7):per==='quarter'?s.slice(0,4)+'-Q'+(Math.floor((+s.slice(5,7)-1)/3)+1):s.slice(0,4)}
function range(per,key){
  if(per==='day')return[key,key];
  if(per==='week'){const a=weekStart(key);return[a,addDays(a,6)]}
  if(per==='month'){const[y,m]=key.split('-').map(Number);return[key+'-01',ymd(new Date(y,m,0))]}
  if(per==='quarter'){const y=+key.slice(0,4),q=+key.slice(6);return[y+'-'+pad(q*3-2)+'-01',ymd(new Date(y,q*3,0))]}
  return[key+'-01-01',key+'-12-31']}
const periodEnd=(per,s)=>range(per,keyOf(per,s))[1];
const inter=(a,b)=>a[0]<=b[1]&&b[0]<=a[1];
const locale=()=>lang==='sw'?'sw-TZ':'en-GB';
const fmtD=(s,o)=>{try{return pd(s).toLocaleDateString(locale(),o||{day:'numeric',month:'short'})}catch(e){return s}};
const monLabel=m=>fmtD(m+'-01',{month:'long',year:'numeric'});
function perLabel(per,key){
  if(per==='day')return fmtD(key,{weekday:'short',day:'numeric',month:'short',year:'numeric'});
  if(per==='week'){const[a,b]=range('week',key);return t('Week')+' '+(+key.slice(6))+' · '+fmtD(a)+' – '+fmtD(b)}
  if(per==='month')return monLabel(key);
  if(per==='quarter')return t('Quarter')+' '+key.slice(6)+' '+key.slice(0,4);
  return key}
const dowIdx=s=>(pd(s).getDay()+6)%7;
function shiftPeriod(per,s,n){const d=pd(s);if(per==='day')d.setDate(d.getDate()+n);else if(per==='week')d.setDate(d.getDate()+7*n);else if(per==='month')d.setMonth(d.getMonth()+n,1);else if(per==='quarter')d.setMonth(d.getMonth()+3*n,1);else d.setFullYear(d.getFullYear()+n,0,1);return ymd(d)}
const gRange=g=>[g.start,g.end];

/* ================= Firebase ================= */
const configured=!String(firebaseConfig.apiKey).startsWith('PASTE');
let app,auth,db;
if(configured){
  app=initializeApp(firebaseConfig);auth=getAuth(app);setPersistence(auth,browserLocalPersistence).catch(()=>{});
  try{db=initializeFirestore(app,{localCache:persistentLocalCache({tabManager:persistentMultipleTabManager()})})}catch(e){db=initializeFirestore(app,{})}
}

/* ================= offline-safe saving =================
   Every change is written to the device's own database first (it survives closing the app and switching the phone off)
   and Firestore uploads it automatically when the internet is back. Forms never wait for the server. */
let inflight=0;
const online=()=>navigator.onLine!==false;
function soft(p){inflight++;netBar();let late=false;
  const r=p.then(()=>{},e=>{if(late)toast(authErr(e));else throw e}).finally(()=>{inflight--;netBar()});
  return Promise.race([r,new Promise(res=>setTimeout(()=>{late=true;res()},online()?2500:0))])}
const setDoc=(...a)=>soft(hset(...a)),updateDoc=(...a)=>soft(hupd(...a)),deleteDoc=(...a)=>soft(hdel(...a));
const needNet=()=>{if(!online())throw new Error(t('This needs an internet connection. Connect and try again.'))};
async function gd(r){if(!online())try{return await getDocFromCache(r)}catch(e){}try{return await getDoc(r)}catch(e){return await getDocFromCache(r)}}
async function gds(q){if(!online())try{return await getDocsFromCache(q)}catch(e){}try{return await getDocs(q)}catch(e){return await getDocsFromCache(q)}}
const pend={};let cacheOnly=false;
function netBar(){const el=document.getElementById('netbar');if(!el)return;const n=Object.values(pend).reduce((a,b)=>a+b,0)+inflight;
  const off=!online();
  el.innerHTML=off?`<div class="netbar off">📴 ${t('Offline. Your entries are saved on this device and will sync when the internet is back.')}${n?' '+n+' '+t('waiting to sync.'):''}</div>`:n?`<div class="netbar">🔄 ${t('Syncing')} ${n} ${n===1?t('change…'):t('changes…')}</div>`:''}
addEventListener('online',()=>{netBar();sched()});addEventListener('offline',()=>{netBar();sched()});

/* ================= several families per email =================
   users/{uid}/fams/{fid} = one membership; users/{uid}/keys/{fid} = that family's own password (hashed, private).
   A family password is asked when the person belongs to more than one family and has not opened that family on this
   device in the last 24 hours. */
let fams=[],invs=[],keys={},lockFid=null,lockMode='',famPicker=false,justSigned=false;
const DAY=864e5;
const openKey=f=>'uch-open-'+user?.uid+'-'+f,keyKey=f=>'uch-key-'+user?.uid+'-'+f;
const markOpen=f=>lsSet(openKey(f),String(Date.now()));
const b64=a=>btoa(String.fromCharCode(...new Uint8Array(a))),ub64=x=>Uint8Array.from(atob(x),c=>c.charCodeAt(0));
async function pwHash(pw,salt){const k=await crypto.subtle.importKey('raw',new TextEncoder().encode(pw),'PBKDF2',false,['deriveBits']);return b64(await crypto.subtle.deriveBits({name:'PBKDF2',salt:ub64(salt),iterations:120000,hash:'SHA-256'},k,256))}
async function makeKey(pw){const salt=b64(crypto.getRandomValues(new Uint8Array(16)));return{s:salt,h:await pwHash(pw,salt),ts:Date.now()}}
const checkKey=async(k,pw)=>!!k&&(await pwHash(pw,k.s))===k.h;
function lockState(f){if(fams.length<2)return'';if(!keys[f])return'set';return Date.now()-Number(lsGet(openKey(f))||0)>DAY?'enter':''}
async function saveKey(f,pw){
  if(String(pw).length<6)throw new Error(t('Use at least 6 characters.'));
  for(const o of fams)if(o.fid!==f&&keys[o.fid]&&await checkKey(keys[o.fid],pw))throw new Error(t('Use a different password from your other families.'));
  const k=await makeKey(pw);keys[f]=k;lsSet(keyKey(f),JSON.stringify(k));setDoc(doc(db,'users',user.uid,'keys',f),k).catch(()=>{})}

/* ================= state ================= */
const COLS=['members','items','phases','spend','logs','transfers','cook','stock','moves','requests','reviews'];
const GUARDED=['items','spend','logs','transfers','cook','stock','moves','requests','reviews'];
const D={chats:{}};COLS.forEach(c=>D[c]={});
let user=null,link=null,fam=null,fid=null,myMid=null,actId=null,ready=false,failMsg='',unsubs=[],authView='signin';
const VIEWS=['home','approvals','budget','giving','goals','meals','stock','achievements','reports','chat','family'];
let tab=VIEWS.includes(location.hash.slice(1))?location.hash.slice(1):'home';
let month=today().slice(0,7);
let ui={scope:'family',gf:'all',achPer:'month',achDate:today(),achWho:'me',mealWeek:null,stockCat:'food',repPart:'personal',repWho:'',room:'family'};
const cur=()=>fam?.currency||'TZS';
const money=n=>{const c=cur(),dd=['TZS','UGX','KES','RWF'].includes(c)?0:2;const v=Number(n||0);return(v<0?'−':'')+c+' '+Math.abs(v).toLocaleString('en-US',{minimumFractionDigits:dd,maximumFractionDigits:dd})};
const fref=(...p)=>doc(db,'families',fid,...p);

/* ================= identity & permissions ================= */
const members=()=>Object.values(D.members).sort((a,b)=>POS.indexOf(a.pos)-POS.indexOf(b.pos)||String(a.name).localeCompare(b.name));
const activeMembers=()=>members().filter(m=>!m.inactive);
const adminUser=()=>!!(user&&fam&&(fam.headUid===user.uid||(fam.deputyUid&&fam.deputyUid===user.uid)));
const headUser=()=>!!(user&&fam&&fam.headUid===user.uid);
const adminMids=()=>uniq([fam?.headMid,fam?.deputyMid]);
const isAdminMid=id=>adminMids().includes(id);
function resolveAct(){const ov=adminUser()?lsGet('uch-as'):null;actId=(ov&&D.members[ov])?ov:myMid}
const A=()=>D.members[actId];
const isAdmin=()=>adminUser()&&actId===myMid;
const acc=s=>isAdmin()||!!A()?.access?.[s];
const nm=id=>D.members[id]?.name||t('Someone');
const st=i=>i.status||'pending';
const audOf=i=>i.aud||'all';
const secOf=i=>i.kind==='budget'?(i.group==='giving'?'giving':'budget'):i.kind==='meal'?'meals':'goals';
function canSee(i){
  if(isAdmin())return true;const a=A();if(!a)return false;
  if(i.by===a.id||i.owner===a.id||(i.who||[]).includes(a.id)||(i.resp||[]).includes(a.id)||i.member===a.id)return true;
  if(i.scope==='personal'){const au=audOf(i);return Array.isArray(au)&&au.includes(a.id)}
  if(!acc(secOf(i))||st(i)==='rejected')return false;
  const au=audOf(i);return au==='all'||(Array.isArray(au)&&au.includes(a.id))}
const items=k=>Object.values(D.items).filter(i=>i.kind===k&&canSee(i));
const phase=m=>D.phases[m]?.state==='execution'?'execution':'planning';
const canEdit=i=>isAdmin()||(i.by===actId&&(st(i)!=='approved'||i.scope==='personal'));
const mine=i=>i.scope==='personal'&&i.owner===actId;

/* readers: who may read a record (enforced by the security rules) */
const secMembers=sec=>uniq([...adminMids(),...members().filter(m=>m.access?.[sec]).map(m=>m.id)]);
function readersFor(col,o){
  const R=new Set([...adminMids(),o.by,o.for,o.owner,o.member].filter(Boolean));const add=a=>(a||[]).forEach(x=>x&&R.add(x));
  if(col==='items'){
    add(o.who);add(o.resp);
    if(o.kind==='activity'){const g=D.items[o.goal];if(g&&g.id!==o.id)add(readersFor('items',g))}
    if(st(o)!=='rejected'){const au=audOf(o);
      if(o.scope==='personal'){if(Array.isArray(au))add(au)}
      else{const sm=secMembers(secOf(o));add(au==='all'?sm:sm.filter(x=>au.includes(x)))}}}
  else if(col==='spend'){const l=o.line&&D.items[o.line];add(l?readersFor('items',l):secMembers('budget'))}
  else if(col==='logs'){const a=D.items[o.act];if(a)add(readersFor('items',a))}
  else if(col==='transfers'){add([o.from,o.to])}
  else if(col==='cook')add(secMembers('meals'));
  else if(col==='stock'||col==='moves'||col==='requests'){add(secMembers('stock'));const it=D.stock[o.item];if(it){add([it.owner]);add(it.alertTo)}add(o.alertTo)}
  else if(col==='reviews')add(secMembers('reports'));
  return[...R].sort()}
const put=(col,id,o)=>{o=clean(o);if(GUARDED.includes(col))o.readers=readersFor(col,o);return setDoc(fref(col,id),o)};
const del=(col,id)=>deleteDoc(fref(col,id));
async function recomputeAll(){
  if(!adminUser())return;let b=writeBatch(db),n=0;
  for(const c of GUARDED)for(const o of Object.values(D[c])){const r=readersFor(c,o);if(JSON.stringify(r)!==JSON.stringify(o.readers||[])){b.update(fref(c,o.id),{readers:r});if(++n%450===0){await soft(b.commit());b=writeBatch(db)}}}
  if(n%450)await soft(b.commit())}

/* ================= goals & activities logic ================= */
function effResp(a,d){let r=[...(a.resp||[])];
  Object.values(D.transfers).filter(x=>x.act===a.id&&x.status==='accepted'&&x.start<=d&&d<=x.end).forEach(x=>{r=r.map(m=>m===x.from?x.to:m)});return uniq(r)}
function expected(a,d){if(d<a.start||d>a.end)return false;const day=+d.slice(8,10);
  switch(a.freq){case'daily':return true;case'weekly':return dowIdx(d)===+(a.days?.[0]??0);case'weekdays':return(a.days||[]).map(Number).includes(dowIdx(d));
    case'monthly':return day===+(a.dates?.[0]??1);case'monthdates':return(a.dates||[]).map(Number).includes(day);default:return false}}
const actLogs=a=>Object.values(D.logs).filter(l=>l.act===a.id);
const logDone=l=>l.type==='number'?Number(l.val)>0:l.type==='text'?!!String(l.text||'').trim():!!l.done;
function actUnits(a,R,who){ // expected occurrences of an activity in range R, optionally for one member
  const end=minS(minS(a.end,R[1]),today()),start=maxS(a.start,R[0]);const logs=actLogs(a);
  if(a.freq==='once'){if(!inter([a.start,a.end],R)||a.start>today())return{units:0,done:0};
    const ok=logs.some(l=>logDone(l)&&(!who||l.for===who));if(who&&!(a.resp||[]).includes(who)&&!logs.some(l=>l.for===who))return{units:0,done:0};return{units:1,done:ok?1:0}}
  let units=0,done=0;
  for(let d=start;d<=end;d=addDays(d,1)){if(!expected(a,d))continue;const rs=effResp(a,d);
    if(who){if(!rs.includes(who))continue;units++;if(logs.some(l=>l.date===d&&l.for===who&&logDone(l)))done++}
    else{units++;if(logs.some(l=>l.date===d&&logDone(l)))done++}}
  return{units,done}}
function goalProgress(g,depth=0){
  const ind=(g.indicators||[]).filter(x=>x.name);const acts=items('activity').filter(a=>a.goal===g.id&&st(a)==='approved');
  const parts=[];
  ind.forEach(x=>{const ls=acts.filter(a=>a.ind===x.id).flatMap(actLogs).filter(l=>l.date>=g.start&&l.date<=g.end);
    if(x.type==='number'&&Number(x.target)>0)parts.push(Math.min(1,sum(ls.filter(l=>l.type==='number'),l=>l.val)/Number(x.target)));
    else if(ls.length)parts.push(ls.some(logDone)?1:0);else parts.push(0)});
  if(!ind.length&&acts.length){const u=acts.map(a=>actUnits(a,[g.start,g.end]));const tu=sum(u,x=>x.units);if(tu)parts.push(sum(u,x=>x.done)/tu)}
  if(depth<5){const kids=items('goal').filter(k=>k.parent===g.id&&st(k)==='approved');kids.forEach(k=>parts.push(goalProgress(k,depth+1)))}
  return parts.length?sum(parts,x=>x)/parts.length:0}
const schedTxt=a=>{const f=t((FREQS.find(x=>x[0]===a.freq)||[])[1]||'');
  if(a.freq==='weekly')return f+' ('+t(DOWS[+(a.days?.[0]??0)])+')';if(a.freq==='weekdays')return f+': '+(a.days||[]).map(x=>t(DOWS[+x]).slice(0,3)).join(', ');
  if(a.freq==='monthly')return f+' ('+t('day')+' '+(a.dates?.[0]??1)+')';if(a.freq==='monthdates')return f+': '+(a.dates||[]).join(', ');return f};

/* ================= money logic ================= */
function lineSpent(l){return sum(Object.values(D.spend).filter(s=>s.line===l.id&&s.status!=='pending'&&s.status!=='rejected'),s=>s.amt)}
function spendVisible(){const a=A();return Object.values(D.spend).filter(s=>{if(isAdmin()||s.by===a?.id||s.for===a?.id)return true;if(s.line){const l=D.items[s.line];return l?canSee(l):false}return acc('budget')})}
const counted=s=>s.status!=='pending'&&s.status!=='rejected';

/* ================= stock logic ================= */
const stockCats=()=>[...STOCK_CATS.slice(0,-1),...(fam?.stockCats||[]).map(c=>['c_'+c.toLowerCase().replace(/[^a-z0-9]+/g,'-'),c]),STOCK_CATS.at(-1)];
const catName=k=>t((stockCats().find(c=>c[0]===k)||[,k])[1]);
const stockVisible=()=>Object.values(D.stock).filter(s=>isAdmin()||acc('stock')||s.owner===actId||(s.alertTo||[]).includes(actId));
const unitOf=s=>s.unit==='Other'?(s.unitOther||''):s.unit;
const low=s=>Number(s.threshold)>0&&Number(s.qty)<=Number(s.threshold);
const daysTo=d=>Math.round((pd(d)-pd(today()))/864e5);
const expiring=s=>s.expiry&&daysTo(s.expiry)<=30;
const fmtQ=(q,u)=>(Math.round(Number(q||0)*100)/100).toLocaleString('en-US')+' '+(u||'');

/* ================= alerts ================= */
function alerts(){
  if(!A())return[];const out=[],me=actId,adm=isAdmin();
  stockVisible().forEach(s=>{const mineAlert=adm||(s.alertTo||[]).includes(me);
    if(low(s)&&mineAlert)out.push({k:'low-'+s.id+'-'+s.qty,txt:t('Low stock')+': '+s.name+' — '+fmtQ(s.qty,unitOf(s)),go:'stock'});
    if(s.cat==='medicine'&&expiring(s)&&(adm||s.owner===me||mineAlert))out.push({k:'exp-'+s.id+'-'+s.expiry,txt:(daysTo(s.expiry)<0?t('Expired'):t('Expires soon'))+': '+s.name+' ('+fmtD(s.expiry)+')',go:'stock'})});
  if(adm){const n=pendingAll().length;if(n)out.push({k:'appr',txt:n+' '+t('items waiting for your approval'),go:'approvals'})}
  Object.values(D.transfers).filter(x=>x.to===me&&x.status==='pending').forEach(x=>out.push({k:'tr-'+x.id,txt:t('Task transfer request from')+' '+nm(x.from)+': '+(D.items[x.act]?.title||''),go:'home'}));
  const td=myTasks(today()).filter(x=>!x.logged);if(td.length)out.push({k:'tasks-'+today(),txt:td.length+' '+t('tasks to record today'),go:'home'});
  const nr=nextReviewDate();if(nr&&nr-new Date()<864e5&&nr>new Date())out.push({k:'rev',txt:t('Family review')+': '+fmtRev(nr),go:'reports'});
  const un=unreadCount();if(un)out.push({k:'chat',txt:un+' '+t('unread messages'),go:'chat'});
  return out}
function pendingAll(){if(!isAdmin())return[];return[...Object.values(D.items).filter(i=>st(i)==='pending'),...Object.values(D.spend).filter(s=>s.status==='pending'),...Object.values(D.requests).filter(r=>r.status==='open')]}
function myTasks(d){return items('activity').filter(a=>st(a)==='approved'&&(a.freq==='once'?d>=a.start&&d<=a.end&&!actLogs(a).some(logDone):expected(a,d))&&effResp(a,d).includes(actId)).map(a=>({a,logged:actLogs(a).some(l=>l.date===d&&l.for===actId)}))}

/* ================= notifications (phone) ================= */
const notifyOK=()=>lsGet('uch-notify')==='1';
async function enableNotifications(){try{const p=await LocalNotifications.requestPermissions();if(p.display==='granted'){lsSet('uch-notify','1');toast(t('Reminders are on'));scheduleReviews();checkNotify()}else toast(t('Notifications were not allowed on this device'))}catch(e){toast(t('Notifications are not available here'))}}
let notifyBusy=false;
async function checkNotify(){if(!notifyOK()||notifyBusy||!ready||!A())return;notifyBusy=true;
  try{const sent=JSON.parse(lsGet('uch-sent')||'{}');const now=Date.now();const list=alerts().filter(a=>/^(low|exp|tr)-/.test(a.k)&&!sent[a.k]);
    if(list.length){await LocalNotifications.schedule({notifications:list.slice(0,5).map((a,i)=>({id:(now%100000)*10+i,title:'Uchumika',body:a.txt}))});list.forEach(a=>sent[a.k]=now);lsSet('uch-sent',JSON.stringify(sent))}}catch(e){}finally{notifyBusy=false}}
async function scheduleReviews(){if(!notifyOK()||!fam?.review?.freq)return;const key=JSON.stringify(fam.review);if(lsGet('uch-revkey')===key)return;
  try{const pend=await LocalNotifications.getPending();const old=(pend.notifications||[]).filter(n=>n.id>=900000&&n.id<900020);if(old.length)await LocalNotifications.cancel({notifications:old.map(n=>({id:n.id}))});
    const ds=nextReviewDates(8);await LocalNotifications.schedule({notifications:ds.flatMap((d,i)=>[{id:900000+i*2,title:'Uchumika',body:t('Family review meeting now')+' — '+fmtRev(d),schedule:{at:d}},{id:900001+i*2,title:'Uchumika',body:t('Family review meeting in one hour'),schedule:{at:new Date(d-36e5)}}]).filter(n=>n.schedule.at>new Date())});lsSet('uch-revkey',key)}catch(e){}}

/* ================= review schedule ================= */
function nextReviewDates(n){const r=fam?.review;if(!r?.freq)return[];const out=[],now=new Date();const[hh,mm]=(r.time||'19:00').split(':').map(Number);
  let d=new Date(now.getFullYear(),now.getMonth(),now.getDate());
  for(let guard=0;out.length<n&&guard<800;guard++){
    const at=new Date(d);at.setHours(hh,mm,0,0);let ok=false;
    if(r.freq==='daily')ok=true;else if(r.freq==='weekly')ok=((d.getDay()+6)%7)===+r.dow;
    else if(r.freq==='monthly')ok=d.getDate()===Math.min(+r.dom||1,28);
    else if(r.freq==='quarterly')ok=d.getMonth()%3===((+r.qmonth||1)-1)&&d.getDate()===Math.min(+r.dom||1,28);
    if(ok&&at>now)out.push(at);d.setDate(d.getDate()+1)}
  return out}
const nextReviewDate=()=>nextReviewDates(1)[0];
const fmtRev=d=>d.toLocaleDateString(locale(),{weekday:'long',day:'numeric',month:'long'})+' '+t('at')+' '+pad(d.getHours())+':'+pad(d.getMinutes());
function reviewTxt(){const r=fam?.review||{};const tm=r.time||'19:00';
  if(r.freq==='daily')return t('Every day at')+' '+tm;if(r.freq==='weekly')return t('Every')+' '+t(DOWS[+r.dow])+' '+t('at')+' '+tm;
  if(r.freq==='monthly')return t('Every month on day')+' '+r.dom+' '+t('at')+' '+tm;
  if(r.freq==='quarterly'){const q=+r.qmonth||1;const ms=[0,1,2,3].map(i=>fmtD('2026-'+pad(q+i*3)+'-01',{month:'short'}));return t('Four times a year')+' ('+ms.join(', ')+'), '+t('day')+' '+r.dom+' '+t('at')+' '+tm}
  return t('Not set')}

/* ================= chat ================= */
const roomOf=(a,b)=>[a,b].sort().join('__');
const roomMsgs=r=>Object.values(D.chats).filter(m=>m.room===r).sort((a,b)=>(a.ts||0)-(b.ts||0));
function unreadCount(){if(!acc('chat')||actId!==myMid)return 0;let n=0;const rooms=new Set(Object.values(D.chats).map(m=>m.room));
  rooms.forEach(r=>{const seen=+(lsGet('uch-read-'+r)||0);n+=roomMsgs(r).filter(m=>m.by!==myMid&&(m.ts||0)>seen).length});return n}

/* ================= auth & loading ================= */
function stopSubs(){unsubs.forEach(u=>{try{u()}catch(e){}});unsubs=[];for(const k in pend)delete pend[k];COLS.forEach(c=>D[c]={});D.chats={};fam=null;fid=null;myMid=null;ready=false}
let gen=0;
async function onUser(u,opt={}){
  const my=++gen;stopSubs();user=u;link=null;lockFid=null;famPicker=false;
  const fresh=justSigned;justSigned=false;
  if(!u){fams=[];invs=[];keys={};render();return}render();
  let want=opt.fid||lsGet('uch-cur-'+u.uid)||'';
  try{
    const root=await gd(doc(db,'users',u.uid)).catch(()=>null);const rd=root?.exists()?root.data():{};
    const fs=(await gds(collection(db,'users',u.uid,'fams'))).docs.map(d=>({...d.data(),fid:d.id}));
    if(rd.fid&&!fs.some(x=>x.fid===rd.fid)){ // first-version link: move it to the new membership list
      try{const f=await gd(doc(db,'families',rd.fid));if(f.exists()){await hset(doc(db,'users',u.uid,'fams',rd.fid),{mid:rd.mid,name:f.data().name||'',ts:Date.now()});fs.push({fid:rd.fid,mid:rd.mid,name:f.data().name||''})}}catch(e){}}
    fams=fs.sort((x,y)=>String(x.name).localeCompare(String(y.name)));if(!want)want=rd.cur||'';
    keys={};for(const f of fams){try{const k=lsGet(keyKey(f.fid));if(k)keys[f.fid]=JSON.parse(k)}catch(e){}}
    try{(await gds(collection(db,'users',u.uid,'keys'))).docs.forEach(d=>{keys[d.id]=d.data();lsSet(keyKey(d.id),JSON.stringify(d.data()))})}catch(e){}
    invs=[];try{const q=await gds(query(collection(db,'invites'),where('email','==',String(u.email||'').toLowerCase())));invs=q.docs.map(d=>({...d.data(),id:d.id})).filter(i=>!fams.some(f=>f.fid===i.fid))}catch(e){}
  }catch(e){failMsg=t('Could not reach your family data')+': '+e.message}
  if(my!==gen)return;
  if(!fams.length){ready=true;render();return}
  const target=fams.find(f=>f.fid===want)||(fams.length===1?fams[0]:null);
  if(!target){famPicker=true;ready=true;render();return}
  if(fresh)markOpen(target.fid);
  const ls=lockState(target.fid);if(ls){lockFid=target.fid;lockMode=ls;ready=true;render();return}
  await openFamily(target,my);
}
async function openFamily(target,my){const u=user;
  link=target;fid=target.fid;myMid=target.mid;markOpen(fid);lsSet('uch-cur-'+u.uid,fid);
  setDoc(doc(db,'users',u.uid),{cur:fid,email:String(u.email||'').toLowerCase()}).catch(()=>{}); // also clears the first-version link
  const got=new Set(),need=COLS.length+1;
  const tm=setTimeout(()=>{if(!ready){failMsg=t('Still connecting… check your internet connection.');render()}},12000);
  const mark=k=>{got.add(k);if(!ready&&got.size>=need){ready=true;failMsg='';clearTimeout(tm)}if(ready)sched()};
  let famDone;const famFirst=new Promise(r=>famDone=r);
  unsubs.push(onSnapshot(doc(db,'families',fid),s=>{fam=s.exists()?{...s.data(),id:s.id}:null;if(fam&&fam.name!==target.name){target.name=fam.name;updateDoc(doc(db,'users',u.uid,'fams',fid),{name:fam.name}).catch(()=>{})}if(!fam){failMsg=t('Your family could not be found.');ready=true;render()}mark('fam');famDone();scheduleReviews()},e=>{failMsg=t('Access to this family was refused. Ask the household head to check your membership.');ready=true;render();famDone()}));
  await famFirst;if(my!==gen||!fam)return;
  const adm=fam.headUid===u.uid||fam.deputyUid===u.uid;
  for(const c of COLS){const base=collection(db,'families',fid,c);
    const q=(!adm&&GUARDED.includes(c))?query(base,where('readers','array-contains',myMid)):base;
    unsubs.push(onSnapshot(q,{includeMetadataChanges:true},s=>{const o={};let np=0;s.docs.forEach(d=>{o[d.id]=compat(c,{...d.data(),id:d.id});if(d.metadata.hasPendingWrites)np++});pend[c]=np;D[c]=o;netBar();mark(c)},e=>{console.warn(c,e.message);mark(c)}))}
  const chatBase=collection(db,'families',fid,'chats');const part={fam:{},priv:{}};const merge=()=>{D.chats={...part.fam,...part.priv};if(ready)sched()};
  unsubs.push(onSnapshot(query(chatBase,where('room','==','family')),s=>{part.fam={};s.docs.forEach(d=>part.fam[d.id]={...d.data(),id:d.id});merge()},()=>{}));
  unsubs.push(onSnapshot(query(chatBase,where('readers','array-contains',myMid)),s=>{part.priv={};s.docs.forEach(d=>part.priv[d.id]={...d.data(),id:d.id});merge()},()=>{}));
}
if(configured)onAuthStateChanged(auth,onUser);

// first-version records: give old goals a start/end date and level
function compat(c,o){if(c==='items'&&o.kind==='goal'&&!o.start&&o.key){const r=o.rep?range('month',o.key):range(o.per||'month',o.key);o.start=r[0];o.end=r[1];o.level=o.level||o.per||'month'}if(c==='members'&&o.access&&!o.head&&o.access.chat===undefined&&!o.inactive){o.access={...o.access,chat:true,stock:!!o.access.meals,giving:!!o.access.budget}}return o}
/* ================= render loop ================= */
let rq=false,held=false;
function sched(){if(rq)return;rq=true;requestAnimationFrame(()=>{rq=false;render()})}
function render(){
  const ae=document.activeElement;
  if(tab==='chat'&&ae?.id==='chatIn'&&ready&&A()){const box=$('#msgs');if(box){box.innerHTML=chatMsgsHtml();box.scrollTop=box.scrollHeight}return}
  if(ae&&ae.closest&&ae.closest('#view')&&/INPUT|SELECT|TEXTAREA/.test(ae.tagName)){held=true;return}
  held=false;const v=$('#view');applyLook();
  if(!configured){hdr(false);v.innerHTML=`<div class="card auth"><h2>${t('Almost ready')}</h2><p>${t('This copy of Uchumika is not connected to Firebase yet.')}</p></div>`;return}
  if(!user){hdr(false);v.innerHTML=vAuth();return}
  if(!ready){hdr(false);v.innerHTML='<p class="mut">'+esc(failMsg||t('Loading your family…'))+'</p>';return}
  netBar();
  if(lockFid){hdr(false);v.innerHTML=vLock();return}
  if(famPicker){hdr(false);v.innerHTML=vPick();return}
  if(!link){hdr(false);v.innerHTML=vNoFamily();return}
  if(!fam){hdr(false);v.innerHTML='<p class="mut">'+esc(failMsg||t('Loading…'))+'</p>';return}
  resolveAct();
  $('#famName').textContent=fam.name?(lang==='sw'?t('Familia ya')+' '+fam.name:fam.name+' '+t('family')):'Family App';
  if(!A()){hdr(false);v.innerHTML=`<div class="card auth"><h2>${t('Not linked')}</h2><p>${t('Your account is no longer on this family’s member list. Ask the household head.')}</p><button data-act="signout">${t('Sign out')}</button></div>`;return}
  const np=pendingAll().length;
  const tabs=[['home',t('Home'),1],['approvals',t('Approvals')+(np?' ('+np+')':''),isAdmin()],['budget',t('Budget'),acc('budget')],['giving',t('Giving'),acc('giving')],['goals',t('Goals'),1],['meals',t('Meals'),acc('meals')],['stock',t('Stock'),acc('stock')||stockVisible().length],['achievements',t('Achievements'),1],['reports',t('Reports'),1],['chat',t('Chat')+(unreadCount()?' ('+unreadCount()+')':''),acc('chat')],['family',t('Family'),isAdmin()]].filter(x=>x[2]);
  if(!tabs.some(x=>x[0]===tab))tab='home';
  hdr(true);
  $('#tabs').innerHTML=tabs.map(([k,l])=>`<a href="#${k}" ${k===tab?'aria-current="page"':''}>${l}</a>`).join('');
  v.innerHTML=({home:vHome,approvals:vApprovals,budget:vBudget,giving:vGiving,goals:vGoals,meals:vMeals,stock:vStock,achievements:vAch,reports:vReports,chat:vChat,family:vFamily})[tab]();
  if(tab==='chat'){const box=$('#msgs');if(box)box.scrollTop=box.scrollHeight;lsSet('uch-read-'+ui.room,String(Date.now()))}
  checkNotify();
}
document.addEventListener('focusout',()=>setTimeout(()=>{if(held)sched()},0));
function hdr(full){
  $('#monBox').hidden=!full;$('#monLbl').textContent=monLabel(month);if(!full)$('#tabs').innerHTML='';
  const a=full?A():null,n=full?alerts().length:0;
  $('#whoBox').innerHTML=(a?`<span class="me">${esc(a.name)} · <span style="opacity:.8">${esc(posTxt(a))}${a.id===fam.headMid?' · '+t('Head'):a.id===fam.deputyMid?' · '+t('Assistant head'):''}</span></span><button class="sm icon" data-act="alerts" aria-label="${t('Alerts')}">🔔${n?`<b class="badge">${n}</b>`:''}</button>`:'')+(user&&(fams.length>1||invs.length)?`<button class="sm icon" data-act="families" aria-label="${t('Switch family')}" title="${t('Switch family')}">⇄${invs.length?`<b class="badge">${invs.length}</b>`:''}</button>`:'')+(user?`<button class="sm icon" data-act="settings" aria-label="${t('Settings')}">⚙️</button>`:'');
  $('#asbar').innerHTML=(full&&adminUser()&&actId!==myMid)?`<div class="asbar">${t('You are acting as')} ${esc(A()?.name)}. ${t('Entries you add are recorded for them.')} <button data-act="unswitch">${t('Back to me')}</button></div>`:'';
}
addEventListener('hashchange',()=>{const h=location.hash.slice(1);if(VIEWS.includes(h)){tab=h;render();scrollTo(0,0)}});
$('#prevM').onclick=()=>{month=keyOf('month',shiftPeriod('month',month+'-01',-1));ui.mealWeek=null;render()};
$('#nextM').onclick=()=>{month=keyOf('month',shiftPeriod('month',month+'-01',1));ui.mealWeek=null;render()};

/* ================= html helpers ================= */
const chip=s=>`<span class="chip ${s}">${t(({pending:'Awaiting approval',approved:'Approved',rejected:'Not approved',ok:'Recorded',open:'Open',bought:'Bought',declined:'Declined',accepted:'Accepted'})[s]||s)}</span>`;
const yn=b=>b?`<span class="chip yes">${t('Followed plan')}</span>`:`<span class="chip no">${t('Deviated')}</span>`;
const empty=x=>`<div class="empty">${x}</div>`;
const opt=(v,l,sel)=>`<option value="${esc(v)}" ${sel?'selected':''}>${esc(l??v)}</option>`;
const sec=(title,body,extra='')=>`<div class="sec"><div class="row sp" style="margin-bottom:10px"><h3>${title}</h3>${extra}</div>${body}</div>`;
const bar=(p,over)=>`<div class="bar"><i class="${over?'over':''}" style="width:${Math.max(0,Math.min(100,p))}%"></i></div>`;
const seg=(act,cur,list)=>`<div class="seg">${list.map(([k,l])=>`<button data-act="${act}" data-k="${k}" aria-pressed="${cur===k}">${l}</button>`).join('')}</div>`;
const memberOpts=(sel,blank,list)=>(blank?opt('',blank):'')+(list||members()).map(m=>opt(m.id,m.name+' · '+posTxt(m)+(m.inactive?' · '+t('inactive'):''),m.id===sel)).join('');
const checks=(name,list,selected)=>`<div class="checks">${list.map(([v,l])=>`<label><input type="checkbox" name="${name}" value="${esc(v)}" ${selected.map(String).includes(String(v))?'checked':''}> ${esc(l)}</label>`).join('')}</div>`;
const otherSel=(label,name,list,val,otherVal,tr=true)=>`<label>${label}<select name="${name}" data-other="${name}_o">${list.map(x=>Array.isArray(x)?opt(x[0],tr?t(x[1]):x[1],x[0]===val):opt(x,tr?t(x):x,x===val)).join('')}</select></label><label class="otherbox" data-for="${name}" ${isOther(val)||(Array.isArray(list[0])&&String(val)==='other')?'':'hidden'}>${t('Please describe')}<input name="${name}_o" maxlength="80" value="${esc(otherVal)}"></label>`;
function audTxt(i){const a=audOf(i);if(a==='all')return i.scope==='personal'?t('Only the owner and the heads'):t('Everyone with access');return a.length?a.map(nm).map(esc).join(', '):t('Only the heads')}
function itemActs(i,extra=''){
  const b=[];const s=st(i);
  if(isAdmin()){if(s!=='approved')b.push(`<button class="sm pri" data-act="approve" data-id="${i.id}">${t('Approve')}</button>`);if(s!=='rejected')b.push(`<button class="sm" data-act="reject" data-id="${i.id}">${t('Reject')}</button>`);b.push(`<button class="sm" data-act="aud" data-id="${i.id}">${t('Who can see')}</button>`)}
  else if(i.scope==='personal'&&i.owner===actId)b.push(`<button class="sm" data-act="aud" data-id="${i.id}">${t('Share with')}</button>`);
  if(canEdit(i))b.push(`<button class="sm" data-act="edit" data-id="${i.id}">${t('Edit')}</button>`,`<button class="sm" data-act="delitem" data-id="${i.id}">${t('Delete')}</button>`);
  return(b.length||extra)?`<div class="acts">${extra}${b.join('')}</div>`:'';
}
function phaseBanner(){
  const p=phase(month),pend=Object.values(D.items).filter(i=>st(i)==='pending').length;
  if(p==='execution')return`<div class="banner exec"><div><b>${t('Execution phase')} · ${monLabel(month)}</b><div class="mut">${t('The plan is running. Record spending, activities and meals.')}${pend?' '+pend+' '+t('suggestions awaiting approval.'):''}</div></div>${isAdmin()?`<button class="sm" data-act="reopen">${t('Back to planning')}</button>`:''}</div>`;
  return`<div class="banner plan"><div><b>${t('Planning phase')} · ${monLabel(month)}</b><div class="mut">${t('Members suggest budget lines, goals, activities and meals. The heads approve each item.')} ${pend} ${t('awaiting approval.')}</div></div>${isAdmin()?`<button class="sm pri" data-act="execute">${t('Start execution')}</button>`:''}</div>`;
}
const scopeSeg=()=>seg('scope',ui.scope,[['family',t('Family')],['personal',isAdmin()?t('Personal (all members)'):t('My personal')]]);
const scopeMatch=i=>ui.scope==='family'?i.scope!=='personal':i.scope==='personal'&&(isAdmin()||i.owner===actId||canSee(i));

/* ================= sign-in screens ================= */
function vAuth(){
  if(authView==='create')return`<div class="card auth"><h2>${t('Create your family')}</h2><p class="mut">${t('For the household head only. Other members are invited by the head and receive an email to set their own password.')}</p>
  <form id="createF"><label>${t('Family name')}<input name="family" required></label><label>${t('Your name')}<input name="name" required></label>
  <label>${t('Your position')}<select name="pos">${POS.map(p=>opt(p,t(p),p==='Father')).join('')}</select></label>
  <label>${t('Currency')}<select name="currency">${CURS.map(c=>opt(c)).join('')}</select></label>
  <label>${t('Your email (this is your username)')}<input type="email" name="email" required autocomplete="username"></label>
  <label>${t('Choose a password (at least 8 characters)')}<input type="password" name="pw" required minlength="8" autocomplete="new-password"></label>
  <div class="err" id="authE"></div><button class="pri" type="submit">${t('Create family')}</button></form>
  <div class="alt"><button class="link" data-act="authview" data-v="signin">${t('I already have an account')}</button></div></div>`;
  if(authView==='reset')return`<div class="card auth"><h2>${t('Reset password')}</h2><p class="mut">${t('We will email you a link to choose a new password.')}</p>
  <form id="resetF"><label>${t('Email')}<input type="email" name="email" required autocomplete="username"></label><div class="err" id="authE"></div><button class="pri" type="submit">${t('Send reset link')}</button></form>
  <div class="alt"><button class="link" data-act="authview" data-v="signin">${t('Back to sign in')}</button></div></div>`;
  return`<div class="card auth"><h2>${t('Karibu Uchumika')}</h2><p class="mut">${t('Sign in with the email your household head invited and the password you set from the invitation email.')}</p>
  <form id="signinF"><label>${t('Email')}<input type="email" name="email" required autocomplete="username"></label>
  <label>${t('Password')}<input type="password" name="pw" required autocomplete="current-password"></label>
  <div class="err" id="authE"></div><button class="pri" type="submit">${t('Sign in')}</button></form>
  <div class="alt"><button class="link" data-act="authview" data-v="reset">${t('Forgot password?')}</button><button class="link" data-act="authview" data-v="create">${t('New household head? Create a family')}</button></div>
  <div class="alt"><button class="link" data-act="lang" data-v="${lang==='sw'?'en':'sw'}">${lang==='sw'?'English':'Kiswahili'}</button></div></div>`;
}
function famListHtml(){return`<div class="list">${fams.map(f=>`<div class="item"><div class="row sp"><b>${esc(f.name||t('Family'))}</b>${f.fid===fid&&fam?`<span class="chip yes">${t('Open now')}</span>`:`<button type="button" class="sm pri" data-act="pickfam" data-id="${f.fid}">${t('Open')}</button>`}</div></div>`).join('')}${invs.map(i=>`<div class="item"><div class="row sp"><span>${t('Invitation to join the family')} <b>${esc(i.family||'')}</b></span><button type="button" class="sm pri" data-act="joinfam" data-id="${i.id}">${t('Join this family')}</button></div></div>`).join('')}</div>
  <div class="row" style="margin-top:12px"><button type="button" class="sm" data-act="newfam">${t('Create another family')}</button></div>`}
function vNoFamily(){
  return`<div class="card auth"><h2>${invs.length?t('You are invited'):t('No family linked')}</h2><p>${t('You are signed in as')} <b>${esc(user.email)}</b>.${invs.length?'':' '+t('This account is not part of a family. If you were invited, sign in with the same email the head used.')}</p>${famListHtml()}<div class="alt"><button class="link" data-act="signout">${t('Sign out')}</button></div></div>`}
function vPick(){return`<div class="card auth"><h2>${t('Choose a family')}</h2><p class="mut">${esc(user.email)} ${t('belongs to more than one family.')}</p>${famListHtml()}<div class="alt"><button class="link" data-act="signout">${t('Sign out')}</button></div></div>`}
function vLock(){const f=fams.find(x=>x.fid===lockFid)||{};const nmF=esc(f.name||'');
  const tail=`<div class="err" id="lockE"></div><button class="pri" type="submit">${t('Continue')}</button></form><div class="alt">${lockMode==='enter'?`<button class="link" data-act="lockforgot">${t('Forgot this family’s password?')}</button>`:''}${lockMode==='forgot'?`<button class="link" data-act="lockback">${t('Back')}</button>`:''}<button class="link" data-act="families2">${t('Open another family')}</button><button class="link" data-act="signout">${t('Sign out')}</button></div></div>`;
  if(lockMode==='forgot')return`<div class="card auth"><h2>${t('Confirm it is you')}</h2><p class="mut">${t('Enter your Uchumika sign-in password. You can then choose a new password for the family')} <b>${nmF}</b>.</p><form id="lockF"><label>${t('Sign-in password')}<input type="password" name="pw" required autocomplete="current-password"></label>`+tail;
  if(lockMode==='set')return`<div class="card auth"><h2>${t('Set a family password')}</h2><p class="mut">${t('You belong to more than one family, so each family has its own password. Choose a password for the family')} <b>${nmF}</b>. ${t('Use a different one for each family. You will be asked for it when you open this family after more than 24 hours.')}</p><form id="lockF"><label>${t('Family password (at least 6 characters)')}<input type="password" name="pw" required minlength="6" autocomplete="new-password"></label><label>${t('Repeat it')}<input type="password" name="pw2" required minlength="6" autocomplete="new-password"></label>`+tail;
  return`<div class="card auth"><h2>${nmF}</h2><p class="mut">${t('Enter this family’s password. It is needed because this family has not been opened on this device in the last 24 hours.')}</p><form id="lockF"><label>${t('Family password')}<input type="password" name="pw" required autocomplete="current-password"></label>`+tail}
async function lockSubmit(f){const pw=f.get('pw');const target=fams.find(x=>x.fid===lockFid);if(!target)return;
  if(lockMode==='forgot'){needNet();await reauthenticateWithCredential(user,EmailAuthProvider.credential(user.email,pw));lockMode='set';render();return}
  if(lockMode==='set'){if(pw!==f.get('pw2'))throw new Error(t('The two passwords do not match.'));await saveKey(target.fid,pw)}
  else if(!await checkKey(keys[target.fid],pw))throw new Error(t('Wrong family password.'));
  lockFid=null;ready=false;render();stopSubs();await openFamily(target,++gen)}
async function switchFamily(id){closeForm();lsSet('uch-as',null);ui.room='family';await onUser(user,{fid:id})}
const authErr=e=>({'auth/invalid-credential':t('Wrong email or password.'),'auth/wrong-password':t('Wrong email or password.'),'auth/user-not-found':t('No account with that email.'),'auth/email-already-in-use':t('An account with this email already exists. Sign in instead.'),'auth/weak-password':t('Choose a stronger password (at least 8 characters).'),'auth/too-many-requests':t('Too many attempts. Wait a few minutes and try again.'),'auth/network-request-failed':t('No internet connection.'),'auth/requires-recent-login':t('Sign out and sign in again, then try once more.'),'permission-denied':t('You do not have permission to do this.')})[e?.code]||e?.message||String(e);
async function createFamily(f){
  needNet();let u=auth.currentUser;
  if(!u){const email=f.get('email').trim().toLowerCase();justSigned=true;u=(await createUserWithEmailAndPassword(auth,email,f.get('pw'))).user}
  const email=String(u.email||'').toLowerCase();
  const id=doc(collection(db,'families')).id,mid=uid(),name=f.get('family').trim();
  await hset(doc(db,'families',id),{name,currency:f.get('currency'),headUid:u.uid,headMid:mid,deputyUid:'',deputyMid:'',review:{freq:'weekly',dow:'6',dom:28,qmonth:1,time:'19:00'},stockCats:[],createdAt:Date.now()});
  await hset(doc(db,'users',u.uid,'fams',id),{mid,name,ts:Date.now()});
  await hset(doc(db,'families',id,'members',mid),{id:mid,name:f.get('name').trim(),pos:f.get('pos'),email,uid:u.uid,head:true,access:defAccess('Father'),ts:Date.now()});
  authView='signin';closeForm();lsSet('uch-cur-'+u.uid,id);markOpen(id);location.hash='family';await onUser(u,{fid:id});
}
const invId=(f,e)=>f+'_'+String(e).toLowerCase();
async function invite(m){
  needNet();if(!m.email)throw new Error(t('Add an email address first.'));let newUid=m.uid;
  if(!newUid){const tmp=initializeApp(firebaseConfig,'invite-'+uid());
    try{const a2=getAuth(tmp);const rnd=crypto.getRandomValues(new Uint32Array(4)).join('-')+'Aa1!';const cred=await createUserWithEmailAndPassword(a2,m.email,rnd);newUid=cred.user.uid;await signOut(a2)}
    catch(e){if(e.code!=='auth/email-already-in-use')throw e}
    finally{deleteApp(tmp).catch(()=>{})}
    if(newUid)await hset(doc(db,'users',newUid,'fams',fid),{mid:m.id,name:fam.name||'',ts:Date.now()})}
  if(!newUid){ // the email already has an Uchumika sign-in (it may belong to other families): leave an invitation they accept after signing in
    await hset(doc(db,'invites',invId(fid,m.email)),{email:m.email.toLowerCase(),fid,mid:m.id,family:fam.name||'',by:actId,ts:Date.now()});
    await hupd(fref('members',m.id),{invitedAt:Date.now(),pendingJoin:true});
    toast(t('This person already has an Uchumika sign-in. They will see your invitation in the app and can join this family with the same email.'));return 'existing'}
  await hupd(fref('members',m.id),{uid:newUid,invitedAt:Date.now()});await sendPasswordResetEmail(auth,m.email);
}
async function joinFamily(iv){if(!iv)return;needNet();
  await hset(doc(db,'users',user.uid,'fams',iv.fid),{mid:iv.mid,name:iv.family||'',ts:Date.now()});
  await hupd(doc(db,'families',iv.fid,'members',iv.mid),{uid:user.uid,joinedAt:Date.now(),pendingJoin:false});
  await hdel(doc(db,'invites',iv.id)).catch(()=>{});closeForm();toast(t('You have joined the family')+' '+(iv.family||''));await onUser(user,{fid:iv.fid})}
async function deleteFamily(){
  needNet();if(!headUser())throw new Error(t('Only the household head can delete the family.'));
  const ms=Object.values(D.members);let b=writeBatch(db),n=0;const flush=async()=>{if(n){await b.commit();b=writeBatch(db);n=0}};
  const add=async r=>{b.delete(r);if(++n>=400)await flush()};
  for(const c of COLS.filter(c=>c!=='members'))for(const id of Object.keys(D[c]))await add(fref(c,id));
  for(const id of Object.keys(D.chats))if(D.chats[id].by===myMid||D.chats[id].room==='family')await add(fref('chats',id));
  for(const m of ms){if(m.email)await add(doc(db,'invites',invId(fid,m.email)));if(m.uid)await add(doc(db,'users',m.uid,'fams',fid))}
  await flush();
  for(const m of ms)if(m.uid&&m.uid!==user.uid)await hdel(doc(db,'users',m.uid)).catch(()=>{}); // first-version links that point here
  for(const m of ms)await add(fref('members',m.id));await flush();
  await hdel(doc(db,'families',fid));await hdel(doc(db,'users',user.uid,'keys',fid)).catch(()=>{});
  lsSet(keyKey(fid),null);lsSet('uch-cur-'+user.uid,null);lsSet('uch-as',null);closeForm();toast(t('The family has been deleted.'));await onUser(user)}

async function deleteAccount(pw){
  needNet();const u=auth.currentUser;if(!u)return;
  await reauthenticateWithCredential(u,EmailAuthProvider.credential(u.email,pw));
  const heads=[];
  for(const f of fams){try{const d=await getDoc(doc(db,'families',f.fid));if(d.exists()&&d.data().headUid===u.uid)heads.push(d.data().name||f.name)}catch(e){}}
  if(heads.length)throw new Error(t('You are the household head of')+' '+heads.join(', ')+'. '+t('Delete that family first (Settings › Delete family), then delete your account.'));
  for(const f of fams){
    await hupd(doc(db,'families',f.fid,'members',f.mid),{uid:'',pendingJoin:false}).catch(()=>{});
    await hdel(doc(db,'users',u.uid,'keys',f.fid)).catch(()=>{});
    await hdel(doc(db,'users',u.uid,'fams',f.fid)).catch(()=>{});
    lsSet(keyKey(f.fid),null);lsSet(openKey(f.fid),null)}
  for(const i of invs)await hdel(doc(db,'invites',i.id)).catch(()=>{});
  await hdel(doc(db,'users',u.uid)).catch(()=>{});
  lsSet('uch-cur-'+u.uid,null);lsSet('uch-as',null);stopSubs();closeForm();
  await deleteUser(u);authView='signin';toast(t('Your account has been deleted.'))}

/* ================= HOME ================= */
function vHome(){
  const a=A(),d=today(),out=[];
  out.push(`<div class="sec"><h2>${t('Habari')}, ${esc(a.name)}</h2><p class="mut" style="margin:4px 0 14px">${esc(posTxt(a))}${a.id===fam.headMid?' · '+t('Household head'):a.id===fam.deputyMid?' · '+t('Assistant head'):''} · ${fmtD(d,{weekday:'long',day:'numeric',month:'long',year:'numeric'})}</p>${phaseBanner()}</div>`);
  const al=alerts();if(al.length)out.push(sec(t('Needs attention'),`<div class="list">${al.map(x=>`<a class="alert" href="#${x.go}">${esc(x.txt)}</a>`).join('')}</div>`));
  if(!notifyOK())out.push(`<div class="sec note row sp"><span>${t('Turn on reminders to get stock alerts and review meeting reminders on this device.')}</span><button class="sm pri" data-act="notify">${t('Turn on reminders')}</button></div>`);
  const tr=Object.values(D.transfers).filter(x=>x.to===actId&&x.status==='pending');
  if(tr.length)out.push(sec(t('Requests for you'),`<div class="list">${tr.map(x=>`<div class="item"><div><b>${esc(nm(x.from))}</b> ${t('asks you to take over')} <b>${esc(D.items[x.act]?.title)}</b> ${t('from')} ${fmtD(x.start)} ${t('to')} ${fmtD(x.end)}.${x.note?' '+esc(x.note):''}</div><div class="acts"><button class="sm pri" data-act="traccept" data-id="${x.id}">${t('Accept')}</button><button class="sm" data-act="trdecline" data-id="${x.id}">${t('Decline')}</button></div></div>`).join('')}</div>`));
  const tasks=myTasks(d);
  out.push(sec(t('My tasks today'),tasks.length?`<div class="list">${tasks.map(({a:x,logged})=>`<div class="item"><div class="t"><div><b>${esc(x.title)}</b><div class="mut">${esc(D.items[x.goal]?.title||'')} · ${esc(schedTxt(x))}</div></div>${logged?`<span class="chip yes">${t('Recorded')}</span>`:''}</div><div class="acts"><button class="sm pri" data-act="form" data-f="log" data-id="${x.id}">${t('Record')}</button><button class="sm" data-act="form" data-f="transfer" data-id="${x.id}">${t('Ask someone to cover')}</button></div></div>`).join('')}</div>`:empty(t('No tasks scheduled for you today.'))));
  const nr=nextReviewDate();
  out.push(`<div class="sec grid"><div class="card"><h3>${t('Next family review')}</h3><p style="margin:8px 0 0;font:600 18px 'Inter Tight'">${nr?esc(fmtRev(nr)):t('Not scheduled yet')}</p><p class="mut">${esc(reviewTxt())}</p></div>
  <div class="card"><h3>${t('Quick actions')}</h3><div class="row" style="margin-top:10px">${[
    acc('budget')&&`<button class="pri" data-act="form" data-f="spend">${t('Record spending')}</button>`,
    acc('stock')&&`<button data-act="form" data-f="request">${t('Ask for something')}</button>`,
    acc('meals')&&`<button data-act="form" data-f="cook">${t('Record cooking')}</button>`,
    `<button data-act="form" data-f="goal">${t('Suggest a goal')}</button>`,
    acc('budget')&&`<button data-act="form" data-f="budget">${t('Suggest budget line')}</button>`].filter(Boolean).join('')}</div></div></div>`);
  if(acc('budget')){const s=budgetStats(month,'family');out.push(sec(t('This month’s family money'),`<div class="figs">
    <div class="fig"><span class="mut">${t('Planned income')}</span><b>${money(s.pin)}</b></div><div class="fig"><span class="mut">${t('Planned spending')}</span><b>${money(s.pout)}</b></div>
    <div class="fig"><span class="mut">${t('Spent so far')}</span><b>${money(s.aout)}</b></div><div class="fig"><span class="mut">${t('Left in budget')}</span><b class="${s.pout-s.aout<0?'neg':''}">${money(s.pout-s.aout)}</b></div></div>`))}
  if(acc('meals'))out.push(sec(t('Today’s menu'),menuCard(d)));
  return out.join('');
}

/* ================= APPROVALS ================= */
function vApprovals(){
  const p=Object.values(D.items).filter(i=>st(i)==='pending');const by=k=>p.filter(i=>i.kind===k);
  const card=i=>`<div class="item"><div class="t"><div><b>${esc(itemTitle(i))}</b><div class="mut">${esc(itemSub(i))} · ${t('suggested by')} ${esc(nm(i.by))}</div>${i.note?`<div class="mut">${esc(i.note)}</div>`:''}</div>${i.amt!=null?`<div class="amt">${money(i.amt)}</div>`:''}</div>${itemActs(i)}</div>`;
  const sp=Object.values(D.spend).filter(s=>s.status==='pending');const rq=Object.values(D.requests).filter(r=>r.status==='open');
  return`<div class="sec"><h2>${t('Approvals')}</h2><p class="mut">${t('Approve or reject each item on its own. Approved items take effect immediately.')}</p></div>
  ${sec(t('Purchases above budget or outside the plan'),sp.length?`<div class="list">${sp.map(s=>{const l=D.items[s.line];return`<div class="item"><div class="t"><div><b>${esc(spendName(s))}</b><div class="mut">${fmtD(s.date)} · ${esc(nm(s.by))}${s.for&&s.for!==s.by?' '+t('for')+' '+esc(nm(s.for)):''} · ${l?t('Budget left')+': '+money(l.amt-lineSpent(l)):t('Not in the plan')}</div>${s.reason?`<div class="mut">${t('Reason')}: ${esc(s.reason)}</div>`:''}</div><div class="amt">${money(s.amt)}</div></div><div class="acts"><button class="sm pri" data-act="spendok" data-id="${s.id}">${t('Approve purchase')}</button><button class="sm" data-act="spendno" data-id="${s.id}">${t('Reject')}</button></div></div>`}).join('')}</div>`:empty(t('Nothing waiting.')))}
  ${[['budget',t('Budget lines')],['goal',t('Goals')],['activity',t('Activities')],['meal',t('Meals')]].map(([k,l])=>sec(l,by(k).length?`<div class="list">${by(k).map(card).join('')}</div>`:empty(t('Nothing waiting.')))).join('')}
  ${sec(t('Requests for missing items'),rq.length?`<div class="list">${rq.map(r=>`<div class="item"><div><b>${esc(r.name)}</b> · ${esc(fmtQ(r.qty,r.unit))} · ${esc(catName(r.cat))}<div class="mut">${t('asked by')} ${esc(nm(r.by))}${r.reason?' · '+esc(r.reason):''}</div></div><div class="acts"><button class="sm pri" data-act="reqbought" data-id="${r.id}">${t('Mark as bought')}</button><button class="sm" data-act="reqdecline" data-id="${r.id}">${t('Decline')}</button></div></div>`).join('')}</div>`:empty(t('Nothing waiting.')))}`;
}
const itemTitle=i=>i.kind==='budget'?(i.desc||catLabel(i)):i.kind==='meal'?(t(i.slot==='Other'?i.slotOther||'Other':i.slot)+': '+i.dish):i.title;
const catLabel=i=>isOther(i.cat)&&i.catOther?i.catOther:t(i.cat);
function itemSub(i){if(i.kind==='budget')return(i.group==='giving'?t('Giving'):t('Budget'))+' · '+catLabel(i)+' · '+monLabel(i.month)+(i.scope==='personal'?' · '+t('personal')+' ('+nm(i.owner)+')':'')+(i.member?' · '+nm(i.member):'');
  if(i.kind==='goal')return t((LEVELS.find(x=>x[0]===i.level)||[])[1]||'')+' · '+fmtD(i.start)+' – '+fmtD(i.end)+(i.scope==='personal'?' · '+t('personal'):'');
  if(i.kind==='activity')return(D.items[i.goal]?.title||'')+' · '+schedTxt(i);if(i.kind==='meal')return t(({day:'One day',week:'A week',month:'The whole month'})[i.per])+' · '+perLabel(i.per,i.key);return''}
const spendName=s=>s.line?(D.items[s.line]?itemTitle(D.items[s.line]):t('Budget line')):(isOther(s.cat)&&s.catOther?s.catOther:t(s.cat||'Not in the plan'));

/* ================= BUDGET ================= */
function budgetStats(m,scope,group='general'){
  const lines=items('budget').filter(i=>i.month===m&&st(i)==='approved'&&(group==='all'||(i.group||'general')===group)&&(scope==='all'||(scope==='family'?i.scope!=='personal':i.scope==='personal'&&(i.owner===actId||isAdmin()))));
  const ids=new Set(lines.map(l=>l.id));const sp=spendVisible().filter(s=>s.date.slice(0,7)===m&&counted(s)&&(s.line?ids.has(s.line):(scope==='family'&&group==='general'?!s.personal:scope==='personal'?s.personal&&(s.for===actId||s.by===actId||isAdmin()):false)));
  const pin=sum(lines.filter(l=>l.dir==='in'),l=>l.amt),pout=sum(lines.filter(l=>l.dir!=='in'),l=>l.amt);
  const aout=sum(sp.filter(s=>s.dir!=='in'),s=>s.amt),ain=sum(sp.filter(s=>s.dir==='in'),s=>s.amt);
  const pri={Need:0,Want:0,Saving:0};lines.filter(l=>l.dir!=='in').forEach(l=>{const p=l.pri||PRI[l.cat]||'Want';pri[p]=(pri[p]||0)+(Number(l.amt)||0)});
  return{lines,sp,pin,pout,aout,ain,pri}}
function lineCard(l,ph){const a=lineSpent(l),over=l.dir!=='in'&&a>l.amt,p=l.amt?a/l.amt*100:0;
  return`<div class="item ${st(l)==='rejected'?'dim':''}"><div class="t"><div><b>${esc(itemTitle(l))}</b><div class="mut">${esc(catLabel(l))}${l.dir!=='in'&&l.group!=='giving'?' · '+t(l.pri||PRI[l.cat]||'Want'):''}${l.member?' · '+esc(nm(l.member)):''}${l.scope==='personal'?' · '+t('personal')+' ('+esc(nm(l.owner))+')':''} · ${t('suggested by')} ${esc(nm(l.by))}${l.resp?' · '+t('buyer')+': '+esc(nm(l.resp)):''}</div></div><div style="text-align:right"><div class="amt">${money(l.amt)}</div>${chip(st(l))}</div></div>
  ${st(l)==='approved'?`${bar(p,over)}<div class="mut">${l.dir==='in'?t('Received'):t('Spent')} ${money(a)}${l.dir!=='in'?' · '+(over?money(a-l.amt)+' '+t('over budget'):money(l.amt-a)+' '+t('left')):''}</div>`:''}
  ${l.hnote?`<div class="mut">${t('Head’s note')}: ${esc(l.hnote)}</div>`:''}${isAdmin()?`<div class="mut">${t('Visible to')}: ${audTxt(l)}</div>`:''}${itemActs(l)}</div>`}
function vBudget(){
  const m=month,ph=phase(m),sc=ui.scope,s=budgetStats(m,sc);
  const all=items('budget').filter(i=>i.month===m&&(i.group||'general')==='general'&&scopeMatch(i));
  const bal=s.pin-s.pout,sr=s.pin?(s.pri.Saving+Math.max(0,bal))/s.pin:0,tot=s.pri.Need+s.pri.Want+s.pri.Saving||1;
  const checks=[];
  if(s.pin&&bal<0)checks.push(t('Planned spending is more than planned income. A deficit must be covered by savings or debt — trim wants first.'));
  if(s.pin&&bal>0)checks.push(t('Some income is not yet allocated. Consider moving it to savings or the emergency fund.'));
  if(s.pin&&sr<.1)checks.push(t('Savings are below 10% of income. Pay yourself first: set the savings line before the wants.'));
  if(sc==='family'&&s.pout&&!s.lines.some(l=>l.cat==='Emergency fund'))checks.push(t('No emergency fund line yet. Families usually aim for 3–6 months of essential spending.'));
  if(s.pout&&s.pri.Want/tot>.3)checks.push(t('Wants take more than 30% of planned spending. Weigh each against its opportunity cost.'));
  const inc=all.filter(l=>l.dir==='in'),exp=all.filter(l=>l.dir!=='in');
  const log=s.sp.slice().concat(spendVisible().filter(x=>x.date.slice(0,7)===m&&x.status==='pending'&&(sc==='family'?!x.personal:x.personal))).sort((a,b)=>b.date.localeCompare(a.date)||(b.ts||0)-(a.ts||0));
  return`<div class="sec">${phaseBanner()}</div>
  <div class="sec row sp"><h2>${t('Budget')} · ${monLabel(m)}</h2><div class="row">${scopeSeg()}</div></div>
  <div class="sec row"><button data-act="form" data-f="budget">${t('Suggest budget line')}</button><button class="pri" data-act="form" data-f="spend">${t('Record spending')}</button></div>
  <div class="sec figs">
    <div class="fig"><span class="mut">${t('Planned income')}</span><b>${money(s.pin)}</b></div><div class="fig"><span class="mut">${t('Planned spending')}</span><b>${money(s.pout)}</b></div>
    <div class="fig"><span class="mut">${t('Planned balance')}</span><b class="${bal<0?'neg':'pos'}">${money(bal)}</b></div><div class="fig"><span class="mut">${t('Savings rate')}</span><b>${Math.round(sr*100)}%</b></div>
    <div class="fig"><span class="mut">${t('Spent so far')}</span><b>${money(s.aout)}</b></div><div class="fig"><span class="mut">${t('Left to spend')}</span><b class="${s.pout-s.aout<0?'neg':''}">${money(s.pout-s.aout)}</b></div></div>
  ${s.pout?`<div class="sec card"><h3>${t('Needs, wants and savings')}</h3><div class="split"><i style="width:${s.pri.Need/tot*100}%;background:var(--teal)"></i><i style="width:${s.pri.Want/tot*100}%;background:var(--amb)"></i><i style="width:${s.pri.Saving/tot*100}%;background:var(--ok)"></i></div>
   <div class="mut">${t('Needs')} ${pct(s.pri.Need,tot)}% · ${t('Wants')} ${pct(s.pri.Want,tot)}% · ${t('Savings')} ${pct(s.pri.Saving,tot)}% — ${t('a common guide is 50 / 30 / 20.')}</div>${checks.length?`<ul class="steps">${checks.map(c=>`<li>${esc(c)}</li>`).join('')}</ul>`:''}</div>`:''}
  ${sec(t('Income'),`<div class="list">${inc.length?inc.map(l=>lineCard(l,ph)).join(''):empty(t('No income lines for this month.'))}</div>`)}
  ${sec(t('Spending plan'),`<div class="list">${exp.length?exp.map(l=>lineCard(l,ph)).join(''):empty(t('No spending lines yet. Suggest the first one.'))}</div>`)}
  ${sec(t('Spending log'),log.length?spendTable(log):empty(t('Nothing recorded this month.')))}`;
}
function spendTable(rows){
  return`<table class="stack"><thead><tr><th>${t('Date')}</th><th>${t('Member')}</th><th>${t('Item')}</th><th class="n">${t('Amount')}</th><th>${t('Status')}</th><th>${t('Reason / note')}</th><th></th></tr></thead><tbody>${rows.map(s=>`<tr><td>${fmtD(s.date)}</td><td>${esc(nm(s.for||s.by))}</td><td>${esc(spendName(s))}</td><td class="n">${s.dir==='in'?'+':''}${money(s.amt)}</td><td>${s.status==='pending'?chip('pending'):s.status==='rejected'?chip('rejected'):yn(s.followed)}</td><td>${esc([s.reason,s.note].filter(Boolean).join(' · '))}</td><td>${(isAdmin()||(s.by===actId&&s.status!=='ok'))?`<button class="sm link" data-act="delrec" data-c="spend" data-id="${s.id}">${t('Delete')}</button>`:''}</td></tr>`).join('')}</tbody></table>`}

/* ================= GIVING ================= */
function vGiving(){
  const m=month,lines=items('budget').filter(i=>i.month===m&&i.group==='giving');
  const byCat={};lines.filter(l=>st(l)==='approved').forEach(l=>{const k=catLabel(l);byCat[k]=byCat[k]||{b:0,g:0};byCat[k].b+=Number(l.amt)||0;byCat[k].g+=lineSpent(l)});
  const tb=sum(Object.values(byCat),x=>x.b),tg=sum(Object.values(byCat),x=>x.g);
  const ms=uniq(lines.map(l=>l.member||''));
  return`<div class="sec row sp"><h2>${t('Giving & contributions')} · ${monLabel(m)}</h2><div class="row"><button data-act="form" data-f="budget" data-g="giving">${t('Plan a contribution')}</button><button class="pri" data-act="form" data-f="spend" data-g="giving">${t('Record a contribution')}</button></div></div>
  <p class="mut">${t('Tithe, offerings, church contributions, weddings, send-offs, funerals, other social contributions and contingencies — budgeted for each member.')}</p>
  <div class="sec figs"><div class="fig"><span class="mut">${t('Budgeted')}</span><b>${money(tb)}</b></div><div class="fig"><span class="mut">${t('Given so far')}</span><b>${money(tg)}</b></div><div class="fig"><span class="mut">${t('Left')}</span><b class="${tb-tg<0?'neg':''}">${money(tb-tg)}</b></div></div>
  ${Object.keys(byCat).length?sec(t('By type'),`<div class="card">${Object.entries(byCat).map(([k,v])=>`<div class="hbar"><span>${esc(k)}</span><div class="tr"><i style="width:${pct(v.g,Math.max(v.b,v.g))}%;background:var(--teal)"></i></div><span>${money(v.g)} / ${money(v.b)}</span></div>`).join('')}</div>`):''}
  ${ms.length?ms.map(mm=>sec(mm?esc(nm(mm)):t('Whole family'),`<div class="list">${lines.filter(l=>(l.member||'')===mm).map(l=>lineCard(l)).join('')}</div>`)).join(''):sec(t('Contributions'),empty(t('No contributions planned for this month yet.')))}`;
}

/* ================= GOALS ================= */
function actRow(a){
  const d=today(),rs=effResp(a,d),base=a.resp||[];const u=actUnits(a,[maxS(a.start,month+'-01'),range('month',month)[1]]);
  const tr=Object.values(D.transfers).filter(x=>x.act===a.id&&x.status==='accepted'&&x.end>=d);
  const canLog=st(a)==='approved'&&(isAdmin()||rs.includes(actId)||base.includes(actId));
  return`<div class="act ${st(a)==='rejected'?'dim':''}"><div class="t"><div><b>${esc(a.title)}</b> ${st(a)!=='approved'?chip(st(a)):''}<div class="mut">${esc(schedTxt(a))} · ${t(({tick:'Tick',number:'Number',text:'Statement'})[a.type]||'Tick')}${a.unit?' ('+esc(a.unit)+')':''} · ${fmtD(a.start)} – ${fmtD(a.end)}</div>
  <div class="mut">${t('Responsible')}: ${rs.map(nm).map(esc).join(', ')||'—'}${tr.length?' · '+tr.map(x=>esc(nm(x.to))+' '+t('covering for')+' '+esc(nm(x.from))+' '+t('until')+' '+fmtD(x.end)).join('; '):''}</div></div>${u.units?`<span class="chip">${pct(u.done,u.units)}%</span>`:''}</div>
  ${itemActs(a,(canLog?`<button class="sm pri" data-act="form" data-f="log" data-id="${a.id}">${t('Record')}</button>`:'')+(isAdmin()?`<button class="sm" data-act="form" data-f="assign" data-id="${a.id}">${t('Change responsible')}</button>`:'')+(base.includes(actId)&&st(a)==='approved'?`<button class="sm" data-act="form" data-f="transfer" data-id="${a.id}">${t('Transfer for a while')}</button>`:''))}</div>`}
function goalCard(g,depth=0){
  const p=Math.round(goalProgress(g)*100),kids=items('goal').filter(k=>k.parent===g.id&&scopeMatch(k)).sort((a,b)=>LVI[a.level]-LVI[b.level]||a.start.localeCompare(b.start));
  const acts=items('activity').filter(a=>a.goal===g.id);const sc=g.score;
  return`<div class="item goal lvl${depth} ${st(g)==='rejected'?'dim':''}"><div class="t"><div><b>${esc(g.title)}</b><div class="mut">${t((LEVELS.find(x=>x[0]===g.level)||[])[1]||'')} · ${fmtD(g.start)} – ${fmtD(g.end)}${g.scope==='personal'?' · '+t('personal')+' ('+esc(nm(g.owner))+')':''}${g.who?.length?' · '+g.who.map(nm).map(esc).join(', '):''}</div></div>${chip(st(g))}</div>
  ${g.desc?`<div class="mut">${esc(g.desc)}</div>`:''}
  ${(g.indicators||[]).filter(x=>x.name).length?`<div class="mut"><b>${t('Indicators')}:</b> ${(g.indicators||[]).filter(x=>x.name).map(x=>esc(x.name)+(x.type==='number'&&x.target?' ('+t('target')+' '+esc(x.target)+' '+esc(x.unit||'')+')':x.type==='text'?' ('+t('statement')+')':' ('+t('tick')+')')).join('; ')}</div>`:''}
  ${st(g)==='approved'?`${bar(p)}<div class="mut">${t('Progress from records')}: ${p}%${sc?` · <b>${t('Review score')}: ${sc.pct}%</b> (${fmtD(sc.date)})${sc.note?' — '+esc(sc.note):''}`:''}</div>`:''}
  ${g.hnote?`<div class="mut">${t('Head’s note')}: ${esc(g.hnote)}</div>`:''}
  ${itemActs(g,`<button class="sm" data-act="form" data-f="activity" data-goal="${g.id}">${t('Add activity')}</button>${g.level!=='day'?`<button class="sm" data-act="form" data-f="goal" data-parent="${g.id}">${t('Add sub-goal')}</button>`:''}${isAdmin()&&st(g)==='approved'?`<button class="sm" data-act="form" data-f="score" data-id="${g.id}">${t('Review score')}</button>`:''}`)}
  ${acts.length?`<div class="acts-list">${acts.map(actRow).join('')}</div>`:''}
  ${kids.length?`<div class="kids">${kids.map(k=>goalCard(k,depth+1)).join('')}</div>`:''}</div>`}
function vGoals(){
  const R=range('month',month);
  let gs=items('goal').filter(g=>inter(gRange(g),R)&&scopeMatch(g));
  const ids=new Set(gs.map(g=>g.id));
  let roots=gs.filter(g=>!g.parent||!ids.has(g.parent));
  if(ui.gf!=='all')roots=gs.filter(g=>g.level===ui.gf);
  roots.sort((a,b)=>LVI[a.level]-LVI[b.level]||a.start.localeCompare(b.start));
  return`<div class="sec">${phaseBanner()}</div>
  <div class="sec row sp"><h2>${t('Goals')} · ${monLabel(month)}</h2>${scopeSeg()}</div>
  <div class="sec row"><button class="pri" data-act="form" data-f="goal">${t('Suggest a goal')}</button><button data-act="form" data-f="activity">${t('Suggest an activity')}</button></div>
  <p class="mut">${t('Yearly goals are reached through quarterly goals, which are reached through monthly, weekly and daily goals. Each goal has indicators and activities; members record the activities.')}</p>
  <div class="sec">${seg('gf',ui.gf,[['all',t('Tree')],...LEVELS.map(([k,l])=>[k,t(l)])])}</div>
  <div class="sec list">${roots.length?roots.map(g=>goalCard(g)).join(''):empty(t('No goals for this month yet.'))}</div>`;
}

/* ================= ACHIEVEMENTS ================= */
function vAch(){
  const per=ui.achPer,key=keyOf(per,ui.achDate),R=range(per,key);const who=ui.achWho;
  const canOthers=isAdmin()||acc('reports');
  const whoList=[['me',t('Me')],...(canOthers?[['family',t('Whole family')],...members().filter(m=>m.id!==actId).map(m=>[m.id,m.name])]:[])];
  const target=who==='me'?actId:who==='family'?null:who;
  const acts=items('activity').filter(a=>st(a)==='approved'&&inter([a.start,a.end],R)&&(who==='family'?a.scope!=='personal':true));
  const rows=acts.map(a=>({a,u:actUnits(a,R,target)})).filter(x=>x.u.units>0);
  const units=sum(rows,x=>x.u.units),done=sum(rows,x=>x.u.done);
  const goals=items('goal').filter(g=>st(g)==='approved'&&inter(gRange(g),R)&&(who==='family'?g.scope!=='personal':who==='me'?(g.owner===actId||(g.who||[]).includes(actId)||g.scope!=='personal'):(g.owner===target||(g.who||[]).includes(target))));
  const byM={};if(who==='family')activeAndInactive().forEach(m=>{const u=acts.filter(a=>a.scope!=='personal').map(a=>actUnits(a,R,m.id));const tu=sum(u,x=>x.units);if(tu)byM[m.id]=[sum(u,x=>x.done),tu]});
  const misses=Object.values(D.logs).filter(l=>l.date>=R[0]&&l.date<=R[1]&&!logDone(l)&&(!target||l.for===target)&&D.items[l.act]&&canSee(D.items[l.act]));
  return`<div class="sec row sp"><h2>${t('Achievements')}</h2>${seg('achper',per,[['day',t('Daily')],['week',t('Weekly')],['month',t('Monthly')],['quarter',t('Quarterly')],['year',t('Yearly')]])}</div>
  <div class="sec row"><button class="sm" data-act="achnav" data-n="-1" aria-label="${t('Previous')}">‹</button><b style="min-width:12em;text-align:center">${esc(perLabel(per,key))}</b><button class="sm" data-act="achnav" data-n="1" aria-label="${t('Next')}">›</button><button class="sm" data-act="achnav" data-n="0">${t('Today')}</button>
   <label class="inline">${t('Show')} <select id="achWho" data-act-change="achwho">${whoList.map(([k,l])=>opt(k,l,k===who)).join('')}</select></label></div>
  <div class="sec figs"><div class="fig"><span class="mut">${t('Scheduled activities')}</span><b>${units}</b></div><div class="fig"><span class="mut">${t('Done')}</span><b>${done}</b></div><div class="fig"><span class="mut">${t('Achievement rate')}</span><b class="${pct(done,units)>=70?'pos':units&&pct(done,units)<40?'neg':''}">${pct(done,units)}%</b></div></div>
  ${sec(t('Activities'),rows.length?`<table class="stack"><thead><tr><th>${t('Activity')}</th><th>${t('Goal')}</th><th>${t('Schedule')}</th><th class="n">${t('Done')}</th><th class="n">%</th></tr></thead><tbody>${rows.map(({a,u})=>`<tr><td>${esc(a.title)}</td><td>${esc(D.items[a.goal]?.title)}</td><td>${esc(schedTxt(a))}</td><td class="n">${u.done}/${u.units}</td><td class="n">${pct(u.done,u.units)}%</td></tr>`).join('')}</tbody></table>`:empty(t('No activities scheduled in this period.')))}
  ${who==='family'&&Object.keys(byM).length?sec(t('Contribution of each member to family tasks'),`<div class="card">${Object.entries(byM).map(([id,[d,u]])=>`<div class="hbar"><span>${esc(nm(id))}</span><div class="tr"><i style="width:${pct(d,u)}%;background:var(--ok)"></i></div><span>${d}/${u} · ${pct(d,u)}%</span></div>`).join('')}</div>`):''}
  ${sec(t('Goals'),goals.length?`<table class="stack"><thead><tr><th>${t('Goal')}</th><th>${t('Level')}</th><th>${t('Period')}</th><th class="n">${t('From records')}</th><th class="n">${t('Review score')}</th></tr></thead><tbody>${goals.map(g=>`<tr><td>${esc(g.title)}</td><td>${t((LEVELS.find(x=>x[0]===g.level)||[])[1]||'')}</td><td>${fmtD(g.start)} – ${fmtD(g.end)}</td><td class="n">${Math.round(goalProgress(g)*100)}%</td><td class="n">${g.score?g.score.pct+'%':'—'}</td></tr>`).join('')}</tbody></table>`:empty(t('No goals in this period.')))}
  ${misses.length?sec(t('Missed, with reasons'),`<table class="stack"><thead><tr><th>${t('Date')}</th><th>${t('Member')}</th><th>${t('Activity')}</th><th>${t('Reason')}</th></tr></thead><tbody>${misses.map(l=>`<tr><td>${fmtD(l.date)}</td><td>${esc(nm(l.for))}</td><td>${esc(D.items[l.act]?.title)}</td><td>${esc(l.note)}</td></tr>`).join('')}</tbody></table>`):''}`;
}
const activeAndInactive=()=>members();

/* ================= MEALS ================= */
function planFor(d){
  const o={};items('meal').filter(i=>st(i)==='approved').forEach(i=>{let hit=false;if(i.per==='day')hit=i.key===d;else if(i.per==='week')hit=i.key===isoWeek(d)&&(i.dow===''||i.dow==null||+i.dow===dowIdx(d));else hit=i.key===d.slice(0,7)&&(i.dow===''||i.dow==null||+i.dow===dowIdx(d));if(hit){const s=i.slot==='Other'?(i.slotOther||t('Other')):t(i.slot);(o[s]||(o[s]=[])).push(i)}});return o}
function menuCard(d){const p=planFor(d);const logs=Object.values(D.cook).filter(c=>c.date===d);
  const rows=uniq([...Object.keys(p),...logs.map(l=>l.slot==='Other'?l.slotOther:t(l.slot))]);
  return`<div class="card">${rows.length?rows.map(s=>{const l=logs.find(x=>(x.slot==='Other'?x.slotOther:t(x.slot))===s);return`<p style="margin:6px 0"><b>${esc(s)}:</b> ${(p[s]||[]).map(i=>esc(i.dish)).join(' '+t('or')+' ')||`<span class="mut">${t('no plan')}</span>`} ${l?' · '+t('cooked')+' '+esc(l.cooked)+' '+yn(l.followed):''}</p>`}).join(''):`<p class="mut">${t('No approved menu for this day.')}</p>`}<button class="sm" style="margin-top:8px" data-act="form" data-f="cook" data-d="${d}">${t('Record cooking')}</button></div>`}
function vMeals(){
  const R=range('month',month);const wk=ui.mealWeek||(inter([today(),today()],R)?isoWeek(today()):isoWeek(R[0]));const ws=weekStart(wk),days=[...Array(7)].map((_,i)=>addDays(ws,i));
  const sug=items('meal').filter(i=>inter(range(i.per,i.key),R)).sort((a,b)=>(b.ts||0)-(a.ts||0));
  const logs=Object.values(D.cook).filter(c=>c.date.slice(0,7)===month).sort((a,b)=>b.date.localeCompare(a.date));
  return`<div class="sec">${phaseBanner()}</div>
  <div class="sec row sp"><h2>${t('Meal plan')}</h2><div class="row"><button data-act="form" data-f="meal">${t('Suggest a meal')}</button><button class="pri" data-act="form" data-f="cook">${t('Record cooking')}</button>${acc('stock')?`<button data-act="form" data-f="stockitem" data-cat="food">${t('Add food to stock')}</button>`:''}</div></div>
  ${sec(t('Today'),menuCard(today()))}
  ${sec(esc(perLabel('week',wk)),`<div class="days">${days.map(d=>{const p=planFor(d);return`<div class="card day ${d===today()?'today':''}"><h3>${fmtD(d,{weekday:'long',day:'numeric',month:'short'})}</h3>${Object.entries(p).map(([s,l])=>`<p><span class="mut">${esc(s)}:</span> ${l.map(i=>esc(i.dish)).join(' '+t('or')+' ')}</p>`).join('')||`<p class="mut">${t('No plan')}</p>`}</div>`}).join('')}</div>`,`<div class="row"><button class="sm" data-act="mweek" data-n="-1" aria-label="${t('Previous week')}">‹</button><button class="sm" data-act="mweek" data-n="1" aria-label="${t('Next week')}">›</button></div>`)}
  ${sec(t('Suggestions this month'),`<div class="list">${sug.length?sug.map(i=>`<div class="item ${st(i)==='rejected'?'dim':''}"><div class="t"><div><b>${esc(itemTitle(i))}</b><div class="mut">${esc(itemSub(i))}${i.dow!==''&&i.dow!=null&&i.per!=='day'?' · '+t(DOWS[+i.dow]):''} · ${t('by')} ${esc(nm(i.by))}</div></div>${chip(st(i))}</div>${i.note?`<div class="mut">${esc(i.note)}</div>`:''}${itemActs(i)}</div>`).join(''):empty(t('No meal suggestions yet.'))}</div>`)}
  ${sec(t('Cooking log'),logs.length?`<table class="stack"><thead><tr><th>${t('Date')}</th><th>${t('Meal')}</th><th>${t('Cooked')}</th><th>${t('Stock used')}</th><th>${t('Plan')}</th><th>${t('Reason')}</th><th>${t('By')}</th></tr></thead><tbody>${logs.map(c=>`<tr><td>${fmtD(c.date)}</td><td>${esc(c.slot==='Other'?c.slotOther:t(c.slot))}</td><td>${esc(c.cooked)}</td><td>${esc((c.used||[]).map(u=>(D.stock[u.item]?.name||'?')+' '+fmtQ(u.qty,u.unit)).join(', '))}</td><td>${yn(c.followed)}</td><td>${esc(c.reason)}</td><td>${esc(nm(c.by))}</td></tr>`).join('')}</tbody></table>`:empty(t('No cooking recorded this month.')))}`;
}

/* ================= STOCK ================= */
function vStock(){
  const cats=stockCats(),c=ui.stockCat;const all=stockVisible();
  const list=c==='shop'||c==='requests'?[]:all.filter(s=>s.cat===c).sort((a,b)=>(low(b)-low(a))||a.name.localeCompare(b.name));
  const counts=Object.fromEntries(cats.map(([k])=>[k,all.filter(s=>s.cat===k&&(low(s)||(s.cat==='medicine'&&expiring(s)))).length]));
  const reqs=Object.values(D.requests).sort((a,b)=>(b.ts||0)-(a.ts||0));
  const head=`<div class="sec row sp"><h2>${t('Home stock')}</h2><div class="row"><button class="pri" data-act="form" data-f="stockitem" data-cat="${c==='shop'||c==='requests'?'food':c}">${t('Add item')}</button><button data-act="form" data-f="request">${t('Ask for something')}</button></div></div>
  <div class="sec chips">${[...cats.map(([k,l])=>[k,t(l)+(counts[k]?' ⚠'+counts[k]:'')]),['shop',t('Shopping list')],['requests',t('Requests')+(reqs.filter(r=>r.status==='open').length?' ('+reqs.filter(r=>r.status==='open').length+')':'')]].map(([k,l])=>`<button class="chipbtn" data-act="stockcat" data-k="${k}" aria-pressed="${c===k}">${esc(l)}</button>`).join('')}</div>`;
  if(c==='requests')return head+sec(t('Requests for missing or low items'),reqs.length?`<div class="list">${reqs.map(r=>`<div class="item"><div class="t"><div><b>${esc(r.name)}</b> · ${esc(fmtQ(r.qty,r.unit))}<div class="mut">${esc(catName(r.cat))} · ${t('asked by')} ${esc(nm(r.by))} · ${fmtD(new Date(r.ts).toISOString?ymd(new Date(r.ts)):today())}${r.reason?' · '+esc(r.reason):''}</div></div>${chip(r.status)}</div>${isAdmin()&&r.status==='open'?`<div class="acts"><button class="sm pri" data-act="reqbought" data-id="${r.id}">${t('Mark as bought')}</button><button class="sm" data-act="reqdecline" data-id="${r.id}">${t('Decline')}</button></div>`:''}</div>`).join('')}</div>`:empty(t('No requests.')));
  if(c==='shop'){const lows=all.filter(low);const open=reqs.filter(r=>r.status==='open');
    return head+sec(t('Shopping list'),(lows.length||open.length)?`<table class="stack"><thead><tr><th>${t('Item')}</th><th>${t('Category')}</th><th>${t('In stock')}</th><th>${t('Alert level')}</th><th>${t('Why')}</th></tr></thead><tbody>${lows.map(s=>`<tr><td>${esc(s.name)}</td><td>${esc(catName(s.cat))}</td><td>${esc(fmtQ(s.qty,unitOf(s)))}</td><td>${esc(fmtQ(s.threshold,unitOf(s)))}</td><td>${t('Low stock')}</td></tr>`).join('')}${open.map(r=>`<tr><td>${esc(r.name)}</td><td>${esc(catName(r.cat))}</td><td>—</td><td>${esc(fmtQ(r.qty,r.unit))}</td><td>${t('Requested by')} ${esc(nm(r.by))}</td></tr>`).join('')}</tbody></table>`:empty(t('Nothing to buy right now.')))}
  const med=c==='medicine',own=['medicine','clothing','school'].includes(c);
  return head+sec(catName(c),list.length?`<table class="stack"><thead><tr><th>${t('Item')}</th><th class="n">${t('In stock')}</th><th class="n">${t('Alert level')}</th>${own?`<th>${t('Belongs to')}</th>`:''}${med?`<th>${t('Use')}</th>`:''}${med||c==='food'?`<th>${t('Expiry')}</th>`:''}<th></th></tr></thead><tbody>${list.map(s=>`<tr class="${low(s)?'lowrow':''}"><td><b>${esc(s.name)}</b>${s.notes?`<div class="mut">${esc(s.notes)}</div>`:''}</td><td class="n">${esc(fmtQ(s.qty,unitOf(s)))}${low(s)?' ⚠':''}</td><td class="n">${s.threshold?esc(fmtQ(s.threshold,unitOf(s))):'—'}</td>${own?`<td>${s.owner?esc(nm(s.owner)):t('Family')}</td>`:''}${med?`<td>${s.status==='active'?t('Currently taking'):t('Stored for emergency')}</td>`:''}${med||c==='food'?`<td>${s.expiry?`<span class="${expiring(s)?'neg':''}">${fmtD(s.expiry)}${daysTo(s.expiry)<0?' ('+t('expired')+')':''}</span>`:'—'}</td>`:''}<td><div class="row"><button class="sm" data-act="form" data-f="restock" data-id="${s.id}">${t('Add')}</button><button class="sm" data-act="form" data-f="use" data-id="${s.id}">${t('Use')}</button><button class="sm" data-act="form" data-f="stockitem" data-id="${s.id}">${t('Edit')}</button>${isAdmin()?`<button class="sm link" data-act="delrec" data-c="stock" data-id="${s.id}">${t('Delete')}</button>`:''}</div></td></tr>`).join('')}</tbody></table>`:empty(t('No items in this category yet. Add the first one.')))
   +sec(t('Recent movements'),stockMoves(c));
}
function stockMoves(c){const mv=Object.values(D.moves).filter(m=>D.stock[m.item]?.cat===c).sort((a,b)=>(b.ts||0)-(a.ts||0)).slice(0,30);
  return mv.length?`<table class="stack"><thead><tr><th>${t('Date')}</th><th>${t('Item')}</th><th class="n">${t('Change')}</th><th>${t('Why')}</th><th>${t('By')}</th></tr></thead><tbody>${mv.map(m=>`<tr><td>${fmtD(m.date)}</td><td>${esc(D.stock[m.item]?.name)}</td><td class="n">${m.delta>0?'+':''}${esc(fmtQ(m.delta,m.unit))}</td><td>${t(({bought:'Bought',found:'Already at home',gift:'Gift',paidby:'Paid by someone outside the family',insurance:'Insurance',used:'Used',cooked:'Cooked',adjust:'Corrected'})[m.reason]||m.reason)}${m.note?' · '+esc(m.note):''}</td><td>${esc(nm(m.by))}</td></tr>`).join('')}</tbody></table>`:empty(t('No movements yet.'))}
async function moveStock(itemId,delta,unit,reason,note,date){
  const s=D.stock[itemId];if(!s)throw new Error(t('Item not found'));
  let q=convert(Number(delta),unit,s.unit);if(q==null)throw new Error(t('That unit cannot be converted to')+' '+unitOf(s));
  const nq=Math.round((Number(s.qty||0)+q)*1000)/1000;
  await updateDoc(fref('stock',itemId),{qty:nq,updatedAt:Date.now()});s.qty=nq;
  await put('moves',uid(),{id:undefined,item:itemId,delta:q,unit:s.unit,reason,note:note||'',by:actId,date:date||today(),ts:Date.now()});
}

/* ================= REPORTS ================= */
function bars(rows,fmt,color){const mx=Math.max(1,...rows.map(r=>Math.max(r[1],r[2]||0)));
  return rows.map(([l,v,v2])=>`<div class="hbar"><span>${esc(l)}</span><div class="tr" style="flex-direction:column;height:${v2!=null?18:12}px;gap:2px;background:none">${v2!=null?`<i style="width:${v2/mx*100}%;background:var(--line);height:8px;border-radius:4px"></i>`:''}<i style="width:${v/mx*100}%;background:${color||'var(--teal)'};height:${v2!=null?8:12}px;border-radius:4px"></i></div><span>${fmt(v)}${v2!=null?' / '+fmt(v2):''}</span></div>`).join('')}
function vReports(){
  const famOK=isAdmin()||acc('reports');const part=famOK?ui.repPart:'personal';
  const parts=[['personal',t('My report')],...(famOK?[['family',t('Family report')],['member',t('A member')]]:[])];
  let body='';
  if(part==='personal')body=personalReport(actId,true);
  else if(part==='member'){const who=ui.repWho&&D.members[ui.repWho]?ui.repWho:(members().find(m=>m.id!==actId)||{}).id;
    body=`<div class="sec"><label class="inline">${t('Member')} <select data-act-change="repwho">${members().filter(m=>m.id!==actId).map(m=>opt(m.id,m.name,m.id===who)).join('')}</select></label></div>`+(who?personalReport(who,false):'')}
  else body=familyReport();
  return`<div class="sec row sp"><h2>${t('Reports')} · ${monLabel(month)}</h2>${seg('reppart',part,parts)}</div>${isAdmin()?`<div class="sec row"><button class="pri" data-act="form" data-f="review">${t('Record a family review')}</button></div>`:''}${body}`;
}
function personalReport(mid,self){
  const m=month,R=range('month',m);
  const sp=spendVisible().filter(s=>s.date.slice(0,7)===m&&(s.for||s.by)===mid);
  const ok=sp.filter(counted);const byCat={};ok.filter(s=>s.dir!=='in').forEach(s=>{const k=spendName(s);byCat[k]=(byCat[k]||0)+s.amt});
  const plines=items('budget').filter(l=>l.month===m&&l.scope==='personal'&&l.owner===mid&&st(l)==='approved');
  const giv=items('budget').filter(l=>l.month===m&&l.group==='giving'&&l.member===mid&&st(l)==='approved');
  const acts=items('activity').filter(a=>st(a)==='approved'&&inter([a.start,a.end],R));
  const fam_=acts.filter(a=>a.scope!=='personal').map(a=>({a,u:actUnits(a,R,mid)})).filter(x=>x.u.units);
  const per=acts.filter(a=>a.scope==='personal'&&a.owner===mid).map(a=>({a,u:actUnits(a,R,mid)})).filter(x=>x.u.units);
  const goals=items('goal').filter(g=>st(g)==='approved'&&inter(gRange(g),R)&&g.scope==='personal'&&g.owner===mid);
  const fu=sum(fam_,x=>x.u.units),fd=sum(fam_,x=>x.u.done),pu=sum(per,x=>x.u.units),pdn=sum(per,x=>x.u.done);
  return`<div class="sec figs"><div class="fig"><span class="mut">${t('Spent this month')}</span><b>${money(sum(ok.filter(s=>s.dir!=='in'),s=>s.amt))}</b></div>
   <div class="fig"><span class="mut">${t('Family tasks done')}</span><b>${fd}/${fu} · ${pct(fd,fu)}%</b></div><div class="fig"><span class="mut">${t('Personal tasks done')}</span><b>${pdn}/${pu} · ${pct(pdn,pu)}%</b></div>
   <div class="fig"><span class="mut">${t('Giving')}</span><b>${money(sum(giv,l=>lineSpent(l)))} / ${money(sum(giv,l=>l.amt))}</b></div></div>
  ${sec(t('Spending by item'),Object.keys(byCat).length?`<div class="card">${bars(Object.entries(byCat).sort((a,b)=>b[1]-a[1]),money)}</div>`:empty(t('No spending recorded.')))}
  ${plines.length?sec(t('Personal budget'),`<div class="card">${bars(plines.map(l=>[itemTitle(l),lineSpent(l),l.amt]),money)}</div>`):''}
  ${sec(t('Personal goals'),goals.length?`<div class="list">${goals.map(g=>`<div class="item"><b>${esc(g.title)}</b>${bar(goalProgress(g)*100)}<div class="mut">${t('Progress from records')}: ${Math.round(goalProgress(g)*100)}%${g.score?' · '+t('Review score')+': '+g.score.pct+'%':''}</div></div>`).join('')}</div>`:empty(self?t('You have no personal goals this month.'):t('No personal goals shared with you.')))}
  ${sec(t('Family tasks'),fam_.length?`<table class="stack"><thead><tr><th>${t('Activity')}</th><th>${t('Goal')}</th><th class="n">${t('Done')}</th></tr></thead><tbody>${fam_.map(({a,u})=>`<tr><td>${esc(a.title)}</td><td>${esc(D.items[a.goal]?.title)}</td><td class="n">${u.done}/${u.units}</td></tr>`).join('')}</tbody></table>`:empty(t('No family tasks this month.')))}
  ${sp.length?sec(t('Spending log'),spendTable(sp)):''}`}
function familyReport(){
  const m=month,R=range('month',m);const out=[];
  if(acc('budget')){const s=budgetStats(m,'family');const lines=s.lines.filter(l=>l.dir!=='in');
    const rows=lines.map(l=>[itemTitle(l),lineSpent(l),l.amt]);const un=sum(s.sp.filter(x=>!x.line&&x.dir!=='in'),x=>x.amt);if(un)rows.push([t('Not in the plan'),un,0]);
    const byM={};s.sp.filter(x=>x.dir!=='in').forEach(x=>{const k=x.for||x.by;byM[k]=(byM[k]||0)+x.amt});
    const dev=spendVisible().filter(x=>x.date.slice(0,7)===m&&(!x.followed||x.status!=='ok'));
    out.push(`<div class="sec figs"><div class="fig"><span class="mut">${t('Budget used')}</span><b class="${s.aout>s.pout?'neg':''}">${pct(s.aout,s.pout)}%</b></div><div class="fig"><span class="mut">${t('Spent')}</span><b>${money(s.aout)}</b></div><div class="fig"><span class="mut">${t('Income received')}</span><b>${money(s.ain)}</b></div><div class="fig"><span class="mut">${t('Balance')}</span><b class="${s.pout-s.aout<0?'neg':''}">${money(s.pout-s.aout)}</b></div></div>`,
      sec(t('Budget vs actual'),`<div class="card"><p class="mut" style="margin:0 0 6px">${t('Coloured bar is spent; grey is the budget.')}</p>${rows.length?bars(rows,money):''}</div>`),
      sec(t('Spending by member'),Object.keys(byM).length?`<div class="card">${bars(Object.entries(byM).map(([k,v])=>[nm(k),v]),money)}</div>`:empty(t('No spending recorded.'))),
      sec(t('Deviations, over-budget and unplanned purchases'),dev.length?spendTable(dev):empty(t('All spending followed the plan.'))))}
  if(acc('giving')){const g=items('budget').filter(l=>l.month===m&&l.group==='giving'&&st(l)==='approved');if(g.length){const byT={};g.forEach(l=>{const k=catLabel(l);byT[k]=byT[k]||[0,0];byT[k][0]+=lineSpent(l);byT[k][1]+=Number(l.amt)||0});out.push(sec(t('Giving & contributions'),`<div class="card">${bars(Object.entries(byT).map(([k,v])=>[k,v[0],v[1]]),money)}</div>`))}}
  const gs=items('goal').filter(g=>st(g)==='approved'&&g.scope!=='personal'&&inter(gRange(g),R));
  out.push(sec(t('Family goals'),gs.length?`<table class="stack"><thead><tr><th>${t('Goal')}</th><th>${t('Level')}</th><th>${t('Ends')}</th><th class="n">${t('From records')}</th><th class="n">${t('Review score')}</th></tr></thead><tbody>${gs.map(g=>`<tr><td>${esc(g.title)}</td><td>${t((LEVELS.find(x=>x[0]===g.level)||[])[1]||'')}</td><td>${fmtD(g.end)}</td><td class="n">${Math.round(goalProgress(g)*100)}%</td><td class="n">${g.score?g.score.pct+'%':'—'}</td></tr>`).join('')}</tbody></table>`:empty(t('No family goals this month.'))));
  const acts=items('activity').filter(a=>st(a)==='approved'&&a.scope!=='personal'&&inter([a.start,a.end],R));
  const cm=members().map(mm=>{const u=acts.map(a=>actUnits(a,R,mm.id));return[mm.name,sum(u,x=>x.done),sum(u,x=>x.units)]}).filter(r=>r[2]);
  if(cm.length)out.push(sec(t('Contribution of each member to family tasks'),`<div class="card">${cm.map(([n,d,u])=>`<div class="hbar"><span>${esc(n)}</span><div class="tr"><i style="width:${pct(d,u)}%;background:var(--ok)"></i></div><span>${d}/${u} · ${pct(d,u)}%</span></div>`).join('')}</div>`));
  if(acc('meals')){const logs=Object.values(D.cook).filter(c=>c.date.slice(0,7)===m);const f=logs.filter(c=>c.followed).length;
    out.push(sec(t('Meal plan adherence'),`<div class="card"><p style="font:600 26px 'Inter Tight';margin:0">${pct(f,logs.length)}%</p><p class="mut" style="margin:0">${f} / ${logs.length} ${t('meals cooked as planned this month.')}</p>${logs.filter(c=>!c.followed).length?`<ul class="steps">${logs.filter(c=>!c.followed).map(c=>`<li>${fmtD(c.date)} ${esc(c.slot==='Other'?c.slotOther:t(c.slot))}: ${esc(c.cooked)} — ${esc(c.reason)}</li>`).join('')}</ul>`:''}</div>`))}
  if(acc('stock')){const used={};Object.values(D.moves).filter(x=>x.date?.slice(0,7)===m&&x.delta<0).forEach(x=>{const s=D.stock[x.item];if(s){const k=s.name+' ('+unitOf(s)+')';used[k]=(used[k]||0)-x.delta}});
    const lows=stockVisible().filter(low);out.push(sec(t('Home stock this month'),`<div class="card"><p class="mut" style="margin:0 0 6px">${lows.length} ${t('items are low.')}</p>${Object.keys(used).length?bars(Object.entries(used).sort((a,b)=>b[1]-a[1]).slice(0,12),v=>fmtQ(v,'')):''}</div>`))}
  const rv=Object.values(D.reviews).sort((a,b)=>b.date.localeCompare(a.date));
  out.push(sec(t('Family reviews'),`<p class="mut" style="margin:0 0 10px">${t('Next review')}: ${esc(nextReviewDate()?fmtRev(nextReviewDate()):t('not scheduled'))}</p>${rv.length?`<div class="list">${rv.map(r=>`<div class="item"><div class="t"><b>${fmtD(r.date,{weekday:'short',day:'numeric',month:'long',year:'numeric'})}</b>${isAdmin()?`<button class="sm link" data-act="delrec" data-c="reviews" data-id="${r.id}">${t('Delete')}</button>`:''}</div>${r.notes?`<div><span class="mut">${t('Discussion')}:</span> ${esc(r.notes)}</div>`:''}${r.actions?`<div><span class="mut">${t('Agreed actions')}:</span> ${esc(r.actions)}</div>`:''}</div>`).join('')}</div>`:empty(t('No reviews recorded yet.'))}`));
  return out.join('')}

/* ================= CHAT ================= */
function chatMsgsHtml(){const msgs=roomMsgs(ui.room).slice(-300);
  return msgs.length?msgs.map(m=>`<div class="msg ${m.by===myMid?'mine':''}"><div class="mhd">${esc(nm(m.by))} · ${new Date(m.ts).toLocaleString(locale(),{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}${m.by===myMid?` <button class="link sm" data-act="delmsg" data-id="${m.id}" aria-label="${t('Delete')}">×</button>`:''}</div><div>${esc(m.text)}</div></div>`).join(''):`<p class="mut">${t('No messages yet. Say habari!')}</p>`}
function vChat(){
  if(actId!==myMid)return`<div class="sec">${empty(t('Chat is personal. Go back to your own profile to chat.'))}</div>`;
  const others=activeMembers().filter(m=>m.id!==myMid&&m.uid&&(m.access?.chat||isAdminMid(m.id)));
  const rooms=[['family',t('Family chat')],...others.map(m=>[roomOf(myMid,m.id),m.name])];
  if(!rooms.some(r=>r[0]===ui.room))ui.room='family';
  const unread=r=>{const seen=+(lsGet('uch-read-'+r)||0);return roomMsgs(r).filter(m=>m.by!==myMid&&(m.ts||0)>seen).length};
  return`<div class="sec row sp"><h2>${t('Chat')}</h2><span class="mut">${t('Text and emoji only. Private chats are seen only by the two people in them.')}</span></div>
  <div class="sec chips">${rooms.map(([k,l])=>`<button class="chipbtn" data-act="room" data-k="${k}" aria-pressed="${ui.room===k}">${esc(l)}${k!==ui.room&&unread(k)?' ('+unread(k)+')':''}</button>`).join('')}</div>
  <div class="chatbox card"><div id="msgs" class="msgs">${chatMsgsHtml()}</div>
  <div class="emojis">${EMOJI.map(e=>`<button class="em" data-act="emoji" data-e="${e}">${e}</button>`).join('')}</div>
  <form id="chatF" class="row"><input id="chatIn" maxlength="1000" autocomplete="off" placeholder="${t('Write a message…')}" style="flex:1;width:auto"><button class="pri" type="submit">${t('Send')}</button></form></div>`;
}

/* ================= FAMILY (admins) ================= */
function vFamily(){
  const ms=members();
  const status=m=>m.head?t('Head'):m.inactive?t('Inactive (no own device)'):!m.email?t('No email yet'):m.pendingJoin?t('Invited — waiting to join'):m.invitedAt?t('Invited')+' '+fmtD(ymd(new Date(m.invitedAt))):t('Not invited yet');
  return`<div class="sec row sp"><h2>${t('Family members')}</h2><button class="pri" data-act="form" data-f="member">${t('Add member')}</button></div>
  <div class="sec"><table class="stack"><thead><tr><th>${t('Name')}</th><th>${t('Position')}</th><th>${t('Email (username)')}</th><th>${t('Status')}</th><th>${t('Can open')}</th><th></th></tr></thead><tbody>${ms.map(m=>`<tr><td>${esc(m.name)}${m.head?` <span class="chip">${t('Head')}</span>`:m.id===fam.deputyMid?` <span class="chip">${t('Assistant head')}</span>`:''}</td><td>${esc(posTxt(m))}</td><td>${esc(m.email||'—')}</td><td>${esc(status(m))}</td><td>${m.head||m.id===fam.deputyMid?t('Everything'):m.inactive?t('Recorded by the heads'):SECS.filter(([k])=>m.access?.[k]).map(x=>t(x[1])).join(', ')||t('Home only')}</td><td><div class="row"><button class="sm" data-act="form" data-f="member" data-id="${m.id}">${t('Edit')}</button>${m.head?'':`${m.email&&!m.inactive?`<button class="sm" data-act="invite" data-id="${m.id}">${m.invitedAt?t('Resend invitation'):t('Send invitation')}</button>`:''}<button class="sm" data-act="viewas" data-id="${m.id}">${t('Act as')}</button>${headUser()||m.id!==fam.deputyMid?`<button class="sm" data-act="delmember" data-id="${m.id}">${t('Remove')}</button>`:''}`}</div></td></tr>`).join('')}</tbody></table></div>
  <div class="sec grid">
   <div class="card"><h3>${t('Family review routine')}</h3><p style="margin:8px 0">${esc(reviewTxt())}</p><p class="mut">${t('Next')}: ${esc(nextReviewDate()?fmtRev(nextReviewDate()):'—')}</p><button class="sm" data-act="settings">⚙️ ${t('Change in settings')}</button></div>
   <div class="card"><h3>${t('Assistant household head')}</h3><p style="margin:8px 0">${fam.deputyMid?esc(nm(fam.deputyMid)):t('None')}</p><p class="mut">${t('Can do everything the head does. Only the head can change this, in settings.')}</p></div>
   <div class="card"><h3>${monLabel(month)}</h3><p style="margin:8px 0">${phase(month)==='execution'?t('Execution phase'):t('Planning phase')}</p><p class="mut">${t('Approve items one by one under Approvals. Starting execution does not approve anything automatically.')}</p>${phase(month)==='execution'?`<button class="sm" data-act="reopen">${t('Back to planning')}</button>`:`<button class="sm pri" data-act="execute">${t('Start execution')}</button>`}</div></div>
  <div class="sec note"><h3>${t('How members join')}</h3><ol class="steps">
   <li>${t('Add the member with their email and choose what they can open. Tick “Send invitation email”.')}</li>
   <li>${t('They receive an email from noreply@uchumika-1b714.firebaseapp.com titled “Reset your password for Uchumika” (check spam). The link lets them choose their password. Their email is their username.')}</li>
   <li>${t('Members without their own phone (for example young children) are added as inactive. Give them tasks; the heads record their achievements and spending, using “For member” in the forms or “Act as”.')}</li></ol></div>`;
}

/* ================= forms ================= */
let curForm=null;
const goalOpts=(sel,filter)=>items('goal').filter(g=>st(g)!=='rejected'&&(!filter||filter(g))).sort((a,b)=>LVI[a.level]-LVI[b.level]).map(g=>opt(g.id,'  '.repeat(LVI[g.level])+g.title+' · '+t((LEVELS.find(x=>x[0]===g.level)||[])[1])+(g.scope==='personal'?' · '+t('personal'):''),g.id===sel)).join('');
const unitSel=(name,val)=>`<select name="${name}">${UNITS.map(u=>opt(u,t(u),u===val)).join('')}</select>`;
const forSel=sel=>isAdmin()?`<label>${t('For member')}<select name="for">${memberOpts(sel||actId)}</select></label>`:'';
const scopeSel=(v,owner)=>`<div class="two"><label>${t('This is for')}<select name="scope" data-toggle="ownerbox">${opt('family',t('The family'),v!=='personal')}${opt('personal',t('A personal plan'),v==='personal')}</select></label><label class="ownerbox" ${v==='personal'?'':'hidden'}>${t('Whose personal plan')}<select name="owner">${isAdmin()?memberOpts(owner||actId):opt(actId,nm(actId),true)}</select></label></div>`;
function newItem(i,kind,f){const scope=f.get('scope')||i?.scope||'family',owner=scope==='personal'?(f.get('owner')||actId):'';
  const autoOK=isAdmin()||(scope==='personal'&&owner===actId&&(kind==='goal'||kind==='activity'));
  return{...(i||{}),kind,id:i?.id||uid(),by:i?.by||actId,ts:i?.ts||Date.now(),status:i?.status&&i.status!=='rejected'?i.status:(autoOK?'approved':'pending'),aud:i?.aud||'all',scope,owner}}
const FORMS={
 budget:{t:i=>i?t('Edit budget line'):t('Suggest a budget line'),h:(i,o={})=>{const g=i?.group||o.g||'general';const v=i||{dir:'out',month,cat:g==='giving'?'Tithe':'Food & groceries',group:g};const cats=g==='giving'?GIVC:[...OUTC.map(x=>x[0]),...INC];return`
  <input type="hidden" name="group" value="${g}">
  ${g==='giving'?`<label>${t('Whose contribution')}<select name="member">${memberOpts(v.member||actId,t('Whole family'))}</select></label>`:scopeSel(v.scope,v.owner)}
  <div class="two">${g==='giving'?'<input type="hidden" name="dir" value="out">':`<label>${t('Type')}<select name="dir">${opt('out',t('Spending'),v.dir!=='in')}${opt('in',t('Income'),v.dir==='in')}</select></label>`}<label>${t('Month')}<input type="month" name="month" value="${esc(v.month)}" required></label></div>
  ${otherSel(t('Category'),'cat',cats,v.cat,v.catOther)}
  <label>${t('Description')}<input name="desc" maxlength="80" value="${esc(v.desc)}"></label>
  <div class="two"><label>${t('Amount')} (${cur()})<input type="number" name="amt" min="0" step="any" inputmode="decimal" required value="${v.amt??''}"></label>${g==='giving'?'':`<label>${t('Priority')}<select name="pri">${['','Need','Want','Saving'].map(p=>opt(p,p?t(p):t('Automatic'),p===(v.pri||''))).join('')}</select></label>`}</div>
  ${g==='giving'?'':`<label>${t('Who will buy / pay')}<select name="resp">${memberOpts(v.resp,t('Nobody in particular'))}</select></label>`}
  <label>${t('Why is this needed?')}<textarea name="note" maxlength="300">${esc(v.note)}</textarea></label>`},
  save:async(f,i)=>{const o={...newItem(i,'budget',f),group:f.get('group'),dir:f.get('dir')||'out',month:f.get('month'),cat:f.get('cat'),catOther:f.get('cat_o')?.trim()||'',desc:f.get('desc').trim(),amt:+f.get('amt'),pri:f.get('pri')||'',resp:f.get('resp')||'',member:f.get('member')||'',note:f.get('note').trim()};
   if(o.group==='giving'){o.scope='family';o.owner=''}
   if(isOther(o.cat)&&!o.catOther)throw new Error(t('Please describe the “Other” category.'));
   if(o.group!=='giving'){if(o.dir==='in'&&!INC.includes(o.cat))o.cat='Other income';if(o.dir!=='in'&&INC.includes(o.cat))o.cat='Other'}
   if(!isAdmin()&&i&&i.status==='approved')o.status='pending';await put('items',o.id,o)}},
 goal:{t:i=>i?t('Edit goal'):t('Suggest a goal'),h:(i,o={})=>{const par=o.parent?D.items[o.parent]:null;
   const lv=i?.level||(par?LEVELS[Math.min(4,LVI[par.level]+1)][0]:'year');const st0=i?.start||(par?maxS(par.start,today()):today());
   const v=i||{level:lv,start:st0,end:periodEnd(lv,st0),scope:par?.scope||'family',owner:par?.owner,who:[actId],indicators:[{},{}],parent:o.parent||''};
   return`${scopeSel(v.scope,v.owner)}
  <label>${t('Goal')}<input name="title" required maxlength="120" value="${esc(v.title)}"></label>
  <label>${t('What exactly is to be achieved?')}<textarea name="desc" maxlength="500">${esc(v.desc)}</textarea></label>
  <div class="two"><label>${t('Level')}<select name="level" id="gLevel">${LEVELS.map(([k,l])=>opt(k,t(l),k===v.level)).join('')}</select></label><label>${t('Part of (higher goal)')}<select name="parent">${opt('',t('None — top level'))}${goalOpts(v.parent,g=>g.id!==v.id)}</select></label></div>
  <div class="two"><label>${t('Start')}<input type="date" name="start" id="gStart" required value="${esc(v.start)}"></label><label>${t('Ends on')}<input type="date" name="end" id="gEnd" required value="${esc(v.end)}"></label></div>
  <p class="mut">${t('The end date is filled from the level (end of the year, quarter, month, week or day). Change it if the goal ends earlier.')}</p>
  <label>${t('Indicators of achievement')}</label><div id="inds">${(v.indicators||[]).concat(v.indicators?.length?[]:[{}]).map((x,k)=>indRow(x,k)).join('')}</div>
  <button type="button" class="sm" data-act="addind">+ ${t('Add indicator')}</button>
  <label>${t('Who is responsible')}</label>${checks('who',members().map(m=>[m.id,m.name+(m.inactive?' ('+t('inactive')+')':'')]),v.who||[])}`},
  save:async(f,i)=>{const names=f.getAll('ind_name'),types=f.getAll('ind_type'),targets=f.getAll('ind_target'),units=f.getAll('ind_unit'),ids=f.getAll('ind_id');
   const indicators=names.map((n,k)=>({id:ids[k]||uid(),name:n.trim(),type:types[k],target:types[k]==='number'?+targets[k]||0:'',unit:units[k]||''})).filter(x=>x.name);
   const o={...newItem(i,'goal',f),title:f.get('title').trim(),desc:f.get('desc').trim(),level:f.get('level'),parent:f.get('parent'),start:f.get('start'),end:f.get('end'),indicators,who:f.getAll('who')};
   if(o.end<o.start)throw new Error(t('The end date is before the start date.'));
   const p=D.items[o.parent];if(p&&LVI[p.level]>LVI[o.level])throw new Error(t('A goal can only be part of a goal at a higher level.'));
   if(!isAdmin()&&i&&i.status==='approved'&&o.scope!=='personal')o.status='pending';await put('items',o.id,o)}},
 activity:{t:i=>i?t('Edit activity'):t('Suggest an activity'),h:(i,o={})=>{const gid=i?.goal||o.goal||'';const g=D.items[gid];const v=i||{goal:gid,type:'tick',freq:'daily',start:maxS(g?.start||today(),today()),end:g?.end||periodEnd('month',today()),resp:[actId],days:[],dates:[]};return`
  <label>${t('Goal')}<select name="goal" id="aGoal" required>${opt('',t('Choose a goal'))}${goalOpts(v.goal)}</select></label>
  <label>${t('Activity')}<input name="title" required maxlength="120" value="${esc(v.title)}" placeholder="${t('e.g. Water the vegetables')}"></label>
  <div class="two"><label>${t('How it is recorded')}<select name="type">${opt('tick',t('Tick (done / not done)'),v.type==='tick')}${opt('number',t('Number'),v.type==='number')}${opt('text',t('Written statement'),v.type==='text')}</select></label><label>${t('Unit for numbers')}<input name="unit" maxlength="20" value="${esc(v.unit)}" placeholder="${t('e.g. litres, pages')}"></label></div>
  <label>${t('Counts towards indicator')}<select name="ind">${opt('',t('None'))}${(g?.indicators||[]).filter(x=>x.name).map(x=>opt(x.id,x.name,x.id===v.ind)).join('')}</select></label>
  <label>${t('How often must it be recorded?')}<select name="freq" id="aFreq">${FREQS.map(([k,l])=>opt(k,t(l),k===v.freq)).join('')}</select></label>
  <div class="fbox" data-f="weekly weekdays" ${/week/.test(v.freq)?'':'hidden'}><label>${t('Day(s) of the week')}</label>${checks('days',DOWS.map((d,k)=>[k,t(d)]),(v.days||[]).map(String))}</div>
  <label class="fbox" data-f="monthly monthdates" ${/month/.test(v.freq)?'':'hidden'}>${t('Date(s) of the month, separated by commas')}<input name="dates" value="${esc((v.dates||[]).join(', '))}" placeholder="1, 15"></label>
  <div class="two"><label>${t('From')}<input type="date" name="start" required value="${esc(v.start)}"></label><label>${t('Until')}<input type="date" name="end" required value="${esc(v.end)}"></label></div>
  <label>${t('Who is responsible')}</label>${checks('resp',members().map(m=>[m.id,m.name+(m.inactive?' ('+t('inactive')+')':'')]),v.resp||[])}`},
  save:async(f,i)=>{const g=D.items[f.get('goal')];if(!g)throw new Error(t('Choose a goal.'));
   const o={...newItem(i,'activity',{get:k=>k==='scope'?g.scope:k==='owner'?g.owner:null}),goal:g.id,title:f.get('title').trim(),type:f.get('type'),unit:f.get('unit').trim(),ind:f.get('ind'),freq:f.get('freq'),days:f.getAll('days').map(Number),dates:String(f.get('dates')||'').split(/[,\s]+/).map(Number).filter(n=>n>=1&&n<=31),start:f.get('start'),end:f.get('end'),resp:f.getAll('resp')};
   if(/week/.test(o.freq)&&!o.days.length)throw new Error(t('Choose the day(s) of the week.'));if(/month/.test(o.freq)&&!o.dates.length)throw new Error(t('Write the date(s) of the month.'));
   if(o.end<o.start)throw new Error(t('The end date is before the start date.'));if(o.end>g.end)o.end=g.end;
   if(!isAdmin()&&i&&i.status==='approved'&&o.scope!=='personal')o.status='pending';await put('items',o.id,o)}},
 meal:{t:i=>i?t('Edit meal suggestion'):t('Suggest a meal'),h:i=>{const v=i||{per:'day',slot:'Dinner',dow:''};const anchor=v.key?range(v.per,v.key)[0]:(today().slice(0,7)===month?today():month+'-01');return`
  <div class="two"><label>${t('Plan for')}<select name="per">${opt('day',t('One day'),v.per==='day')}${opt('week',t('A week'),v.per==='week')}${opt('month',t('The whole month'),v.per==='month')}</select></label><label>${t('Date (or any day in the week / month)')}<input type="date" name="anchor" required value="${esc(anchor)}"></label></div>
  ${otherSel(t('Meal'),'slot',SLOTS,v.slot,v.slotOther)}
  <label>${t('On which day (week / month plans)')}<select name="dow">${opt('',t('Every day'),v.dow===''||v.dow==null)}${DOWS.map((d,k)=>opt(String(k),t(d),String(v.dow)===String(k))).join('')}</select></label>
  <label>${t('Dish')}<input name="dish" required maxlength="80" value="${esc(v.dish)}" placeholder="${t('e.g. Ugali, fish and greens')}"></label>
  <label>${t('Notes for the cook')}<textarea name="note" maxlength="300">${esc(v.note)}</textarea></label>`},
  save:async(f,i)=>{const per=f.get('per');const o={...newItem(i,'meal',f),scope:'family',owner:'',per,key:keyOf(per,f.get('anchor')),slot:f.get('slot'),slotOther:f.get('slot_o')?.trim()||'',dow:per==='day'?'':f.get('dow'),dish:f.get('dish').trim(),note:f.get('note').trim()};
   if(o.slot==='Other'&&!o.slotOther)throw new Error(t('Please describe the “Other” meal.'));await put('items',o.id,o)}},
 spend:{t:()=>t('Record spending'),h:(i,o={})=>{const giving=o.g==='giving';const d=today().slice(0,7)===month?today():month+'-01';
   const ls=items('budget').filter(l=>l.month===month&&st(l)==='approved'&&(giving?l.group==='giving':(l.group||'general')!=='giving')&&(l.scope!=='personal'||l.owner===actId||isAdmin()));return`
  <div class="two"><label>${t('Type')}<select name="dir">${opt('out',t('Money spent'))}${giving?'':opt('in',t('Money received'))}</select></label><label>${t('Date')}<input type="date" name="date" required value="${d}"></label></div>
  ${forSel()}
  <label>${t('Amount')} (${cur()})<input type="number" name="amt" min="0" step="any" inputmode="decimal" required></label>
  <label>${t('Budget line')}<select name="line">${ls.map(l=>opt(l.id,itemTitle(l)+(l.member?' · '+nm(l.member):'')+(l.scope==='personal'?' · '+t('personal'):'')+' · '+t('left')+' '+money(l.amt-lineSpent(l)))).join('')}${opt('',t('Not in the plan'))}</select></label>
  ${otherSel(t('Category (if not in the plan)'),'cat',giving?GIVC:[...OUTC.map(x=>x[0]),...INC],giving?'Offering':'Food & groceries','')}
  <label>${t('Is this personal spending?')}<select name="personal">${opt('0',t('No, family'))}${opt('1',t('Yes, personal'))}</select></label>
  <label>${t('Did this follow the plan?')}<select name="followed">${opt('1',t('Yes'))}${opt('0',t('No'))}</select></label>
  <label>${t('Why not? (required if it did not follow the plan)')}<input name="reason" maxlength="200"></label>
  <label>${t('Note')}<input name="note" maxlength="120"></label>
  <p class="mut">${t('Purchases above the remaining budget, or outside the plan, wait for the heads’ approval before they count.')}</p>`},
  check:f=>{if((f.get('followed')==='0'||!f.get('line'))&&!f.get('reason').trim())return t('Please write why this spending did not follow the plan.');if(!f.get('line')&&isOther(f.get('cat'))&&!f.get('cat_o')?.trim())return t('Please describe the “Other” category.')},
  save:async f=>{const line=f.get('line'),l=D.items[line],amt=+f.get('amt'),dir=f.get('dir');
   const o={id:uid(),by:actId,for:f.get('for')||actId,ts:Date.now(),dir,date:f.get('date'),amt,line,cat:l?l.cat:f.get('cat'),catOther:l?l.catOther||'':(f.get('cat_o')||'').trim(),personal:l?l.scope==='personal':f.get('personal')==='1',followed:!!line&&f.get('followed')==='1',reason:f.get('reason').trim(),note:f.get('note').trim()};
   o.status='ok';if(dir!=='in'&&!isAdmin()){if(!l)o.status='pending';else if(amt>l.amt-lineSpent(l)){o.status='pending';o.over=amt-(l.amt-lineSpent(l))}}
   await put('spend',o.id,o);if(o.status==='pending')toast(t('Sent to the heads for approval.'))}},
 log:{t:()=>t('Record activity'),h:id=>{const a=D.items[id];const opts=items('activity').filter(x=>st(x)==='approved'&&(isAdmin()||(x.resp||[]).includes(actId)||effResp(x,today()).includes(actId)));
   const v=a||opts[0];if(!v)return`<p class="mut">${t('There are no approved activities for you right now.')}</p>`;return`
  <label>${t('Activity')}<select name="act" data-act-change="logact">${opts.map(x=>opt(x.id,x.title+' · '+(D.items[x.goal]?.title||''),x.id===v.id)).join('')}</select></label>
  <div class="two"><label>${t('Date')}<input type="date" name="date" required value="${today()}"></label>${isAdmin()?`<label>${t('Done by')}<select name="for">${memberOpts(effResp(v,today())[0]||actId)}</select></label>`:''}</div>
  <div id="logInput">${logInput(v)}</div>
  <label>${t('Note — and the reason if not done')}<textarea name="note" maxlength="300"></textarea></label>`},
  check:f=>{const a=D.items[f.get('act')];if(!a)return t('Choose an activity.');if(a.type==='tick'&&f.get('done')==='0'&&!f.get('note').trim())return t('Please write why it was not done.');if(a.type==='text'&&!String(f.get('text')||'').trim()&&!f.get('note').trim())return t('Please write the statement.')},
  save:async f=>{const a=D.items[f.get('act')];const o={id:uid(),act:a.id,goal:a.goal,type:a.type,by:actId,for:f.get('for')||actId,date:f.get('date'),done:a.type==='tick'?f.get('done')==='1':undefined,val:a.type==='number'?+f.get('val')||0:undefined,text:a.type==='text'?String(f.get('text')||'').trim():undefined,unit:a.unit||'',note:f.get('note').trim(),ts:Date.now()};await put('logs',o.id,o)}},
 assign:{t:()=>t('Change who is responsible'),h:id=>{const a=D.items[id];return`<p><b>${esc(a.title)}</b></p>${checks('resp',members().map(m=>[m.id,m.name+(m.inactive?' ('+t('inactive')+')':'')]),a.resp||[])}`},
  save:async(f,id)=>{const a={...D.items[id],resp:f.getAll('resp')};if(!a.resp.length)throw new Error(t('Choose at least one person.'));await put('items',a.id,a)}},
 transfer:{t:()=>t('Ask someone to cover this task'),h:id=>{const a=D.items[id];return`<p><b>${esc(a.title)}</b></p>
  <label>${t('Who should cover')}<select name="to">${memberOpts('',null,activeMembers().filter(m=>m.id!==actId&&m.uid))}</select></label>
  <div class="two"><label>${t('From')}<input type="date" name="start" required value="${today()}"></label><label>${t('Until')}<input type="date" name="end" required value="${addDays(today(),2)}"></label></div>
  <label>${t('Reason')}<input name="note" maxlength="200"></label><p class="mut">${t('The person must accept before the task moves to them.')}</p>`},
  save:async(f,id)=>{const o={id:uid(),act:id,from:actId,to:f.get('to'),start:f.get('start'),end:f.get('end'),note:f.get('note').trim(),status:'pending',by:actId,ts:Date.now()};if(o.end<o.start)throw new Error(t('The end date is before the start date.'));await put('transfers',o.id,o);toast(t('Request sent.'))}},
 score:{t:()=>t('Review score'),h:id=>{const g=D.items[id];return`<p><b>${esc(g.title)}</b> · ${t('Progress from records')}: ${Math.round(goalProgress(g)*100)}%</p>
  <label>${t('Achievement agreed at the review (%)')}<input type="number" name="pct" min="0" max="100" required value="${g.score?.pct??Math.round(goalProgress(g)*100)}"></label>
  <label>${t('Comment')}<textarea name="note" maxlength="300">${esc(g.score?.note)}</textarea></label>`},
  save:async(f,id)=>{const g=D.items[id];const sc={pct:Math.max(0,Math.min(100,+f.get('pct'))),note:f.get('note').trim(),date:today(),by:actId};await put('items',id,{...g,score:sc,scores:[...(g.scores||[]),sc]})}},
 cook:{t:()=>t('Record cooking'),h:d=>{d=d||today();const p=planFor(d);const food=Object.values(D.stock).filter(s=>s.cat==='food');return`
  <div class="two"><label>${t('Date')}<input type="date" name="date" required value="${d}"></label><div>${otherSel(t('Meal'),'slot',SLOTS,'Lunch','')}</div></div>
  <div class="note">${Object.entries(p).map(([s,l])=>`<div><b>${esc(s)}:</b> ${l.map(i=>esc(i.dish)).join(' '+t('or')+' ')}</div>`).join('')||t('No approved plan for this date.')}</div>
  <label>${t('What was cooked')}<input name="cooked" required maxlength="100"></label>
  <label>${t('Stock used (it will be subtracted)')}</label><div id="useRows">${[0,1,2].map(()=>useRow(food)).join('')}</div>
  <button type="button" class="sm" data-act="adduse">+ ${t('Add another item')}</button>
  <label>${t('Did you follow the plan?')}<select name="followed">${opt('1',t('Yes'))}${opt('0',t('No'))}</select></label>
  <label>${t('Reason for not following the plan')}<textarea name="reason" maxlength="300"></textarea></label>`},
  check:f=>{if(f.get('followed')==='0'&&!f.get('reason').trim())return t('Please write why the plan was not followed.');if(f.get('slot')==='Other'&&!f.get('slot_o')?.trim())return t('Please describe the “Other” meal.')},
  save:async f=>{const its=f.getAll('u_item'),qs=f.getAll('u_qty'),us=f.getAll('u_unit');const used=its.map((x,k)=>({item:x,qty:+qs[k]||0,unit:us[k]})).filter(u=>u.item&&u.qty>0);
   for(const u of used){const s=D.stock[u.item];if(convert(u.qty,u.unit,s.unit)==null)throw new Error(s.name+': '+t('That unit cannot be converted to')+' '+unitOf(s))}
   const o={id:uid(),by:actId,ts:Date.now(),date:f.get('date'),slot:f.get('slot'),slotOther:f.get('slot_o')?.trim()||'',cooked:f.get('cooked').trim(),followed:f.get('followed')==='1',reason:f.get('reason').trim(),used};
   await put('cook',o.id,o);for(const u of used)await moveStock(u.item,-u.qty,u.unit,'cooked',o.cooked,o.date)}},
 stockitem:{t:i=>i?t('Edit stock item'):t('Add item to stock'),h:(i,o={})=>{const v=i||{cat:o.cat||'food',unit:'kg',qty:'',threshold:'',alertTo:[],status:'emergency'};return`
  <label>${t('Category')}<select name="cat" data-toggle-cat="1">${stockCats().map(([k,l])=>opt(k,t(l),k===v.cat)).join('')}</select></label>
  <label class="otherbox" data-for="cat" ${v.cat==='other'?'':'hidden'}>${t('Please describe')}<input name="catOther" maxlength="60" value="${esc(v.catOther)}"></label>
  <label>${t('Name')}<input name="name" required maxlength="80" value="${esc(v.name)}" placeholder="${t('e.g. Rice, Panadol, School shirt')}"></label>
  <div class="two"><label>${t(i?'Quantity in stock':'Quantity now')}<input type="number" name="qty" min="0" step="any" required value="${v.qty}"></label><label>${t('Unit')}${unitSel('unit',v.unit)}</label></div>
  <label class="otherbox" data-for="unit" ${v.unit==='Other'?'':'hidden'}>${t('Please describe the unit')}<input name="unitOther" maxlength="20" value="${esc(v.unitOther)}"></label>
  <label>${t('Alert me when it falls to (0 = no alert)')}<input type="number" name="threshold" min="0" step="any" value="${v.threshold}"></label>
  <label>${t('Also alert these members')}</label>${checks('alertTo',activeMembers().filter(m=>!isAdminMid(m.id)).map(m=>[m.id,m.name]),v.alertTo||[])}
  <div class="catbox" data-cats="medicine clothing school" ${['medicine','clothing','school'].includes(v.cat)?'':'hidden'}><label>${t('Belongs to')}<select name="owner">${memberOpts(v.owner,t('Family / shared'))}</select></label></div>
  <div class="catbox" data-cats="medicine" ${v.cat==='medicine'?'':'hidden'}><label>${t('Use')}<select name="status">${opt('active',t('Currently taking'),v.status==='active')}${opt('emergency',t('Stored for emergency'),v.status!=='active')}</select></label></div>
  <div class="catbox" data-cats="medicine food toiletries" ${['medicine','food','toiletries'].includes(v.cat)?'':'hidden'}><label>${t('Expiry date')}<input type="date" name="expiry" value="${esc(v.expiry)}"></label></div>
  <label>${t('Notes')}<input name="notes" maxlength="200" value="${esc(v.notes)}"></label>
  ${i?'':srcFields(v.cat,'found')}`},
  save:async(f,i)=>{let cat=f.get('cat');if(cat==='other'&&!f.get('catOther').trim())throw new Error(t('Please describe the “Other” category.'));
   const o={...(i||{}),id:i?.id||uid(),cat,catOther:f.get('catOther')?.trim()||'',name:f.get('name').trim(),unit:f.get('unit'),unitOther:f.get('unitOther')?.trim()||'',threshold:+f.get('threshold')||0,alertTo:f.getAll('alertTo'),owner:f.get('owner')||'',status:f.get('status')||'',expiry:f.get('expiry')||'',notes:f.get('notes').trim(),by:i?.by||actId,ts:i?.ts||Date.now(),qty:i?i.qty:0};
   const q=+f.get('qty')||0;
   if(i){o.qty=q;await put('stock',o.id,o);if(q!==Number(i.qty))await put('moves',uid(),{item:o.id,delta:q-Number(i.qty||0),unit:o.unit,reason:'adjust',by:actId,date:today(),ts:Date.now()});return}
   await put('stock',o.id,o);D.stock[o.id]=o;if(q)await addFromSource(o.id,q,o.unit,f,o.name)}},
 restock:{t:()=>t('Add to stock'),h:id=>{const s=D.stock[id];return`<p><b>${esc(s.name)}</b> · ${t('in stock')}: ${esc(fmtQ(s.qty,unitOf(s)))}</p>
  <div class="two"><label>${t('Quantity')}<input type="number" name="qty" min="0" step="any" required></label><label>${t('Unit')}${unitSel('unit',s.unit)}</label></div>
  ${srcFields(s.cat,'bought')}`},
  save:async(f,id)=>{const q=+f.get('qty');if(!(q>0))throw new Error(t('Enter a quantity.'));await addFromSource(id,q,f.get('unit'),f,D.stock[id].name)}},
 use:{t:()=>t('Use from stock'),h:id=>{const s=D.stock[id];return`<p><b>${esc(s.name)}</b> · ${t('in stock')}: ${esc(fmtQ(s.qty,unitOf(s)))}</p>
  <div class="two"><label>${t('Quantity used')}<input type="number" name="qty" min="0" step="any" required></label><label>${t('Unit')}${unitSel('unit',s.unit)}</label></div><label>${t('Note')}<input name="note" maxlength="120"></label>`},
  save:async(f,id)=>{const q=+f.get('qty');if(!(q>0))throw new Error(t('Enter a quantity.'));await moveStock(id,-q,f.get('unit'),'used',f.get('note').trim())}},
 request:{t:()=>t('Ask for something missing or running short'),h:()=>`<label>${t('Category')}<select name="cat">${stockCats().map(([k,l])=>opt(k,t(l),k===(ui.stockCat.length>8?'food':ui.stockCat))).join('')}</select></label>
  <label>${t('What is needed')}<input name="name" required maxlength="80"></label><div class="two"><label>${t('Quantity')}<input type="number" name="qty" min="0" step="any"></label><label>${t('Unit')}${unitSel('unit','pcs')}</label></div>
  <label>${t('Why')}<input name="reason" maxlength="200"></label>`,
  save:async f=>{const o={id:uid(),cat:f.get('cat'),name:f.get('name').trim(),qty:+f.get('qty')||0,unit:f.get('unit'),reason:f.get('reason').trim(),by:actId,status:'open',ts:Date.now()};await put('requests',o.id,o);toast(t('Request sent.'))}},
 member:{t:id=>id?t('Edit member'):t('Add family member'),h:id=>{const v=D.members[id]||{pos:'Mother',access:defAccess('Mother')};return`
  <label>${t('Name')}<input name="name" required maxlength="60" value="${esc(v.name)}"></label>
  ${otherSel(t('Position'),'pos',POS,v.pos,v.posOther)}
  ${v.head?'':`<label>${t('Does this person have their own phone and sign-in?')}<select name="inactive" data-toggle-inactive="1">${opt('0',t('Yes — active member'),!v.inactive)}${opt('1',t('No — inactive (e.g. young child)'),!!v.inactive)}</select></label>`}
  <div class="actbox" ${v.inactive?'hidden':''}><label>${t('Email — this becomes their username')}<input type="email" name="email" maxlength="120" value="${esc(v.email)}" ${v.uid&&!v.head?'readonly':''}></label>
  ${v.head?'':`<label>${t('Sections this person can open')}</label>${checks('access',SECS.map(([k,l])=>[k,t(l)]),SECS.map(x=>x[0]).filter(k=>v.access?.[k]))}
  ${v.uid?'':`<div class="checks"><label><input type="checkbox" name="send" value="1" checked> ${t('Send invitation email now')}</label></div>`}`}</div>`},
  save:async(f,id)=>{const old=D.members[id]||{};const inactive=f.get('inactive')==='1';
   const o={...old,id:id||uid(),name:f.get('name').trim(),pos:f.get('pos'),posOther:f.get('pos_o')?.trim()||'',inactive,email:inactive?(old.email||''):((old.uid&&!old.head)?old.email:String(f.get('email')||'').trim().toLowerCase()),ts:old.ts||Date.now()};
   if(!old.head&&!inactive){o.access={};f.getAll('access').forEach(k=>o.access[k]=true)}if(inactive)o.access={};
   if(o.email&&members().some(m=>m.id!==o.id&&m.email===o.email))throw new Error(t('Another member already uses this email.'));
   await setDoc(fref('members',o.id),clean(o));D.members[o.id]=o;await recomputeAll();
   if(f.get('send')&&o.email&&!old.uid&&!inactive){if(await invite(o)!=='existing')toast(t('Invitation sent to')+' '+o.email)}}},
 review:{t:()=>t('Record a family review'),h:()=>`<label>${t('Date')}<input type="date" name="date" required value="${today()}"></label>
  <label>${t('What did we discuss? Deviations and their reasons')}<textarea name="notes" maxlength="2000"></textarea></label><label>${t('Agreed actions')}<textarea name="actions" maxlength="1000"></textarea></label>
  <p class="mut">${t('Set each goal’s achievement percentage with “Review score” on the Goals page.')}</p>`,
  save:async f=>{const o={id:uid(),date:f.get('date'),notes:f.get('notes').trim(),actions:f.get('actions').trim(),by:actId,ts:Date.now()};await put('reviews',o.id,o)}},
 aud:{t:()=>t('Who can see this?'),h:id=>{const i=D.items[id];const a=audOf(i);const others=members().filter(m=>!isAdminMid(m.id)&&m.id!==i.owner);return`
  <label><select name="mode">${opt('all',i.scope==='personal'?t('Only the owner and the heads'):t('Everyone who can open this section'),a==='all')}${opt('some',t('Also / only the members I choose'),a!=='all')}</select></label>
  ${checks('ids',others.map(m=>[m.id,m.name]),a==='all'?[]:a)}<p class="mut">${t('The heads always see everything.')}</p>`},
  save:async(f,id)=>{const i={...D.items[id],aud:f.get('mode')==='all'?'all':f.getAll('ids')};await put('items',id,i);D.items[id]=i;await recomputeAll()}},
 reject:{t:()=>t('Reject suggestion'),h:id=>`<p>${esc(itemTitle(D.items[id]))}</p><label>${t('Reason (the member will see it)')}<textarea name="note" maxlength="300"></textarea></label>`,
  save:async(f,id)=>{const i={...D.items[id],status:'rejected',hnote:f.get('note').trim()};await put('items',id,i);D.items[id]=i}},
 alerts:{t:()=>t('Alerts'),h:()=>{const al=alerts();return al.length?`<div class="list">${al.map(x=>`<a class="alert" href="#${x.go}" data-act="close">${esc(x.txt)}</a>`).join('')}</div>`:`<p class="mut">${t('Nothing needs attention.')}</p>`},noSave:1},
 settings:{t:()=>t('Settings'),h:()=>{const r=fam?.review||{};const adm=isAdmin();return`
  <h3>${t('Language')}</h3><select name="lang">${opt('en','English',lang==='en')}${opt('sw','Kiswahili',lang==='sw')}</select>
  <h3>${t('Colour')}</h3><div class="swatches">${THEMES.map(([k,c])=>`<label class="sw"><input type="radio" name="theme" value="${k}" ${(lsGet('uch-theme')||'teal')===k?'checked':''}><span style="background:${c}"></span></label>`).join('')}</div>
  <label>${t('Light or dark')}<select name="mode">${['auto','light','dark'].map(m=>opt(m,t(m==='auto'?'Follow the phone':m==='light'?'Light':'Dark'),(lsGet('uch-mode')||'auto')===m)).join('')}</select></label>
  <h3>${t('Reminders')}</h3><p class="mut">${notifyOK()?t('Reminders are on for this device.'):t('Reminders are off for this device.')}</p>${notifyOK()?'':`<button type="button" class="sm" data-act="notify">${t('Turn on reminders')}</button>`}
  ${adm?`<h3>${t('Family review routine')}</h3>
  <label>${t('How often')}<select name="freq" id="rFreq">${[['daily','Daily'],['weekly','Weekly'],['monthly','Monthly'],['quarterly','Quarterly (four times a year)']].map(([k,l])=>opt(k,t(l),(r.freq||'weekly')===k)).join('')}</select></label>
  <div class="rbox" data-f="quarterly" ${r.freq==='quarterly'?'':'hidden'}><label>${t('Month of each quarter')}<select name="qmonth">${[1,2,3].map(q=>opt(String(q),[1,2,3,4].map(i=>fmtD('2026-'+pad(q+(i-1)*3)+'-01',{month:'short'})).join(', '),String(r.qmonth||1)===String(q))).join('')}</select></label></div>
  <div class="rbox" data-f="weekly" ${(r.freq||'weekly')==='weekly'?'':'hidden'}><label>${t('Day of the week')}<select name="dow">${DOWS.map((d,k)=>opt(String(k),t(d),String(r.dow??6)===String(k))).join('')}</select></label></div>
  <div class="rbox" data-f="monthly quarterly" ${/month|quarter/.test(r.freq||'')?'':'hidden'}><label>${t('Date of the month')}<input type="number" name="dom" min="1" max="28" value="${r.dom||28}"></label></div>
  <label>${t('Time')}<input type="time" name="time" value="${esc(r.time||'19:00')}"></label>
  <h3>${t('Family')}</h3><label>${t('Family name')}<input name="family" value="${esc(fam.name)}"></label>
  <label>${t('Currency')}<select name="currency">${CURS.map(c=>opt(c,c,c===cur())).join('')}</select></label>
  <label>${t('Extra stock categories (separate with commas)')}<input name="stockCats" value="${esc((fam.stockCats||[]).join(', '))}" placeholder="${t('e.g. Farm inputs, Pet food')}"></label>
  ${headUser()&&actId===myMid?`<h3>${t('Assistant household head')}</h3><label>${t('Acts on your behalf in everything. Only you can change this.')}<select name="deputy">${opt('',t('None'))}${activeMembers().filter(m=>!m.head&&m.uid).map(m=>opt(m.id,m.name+' · '+posTxt(m),m.id===fam.deputyMid)).join('')}</select></label>`:''}`:''}
  ${headUser()&&actId===myMid?`<h3>${t('Delete family')}</h3><p class="mut">${t('Deletes this family: all members and their emails, plans, records, stock and the family chat. Everyone becomes free to join or create another family. This cannot be undone.')}</p><button type="button" class="sm danger" data-act="delfamily">${t('Delete family')}</button>`:''}
  <h3>${t('Your families')}</h3>${famListHtml()}${fams.length>1&&fid?`<div class="row" style="margin-top:8px"><button type="button" class="sm" data-act="fampw">${t('Change this family’s password')}</button></div>`:''}
  <h3>${t('Account')}</h3><p class="mut">${esc(user?.email||'')}</p><div class="row"><button type="button" class="sm" data-act="pwreset">${t('Change password')}</button><button type="button" class="sm" data-act="signout">${t('Sign out')}</button><button type="button" class="sm danger" data-act="delacct">${t('Delete my account')}</button></div>`},
  save:async f=>{lang=f.get('lang');lsSet('uch-lang',lang);lsSet('uch-theme',f.get('theme')||'teal');lsSet('uch-mode',f.get('mode'));applyLook();
   if(isAdmin()&&fam){const upd={name:(f.get('family')||fam.name).trim(),currency:f.get('currency'),review:{freq:f.get('freq'),dow:f.get('dow'),dom:+f.get('dom')||28,qmonth:+f.get('qmonth')||1,time:f.get('time')||'19:00'},stockCats:String(f.get('stockCats')||'').split(',').map(x=>x.trim()).filter(Boolean)};
    if(headUser()&&actId===myMid&&f.has('deputy')){const dm=f.get('deputy');upd.deputyMid=dm;upd.deputyUid=dm?D.members[dm]?.uid||'':''}
    const depChanged=headUser()&&upd.deputyMid!==undefined&&upd.deputyMid!==fam.deputyMid;
    await updateDoc(doc(db,'families',fid),upd);Object.assign(fam,upd);if(depChanged)await recomputeAll();lsSet('uch-revkey',null);scheduleReviews()}
   render()}},
 delacct:{t:()=>t('Delete my account'),h:()=>`<p>${t('This permanently deletes your Uchumika sign-in and removes you from all your families. Records you entered stay in each family’s history without your account. If you are the household head of a family, delete that family first.')}</p><label>${t('Your sign-in password')}<input type="password" name="pw" required autocomplete="current-password"></label>`,save:async f=>deleteAccount(f.get('pw')),ok:()=>t('Delete my account')},
 delfam:{t:()=>t('Delete family'),h:()=>`<p>${t('This permanently deletes the family')} <b>${esc(fam.name)}</b>: ${t('all members and their emails, budgets, goals, records, stock, reviews and the family chat. Each member’s sign-in stays, so they can join or create another family.')}</p><label>${t('Type the family name to confirm')}<input name="confirm" required autocomplete="off"></label>`,
  check:f=>String(f.get('confirm')).trim().toLowerCase()!==String(fam.name||'').trim().toLowerCase()?t('The name does not match.'):undefined,save:async()=>deleteFamily(),ok:()=>t('Delete family')},
 families:{t:()=>t('Your families'),noSave:true,h:()=>`<p class="mut">${t('One email can belong to several families. Each family keeps its own records and, when you have more than one, its own password.')}</p>`+famListHtml()},
 newfam:{t:()=>t('Create another family'),h:()=>`<p class="mut">${t('You will be the household head of the new family. Your other families are not affected.')}</p><label>${t('Family name')}<input name="family" required></label><label>${t('Your name')}<input name="name" required value="${esc(A()?.name||'')}"></label><label>${t('Your position')}<select name="pos">${POS.map(p=>opt(p,t(p),p===(A()?.pos||'Father'))).join('')}</select></label><label>${t('Currency')}<select name="currency">${CURS.map(c=>opt(c,c,c===cur())).join('')}</select></label>`,save:async f=>createFamily(f),ok:()=>t('Create family')},
 fampw:{t:()=>t('Change this family’s password'),h:()=>`<label>${t('Current family password')}<input type="password" name="old" required autocomplete="current-password"></label><label>${t('New family password (at least 6 characters)')}<input type="password" name="pw" required minlength="6" autocomplete="new-password"></label><label>${t('Repeat it')}<input type="password" name="pw2" required minlength="6" autocomplete="new-password"></label>`,
  check:f=>f.get('pw')!==f.get('pw2')?t('The two passwords do not match.'):undefined,save:async f=>{if(keys[fid]&&!await checkKey(keys[fid],f.get('old')))throw new Error(t('Wrong family password.'));await saveKey(fid,f.get('pw'));markOpen(fid)},ok:()=>t('Save')},
 confirm:{t:a=>a.t,h:a=>`<p>${esc(a.msg)}</p>`,save:async(f,a)=>a.run(),ok:a=>a.ok||t('Confirm')}
};
const indRow=(x,k)=>`<div class="indrow"><input type="hidden" name="ind_id" value="${esc(x.id||'')}"><input name="ind_name" maxlength="80" placeholder="${t('Indicator, e.g. Money saved')}" value="${esc(x.name)}"><select name="ind_type">${opt('number',t('Number'),x.type==='number'||!x.type)}${opt('text',t('Statement'),x.type==='text')}${opt('tick',t('Tick'),x.type==='tick')}</select><input name="ind_target" type="number" step="any" placeholder="${t('Target')}" value="${esc(x.target)}"><input name="ind_unit" maxlength="20" placeholder="${t('Unit')}" value="${esc(x.unit)}"></div>`;
const useRow=food=>`<div class="indrow"><select name="u_item">${opt('',t('Item'))}${food.map(s=>opt(s.id,s.name+' ('+fmtQ(s.qty,unitOf(s))+')')).join('')}</select><input name="u_qty" type="number" min="0" step="any" placeholder="${t('Amount')}">${unitSel('u_unit','g')}</div>`;
const logInput=a=>a.type==='number'?`<label>${t('Amount')}${a.unit?' ('+esc(a.unit)+')':''}<input type="number" name="val" step="any" required></label>`:a.type==='text'?`<label>${t('Statement')}<textarea name="text" maxlength="500"></textarea></label>`:`<label>${t('Done?')}<select name="done">${opt('1',t('Yes, done'))}${opt('0',t('No, not done'))}</select></label>`;
const buyLines=()=>opt('',t('Not in the plan'))+items('budget').filter(l=>l.month===month&&st(l)==='approved'&&l.dir!=='in'&&(l.group||'general')==='general'&&(l.scope!=='personal'||l.owner===actId||isAdmin())).map(l=>opt(l.id,itemTitle(l)+' · '+t('left')+' '+money(l.amt-lineSpent(l)),/food/i.test(l.cat)&&false)).join('');
const SOURCES=[['found','Already at home'],['gift','Gift'],['bought','Bought — record the cost'],['paidby','Paid by someone outside the family'],['insurance','Insurance']];
const srcOpts=(cat,def)=>SOURCES.filter(([k])=>k!=='insurance'||cat==='medicine').map(([k,l])=>opt(k,t(l),k===def)).join('');
const srcFields=(cat,def)=>`<label>${t('How did it come?')}<select name="src">${srcOpts(cat,def)}</select></label>
  <div class="srcbox" data-src="bought"><label>${t('Cost')} (${cur()})<input type="number" name="cost" min="0" step="any"></label><label>${t('Budget line')}<select name="line">${buyLines()}</select></label></div>
  <div class="srcbox" data-src="gift"><label>${t('Given by (optional)')}<input name="giver" maxlength="80"></label></div>
  <div class="srcbox" data-src="paidby"><label>${t('Who paid (name)')}<input name="payer" maxlength="80"></label><label>${t('Value, for the record (optional)')} (${cur()})<input type="number" name="pval" min="0" step="any"></label></div>
  <div class="srcbox" data-src="insurance"><label>${t('Insurance (name)')}<input name="insurer" maxlength="80" placeholder="${t('e.g. NHIF, Jubilee')}"></label><label>${t('Co-payment paid by the family (if any)')} (${cur()})<input type="number" name="copay" min="0" step="any"></label><label>${t('Budget line for the co-payment')}<select name="coline">${buyLines()}</select></label></div>`;
async function addFromSource(id,q,unit,f,name){const src=f.get('src')||'found';
  if(src==='bought')return buy(id,q,unit,+f.get('cost')||0,f.get('line'),name);
  if(src==='paidby'){const who=String(f.get('payer')||'').trim();if(!who)throw new Error(t('Write the name of the person who paid.'));const v=+f.get('pval')||0;return moveStock(id,q,unit,'paidby',who+(v?' · '+money(v):''))}
  if(src==='insurance'){const ins=String(f.get('insurer')||'').trim(),cp=+f.get('copay')||0;if(cp>0)return buy(id,q,unit,cp,f.get('coline'),name+' · '+t('Insurance')+(ins?' ('+ins+')':''),'insurance',ins);return moveStock(id,q,unit,'insurance',ins)}
  if(src==='gift')return moveStock(id,q,unit,'gift',String(f.get('giver')||'').trim());
  return moveStock(id,q,unit,'found','')}
async function buy(itemId,q,unit,cost,line,name,reason='bought',rnote){
  const l=D.items[line];const s={id:uid(),by:actId,for:actId,ts:Date.now(),dir:'out',date:today(),amt:cost,line:line||'',cat:l?l.cat:'Household items & repairs',catOther:'',personal:false,followed:!!l,reason:l?'':t('Stock purchase'),note:name,stock:{item:itemId,qty:q,unit,reason,note:rnote||name},status:'ok'};
  if(!isAdmin()&&cost>0&&(!l||cost>l.amt-lineSpent(l))){s.status='pending';await put('spend',s.id,s);toast(t('The purchase is above the budget, so it waits for the heads’ approval. Stock will be added when approved.'));return}
  if(cost>0)await put('spend',s.id,s);await moveStock(itemId,q,unit,reason,rnote??name)}
function openForm(kind,arg,extra={}){
  const F=FORMS[kind];const it=['budget','goal','activity','meal'].includes(kind)&&arg?D.items[arg]:kind==='stockitem'&&arg?D.stock[arg]:arg;
  curForm={kind,arg};
  $('#dlg').innerHTML=`<h2 id="dlgT">${esc(F.t(it))}</h2><form id="dlgF" novalidate>${F.h(it,extra)}<div class="err" id="dlgE"></div><div class="foot"><button type="button" data-act="close">${F.noSave?t('Close'):t('Cancel')}</button>${F.noSave?'':`<button class="pri" type="submit">${esc(F.ok?F.ok(it):t('Save'))}</button>`}</div></form>`;
  $('#ov').hidden=false;setTimeout(()=>$('#dlgF')?.querySelector('input:not([type=hidden]):not([readonly]),select,textarea')?.focus(),30);
  syncSrc();
  $('#dlgF').onsubmit=async e=>{e.preventDefault();const fm=e.target;
    if(!fm.checkValidity()){fm.reportValidity();return}
    const fd=new FormData(fm),err=F.check?.(fd);if(err){$('#dlgE').textContent=err;return}
    const b=fm.querySelector('[type=submit]');b.disabled=true;b.textContent=t('Saving…');
    try{await F.save(fd,it);closeForm();toast(t('Saved'));sched()}catch(x){$('#dlgE').textContent=authErr(x);b.disabled=false;b.textContent=t('Save')}};
}
function syncSrc(){const s=$('#dlgF [name=src]');document.querySelectorAll('#dlgF .srcbox').forEach(b=>b.hidden=!s||b.dataset.src!==s.value)}
function closeForm(){$('#ov').hidden=true;$('#dlg').innerHTML='';curForm=null}
$('#ov').addEventListener('click',e=>{if(e.target.id==='ov')closeForm()});
addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#ov').hidden)closeForm()});
let tT;function toast(m){const x=$('#toast');x.textContent=m;x.hidden=false;clearTimeout(tT);tT=setTimeout(()=>x.hidden=true,3600)}
const confirmDo=(ti,msg,run,ok)=>openForm('confirm',{t:ti,msg,run,ok});

/* ================= actions ================= */
document.addEventListener('click',async e=>{
  const b=e.target.closest('[data-act]');if(!b)return;const a=b.dataset.act,id=b.dataset.id;
  if(b.tagName==='A'&&a==='close'){closeForm();return}
  try{switch(a){
  case'close':closeForm();break;
  case'authview':authView=b.dataset.v;render();break;
  case'authview2':openForm('newfam');break;
  case'lang':lang=b.dataset.v;lsSet('uch-lang',lang);render();break;
  case'signout':closeForm();lsSet('uch-as',null);authView='signin';lockFid=null;famPicker=false;await signOut(auth);break;
  case'settings':openForm('settings');break;
  case'alerts':openForm('alerts');break;
  case'notify':await enableNotifications();if(curForm)closeForm();render();break;
  case'delfamily':closeForm();openForm('delfam');break;
  case'delacct':closeForm();openForm('delacct');break;
  case'joinfam':b.disabled=true;try{await joinFamily(invs.find(i=>i.id===id))}finally{b.disabled=false}break;
  case'pickfam':await switchFamily(id);break;
  case'families':openForm('families');break;
  case'families2':lockFid=null;famPicker=true;render();break;
  case'newfam':closeForm();openForm('newfam');break;
  case'fampw':closeForm();openForm('fampw');break;
  case'lockforgot':lockMode='forgot';render();break;
  case'lockback':lockMode=keys[lockFid]?'enter':'set';render();break;
  case'pwreset':await sendPasswordResetEmail(auth,user.email);closeForm();toast(t('Check your email for a password change link.'));break;
  case'form':openForm(b.dataset.f,b.dataset.f==='cook'?(b.dataset.d||null):id||null,{g:b.dataset.g,parent:b.dataset.parent,goal:b.dataset.goal,cat:b.dataset.cat});break;
  case'edit':openForm(D.items[id].kind,id);break;
  case'approve':{const i={...D.items[id],status:'approved',hnote:''};await put('items',id,i);D.items[id]=i;toast(t('Approved'));break}
  case'reject':openForm('reject',id);break;
  case'aud':openForm('aud',id);break;
  case'spendok':{const s={...D.spend[id],status:'ok',approvedBy:actId};await put('spend',id,s);if(s.stock)await moveStock(s.stock.item,s.stock.qty,s.stock.unit,s.stock.reason||'bought',s.stock.note??s.note);toast(t('Approved'));break}
  case'spendno':await put('spend',id,{...D.spend[id],status:'rejected'});break;
  case'reqbought':await put('requests',id,{...D.requests[id],status:'bought'});break;
  case'reqdecline':await put('requests',id,{...D.requests[id],status:'declined'});break;
  case'traccept':await put('transfers',id,{...D.transfers[id],status:'accepted'});toast(t('You are now covering this task.'));break;
  case'trdecline':await put('transfers',id,{...D.transfers[id],status:'declined'});break;
  case'invite':{b.disabled=true;const r=await invite(D.members[id]);if(r!=='existing')toast(t('Invitation sent to')+' '+D.members[id].email);break}
  case'delitem':confirmDo(t('Delete this item?'),t('It will be removed for everyone.'),()=>del('items',id),t('Delete'));break;
  case'delrec':confirmDo(t('Delete this entry?'),t('This cannot be undone.'),()=>del(b.dataset.c,id),t('Delete'));break;
  case'delmember':confirmDo(t('Remove')+' '+nm(id)+'?',t('Their access ends immediately. Their past entries stay in the records.'),async()=>{needNet();const m=D.members[id];if(m?.uid){await hdel(doc(db,'users',m.uid,'fams',fid));await hdel(doc(db,'users',m.uid)).catch(()=>{})}if(m?.email)await hdel(doc(db,'invites',invId(fid,m.email))).catch(()=>{});if(fam.deputyMid===id&&headUser())await updateDoc(doc(db,'families',fid),{deputyMid:'',deputyUid:''});await del('members',id);delete D.members[id];await recomputeAll()},t('Remove'));break;
  case'execute':confirmDo(t('Start execution for')+' '+monLabel(month)+'?',t('Members can now record against the plan. Pending items stay pending until you approve them one by one.'),()=>setDoc(fref('phases',month),{state:'execution',at:Date.now()}),t('Start'));break;
  case'reopen':confirmDo(t('Back to planning for')+' '+monLabel(month)+'?',t('Approved items stay approved.'),()=>setDoc(fref('phases',month),{state:'planning',at:Date.now()}),t('Confirm'));break;
  case'viewas':lsSet('uch-as',id);location.hash='home';render();break;
  case'unswitch':lsSet('uch-as',null);render();break;
  case'scope':ui.scope=b.dataset.k;render();break;
  case'gf':ui.gf=b.dataset.k;render();break;
  case'achper':ui.achPer=b.dataset.k;render();break;
  case'achnav':ui.achDate=+b.dataset.n?shiftPeriod(ui.achPer,ui.achDate,+b.dataset.n):today();render();break;
  case'reppart':ui.repPart=b.dataset.k;render();break;
  case'stockcat':ui.stockCat=b.dataset.k;render();break;
  case'room':ui.room=b.dataset.k;render();break;
  case'emoji':{const i=$('#chatIn');if(i){i.value+=b.dataset.e;i.focus()}break}
  case'delmsg':await deleteDoc(fref('chats',id));break;
  case'mweek':{const R=range('month',month);const wk=ui.mealWeek||(inter([today(),today()],R)?isoWeek(today()):isoWeek(R[0]));ui.mealWeek=isoWeek(addDays(weekStart(wk),7*+b.dataset.n));render();break}
  case'addind':$('#inds').insertAdjacentHTML('beforeend',indRow({},0));break;
  case'adduse':$('#useRows').insertAdjacentHTML('beforeend',useRow(Object.values(D.stock).filter(s=>s.cat==='food')));break;
  }}catch(x){b.disabled=false;toast(authErr(x))}
});
document.addEventListener('change',e=>{
  const el=e.target,f=el.closest('#dlgF');
  if(el.dataset.actChange==='achwho'){ui.achWho=el.value;el.blur();render();return}
  if(el.dataset.actChange==='repwho'){ui.repWho=el.value;el.blur();render();return}
  if(!f)return;
  if(el.dataset.other){const box=f.querySelector(`.otherbox[data-for="${el.name}"]`);if(box)box.hidden=!isOther(el.value)}
  if(el.name==='unit'||el.name==='cat'){const box=f.querySelector(`.otherbox[data-for="${el.name}"]`);if(box&&!el.dataset.other)box.hidden=!(el.value==='Other'||el.value==='other')}
  if(el.name==='pos'){const ac=defAccess(el.value);f.querySelectorAll('[name=access]').forEach(c=>c.checked=!!ac[c.value])}
  if(el.dataset.toggle==='ownerbox'){const b=f.querySelector('.ownerbox');if(b)b.hidden=el.value!=='personal'}
  if(el.dataset.toggleInactive){f.querySelector('.actbox').hidden=el.value==='1'}
  if(el.dataset.toggleCat){f.querySelectorAll('.catbox').forEach(b=>b.hidden=!b.dataset.cats.split(' ').includes(el.value));const sr=f.querySelector('[name=src]');if(sr){const v=sr.value;sr.innerHTML=srcOpts(el.value,v==='insurance'&&el.value!=='medicine'?'found':v);syncSrc()}}
  if(el.name==='src')syncSrc();
  if(el.id==='aFreq'){f.querySelectorAll('.fbox').forEach(b=>b.hidden=!b.dataset.f.split(' ').includes(el.value))}
  if(el.id==='rFreq'){f.querySelectorAll('.rbox').forEach(b=>b.hidden=!b.dataset.f.split(' ').includes(el.value))}
  if(el.id==='gLevel'||el.id==='gStart'){const lv=f.querySelector('#gLevel').value,s=f.querySelector('#gStart').value;if(s)f.querySelector('#gEnd').value=periodEnd(lv,s)}
  if(el.id==='aGoal'){const g=D.items[el.value];const ind=f.querySelector('[name=ind]');if(g&&ind)ind.innerHTML=opt('',t('None'))+(g.indicators||[]).filter(x=>x.name).map(x=>opt(x.id,x.name)).join('');if(g){f.querySelector('[name=end]').value=g.end;if(f.querySelector('[name=start]').value<g.start)f.querySelector('[name=start]').value=g.start}}
  if(el.dataset.actChange==='logact'){const a=D.items[el.value];if(a)f.querySelector('#logInput').innerHTML=logInput(a)}
});
document.addEventListener('submit',async e=>{
  const id=e.target.id;
  if(id==='chatF'){e.preventDefault();const i=$('#chatIn'),text=i.value.trim();if(!text)return;i.value='';
    const room=ui.room,o={id:uid(),room,by:myMid,text:text.slice(0,1000),ts:Date.now(),readers:room==='family'?[]:room.split('__')};
    try{await setDoc(fref('chats',o.id),o)}catch(x){toast(authErr(x));i.value=text}return}
  if(id==='lockF'){e.preventDefault();const f=new FormData(e.target),btn=e.target.querySelector('button[type=submit]');btn.disabled=true;
    try{await lockSubmit(f)}catch(x){const er=$('#lockE');if(er)er.textContent=authErr(x)}finally{if(btn.isConnected)btn.disabled=false}return}
  if(!['signinF','createF','resetF'].includes(id))return;e.preventDefault();
  const f=new FormData(e.target),btn=e.target.querySelector('button[type=submit]'),err=$('#authE');btn.disabled=true;err.textContent='';
  try{if(id==='signinF'){justSigned=true;await signInWithEmailAndPassword(auth,f.get('email').trim(),f.get('pw'))}
    else if(id==='resetF'){await sendPasswordResetEmail(auth,f.get('email').trim());err.textContent=t('If that email has an account, a reset link is on its way.')}
    else await createFamily(f)}catch(x){justSigned=false;err.textContent=authErr(x)}finally{btn.disabled=false}
});

if('serviceWorker' in navigator&&location.protocol==='https:'&&!/localhost/.test(location.hostname))navigator.serviceWorker.register('sw.js').catch(()=>{});
applyLook();render();
