// Uchumika Family App — version 2
// Firebase Authentication + Cloud Firestore, bundled for Android (Capacitor) and the web.
import { initializeApp, deleteApp } from 'firebase/app';
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword,
  sendPasswordResetEmail, signOut, browserLocalPersistence, setPersistence, EmailAuthProvider, reauthenticateWithCredential, deleteUser } from 'firebase/auth';
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, doc, collection, query, where,
  onSnapshot, setDoc as hset, updateDoc as hupd, deleteDoc as hdel, getDoc, getDocs, getDocFromCache, getDocsFromCache, writeBatch } from 'firebase/firestore';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { firebaseConfig } from './firebase-config.js';
import { SW } from './i18n.js';
import { HELP } from './help.js';
import { RULES } from './rules.js';
import { initInsights, analyze, memberInsights, makePdf, presetRange } from './insights.js';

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
const POS=['Father','Mother','Child','Grandparent','Other relative','Family friend','Neighbor','House help / Cook'];
const posIdx=p=>{const i=POS.indexOf(p);return i>=0?i:/child$/i.test(p||'')?2.5:99};
const posTxt=m=>m?(/^Other|friend|Neighbor/.test(m.pos)&&m.posOther?t(m.pos)+' ('+m.posOther+')':t(m.pos)):'';
const SECS=[['budget','Budget & spending'],['giving','Giving & contributions'],['goals','Goals & activities'],['meals','Meal plan'],['stock','Home stock'],['reports','Family reports'],['chat','Chat']];
// which space each member gets in each tab: none, family, personal or both (house help get private personal spaces)
const SPACEN={budget:'Budget',giving:'Giving',goals:'Goals',meals:'Meals',stock:'Stock'};
const defSpaces=p=>p==='House help / Cook'?{budget:'personal',giving:'personal',goals:'personal',meals:'both',stock:'both'}:(p==='Family friend'||p==='Neighbor')?{budget:'none',giving:'none',goals:'both',meals:'none',stock:'none'}:{budget:'both',giving:'both',goals:'both',meals:'both',stock:'both'};
const spaceOfM=(m,k)=>{const f=!!m.access?.[k],pp=m.pspace?!!m.pspace[k]:f;return f&&pp?'both':f?'family':pp?'personal':'none'};
const spTxt={none:'No access',family:'Family space',personal:'Personal space',both:'Both spaces'};
const defAccess=p=>p==='House help / Cook'?{meals:true,stock:true,chat:true}:(p==='Family friend'||p==='Neighbor')?{goals:true,chat:true}:{budget:true,giving:true,goals:true,meals:true,stock:true,reports:true,chat:true};
const ALLOW='Allowance to a family member';
const OUTC=[['Food & groceries','Need'],['Rent & housing','Need'],['Building & mortgage','Need'],['Transport','Need'],['Fuel & vehicle running','Need'],['Utilities (power, water, gas)','Need'],['Airtime & internet','Need'],['School fees','Need'],['School transport','Need'],['School items & uniforms','Need'],['Health & medicine','Need'],['Health insurance','Need'],['House help wages','Need'],['Childcare','Need'],['Personal care & toiletries','Need'],['Household items & repairs','Need'],['Support to relatives','Need'],[ALLOW,'Need'],['Debt repayment','Need'],['Taxes & levies','Need'],
 ['Clothing','Want'],['Leisure & eating out','Want'],['Gifts & celebrations','Want'],['TV & subscriptions','Want'],['Travel & holidays','Want'],['Furniture & appliances','Want'],['Hobbies & sports','Want'],
 ['Savings','Saving'],['Emergency fund','Saving'],['Investment','Saving'],['SACCO / VICOBA / group savings','Saving'],['Pension & retirement','Saving'],["Children's education fund",'Saving'],['Other','Want']];
const PRI=Object.fromEntries(OUTC);
const INC=['Salary','Business income','Consulting','Farm income','Livestock & produce sales','Rent income','Allowances & bonuses','Casual work & side jobs','Own earnings','Pension','Interest & dividends','SACCO / VICOBA payout','Remittances from relatives','Gifts & support','Sale of assets','Loan received','Repayment from others','Other income'];
const TYPES=[['Need','Need'],['Want','Want'],['Saving','Saving']];
const priOf=l=>l.pri||PRI[l.cat]||'Want';
const SAVC=OUTC.filter(x=>x[1]==='Saving').map(x=>x[0]),SPENDC=OUTC.filter(x=>x[1]!=='Saving').map(x=>x[0]);
const isSav=l=>l&&l.dir!=='in'&&(l.group||'general')!=='giving'&&priOf(l)==='Saving';
const laterMonths=m=>{const out=[];let [y,mm]=m.split('-').map(Number);for(mm++;mm<=12;mm++)out.push(y+'-'+String(mm).padStart(2,'0'));return out};
const GIVC=['Tithe','Offering','Church contributions','Weddings','Send-offs','Funerals','Other social contributions','Contingencies','Other'];
const SLOTS=['Breakfast','Lunch','Dinner','Snack','Other'];
const DOWS=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
const MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
const REMS=[['1d','1 day before',864e5],['12h','12 hours before',432e5],['1h','1 hour before',36e5]];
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
const COLS=['members','items','phases','spend','logs','transfers','cook','stock','moves','requests','reviews','debts'];
const GUARDED=['items','spend','logs','transfers','cook','stock','moves','requests','reviews','debts'];
const D={chats:{}};COLS.forEach(c=>D[c]={});
/* Private personal space: records a person keeps for themself live in families/{fid}/priv, readable only by them
   (not even by the heads). SH = shared records, PV = my private records; D = both merged. */
let rulesOld=false;
const SH={},PV={};COLS.forEach(c=>{SH[c]={};PV[c]={}});let privOK=false;
const mergeD=c=>{D[c]={...SH[c],...PV[c]};if(typeof resetAv==='function')resetAv()};
let user=null,link=null,fam=null,fid=null,myMid=null,actId=null,ready=false,failMsg='',unsubs=[],authView='signin';
const VIEWS=['home','approvals','budget','giving','goals','meals','stock','achievements','reports','chat','family'];
let tab=VIEWS.includes(location.hash.slice(1))?location.hash.slice(1):'home';
let month=today().slice(0,7);
let ui={ins:{p:'month',whose:'',type:'all',cat:'all',unplanned:false,from:'',to:''},scope:'family',gf:'all',achPer:'month',achDate:today(),achWho:'me',mealWeek:null,stockCat:'food',repPart:'personal',repWho:'',room:'family'};
const cur=()=>fam?.currency||'TZS';
const money=n=>{const c=cur(),dd=['TZS','UGX','KES','RWF'].includes(c)?0:2;const v=Number(n||0);return(v<0?'−':'')+c+' '+Math.abs(v).toLocaleString('en-US',{minimumFractionDigits:dd,maximumFractionDigits:dd})};
const fref=(...p)=>doc(db,'families',fid,...p);

/* ================= identity & permissions ================= */
const members=()=>Object.values(D.members).sort((a,b)=>posIdx(a.pos)-posIdx(b.pos)||String(a.name).localeCompare(b.name));
const activeMembers=()=>members().filter(m=>!m.inactive);
const adminUser=()=>!!(user&&fam&&(fam.headUid===user.uid||(fam.deputyUid&&fam.deputyUid===user.uid)));
const headUser=()=>!!(user&&fam&&fam.headUid===user.uid);
const adminMids=()=>uniq([fam?.headMid,fam?.deputyMid]);
const isAdminMid=id=>adminMids().includes(id);
function resolveAct(){const ov=adminUser()?lsGet('uch-as'):null;actId=(ov&&D.members[ov])?ov:myMid}
const A=()=>D.members[actId];
const isAdmin=()=>adminUser()&&actId===myMid;
const acc=s=>isAdmin()||!!A()?.access?.[s];
// Spaces: the household head decides, for each member and tab, whether they get the family space, a personal space or both.
const SPACE_TABS=['budget','giving','goals','meals','stock'];
const famSp=k=>isAdmin()||!!A()?.access?.[k];
const perSp=k=>{if(isAdmin())return true;const a=A();if(!a)return false;return a.pspace?!!a.pspace[k]:(k==='goals'||!!a.access?.[k])};
const anySp=k=>famSp(k)||perSp(k);
const scopeFor=k=>!famSp(k)?'personal':!perSp(k)?'family':ui.scope;
// a personal record is private (only its owner sees it) when I keep it for myself
const privFor=owner=>privOK&&!!owner&&owner===myMid&&actId===myMid;
const nm=id=>D.members[id]?.name||t('Someone');
const st=i=>i.status||'pending';
const audOf=i=>i.aud||'all';
const secOf=i=>i.kind==='move'?'budget':i.kind==='budget'?(i.group==='giving'?'giving':'budget'):i.kind==='meal'?'meals':'goals';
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
    if(o.kind==='list')return uniq(members().map(m=>m.id)).sort();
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
  else if(col==='debts'){const l=o.line&&D.items[o.line];add(o.scope==='personal'?[o.owner]:l?readersFor('items',l):secMembers('budget'))}
  return[...R].sort()}
const put=(col,id,o)=>{o=clean(o);const old=D[col][id];if(old&&!!old.priv!==!!o.priv){if(old.priv){delete PV[col][id];deleteDoc(fref('priv',id))}else deleteDoc(fref(col,id)).catch(()=>{})}
  if(o.priv){delete o.readers;o.col=col;o.owner=myMid;PV[col][id]={...o,id};mergeD(col);return setDoc(fref('priv',id),o)}
  if(GUARDED.includes(col))o.readers=readersFor(col,o);return setDoc(fref(col,id),o)};
const del=(col,id)=>{if(D[col][id]?.priv){delete PV[col][id];mergeD(col);return deleteDoc(fref('priv',id))}return deleteDoc(fref(col,id))};
// child records (spending, logs, stock moves, debts) follow their parent's privacy
const privOf=o=>!!o?.priv;
async function recomputeAll(){
  if(!adminUser())return;let b=writeBatch(db),n=0;
  for(const c of GUARDED)for(const o of Object.values(SH[c])){const r=readersFor(c,o);if(JSON.stringify(r)!==JSON.stringify(o.readers||[])){b.update(fref(c,o.id),{readers:r});if(++n%450===0){await soft(b.commit());b=writeBatch(db)}}}
  if(n%450)await soft(b.commit())}

/* ================= goals & activities logic ================= */
function effResp(a,d){let r=[...(a.resp||[])];
  Object.values(D.transfers).filter(x=>x.act===a.id&&x.status==='accepted'&&x.start<=d&&d<=x.end).forEach(x=>{r=r.map(m=>m===x.from?x.to:m)});return uniq(r)}
function expected(a,d){if(d<a.start||d>a.end)return false;const day=+d.slice(8,10);
  const ds=a.days?.length?a.days:[0],dt=a.dates?.length?a.dates:[1];
  switch(a.freq){case'daily':return true;case'weekly':case'weekdays':return ds.map(Number).includes(dowIdx(d));
    case'monthly':case'monthdates':return dt.map(Number).includes(day);case'yearly':return(a.months||[]).map(Number).includes(+d.slice(5,7))&&dt.map(Number).includes(day);default:return false}}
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
const schedTxt=a=>{const tm=a.time?' · '+a.time:'';
  if(a.freq==='once')return t('Once')+' · '+fmtD(a.start)+tm;if(a.freq==='daily')return t('Every day')+tm;
  if(a.freq==='weekly'||a.freq==='weekdays')return t('Every week')+': '+(a.days?.length?a.days:[0]).map(x=>t(DOWS[+x]).slice(0,3)).join(', ')+tm;
  if(a.freq==='monthly'||a.freq==='monthdates')return t('Every month')+': '+(a.dates?.length?a.dates:[1]).join(', ')+tm;
  if(a.freq==='yearly')return t('Every year')+': '+(a.months||[]).map(m=>t(MONTHS[m-1]).slice(0,3)).join(', ')+' · '+(a.dates||[]).join(', ')+tm;return''};
/* ---- repeat fields shared by goals and activities ---- */
const normFreq=f=>f==='weekdays'?'weekly':f==='monthdates'?'monthly':['daily','weekly','monthly','yearly'].includes(f)?f:'daily';
function schedFields(v,kind){const act=kind==='activity',rep=act?(v.freq&&v.freq!=='once'):!!v.rep,fq=normFreq(v.freq);
  return`<label class="chk"><input type="checkbox" name="rep" value="1" id="repBox" ${rep?'checked':''}> ${t('Repeats')}</label>
  <div class="repbox" ${rep?'':'hidden'}>
   <label>${t('How often')}<select name="freq" id="aFreq">${[['daily','Every day'],['weekly','Every week'],['monthly','Every month'],['yearly','Every year']].map(([k,l])=>opt(k,t(l),k===fq)).join('')}</select></label>
   <div class="fbox" data-f="weekly" ${fq==='weekly'?'':'hidden'}><label>${t('On which day(s)')}</label>${checks('days',DOWS.map((d,k)=>[k,t(d)]),(v.days||[]).map(String))}</div>
   <div class="fbox" data-f="yearly" ${fq==='yearly'?'':'hidden'}><label>${t('In which month(s)')}</label>${checks('months',MONTHS.map((m,k)=>[k+1,t(m)]),(v.months||[]).map(String))}</div>
   <div class="fbox dgrid" data-f="monthly yearly" ${/monthly|yearly/.test(fq)?'':'hidden'}><label>${t('On which date(s)')}</label>${checks('dates',[...Array(31)].map((_,k)=>[k+1,String(k+1)]),(v.dates||[]).map(String))}</div>
   ${act?`<div class="two"><label>${t('From')}<input type="date" name="start" value="${esc(v.start)}"></label><label>${t('Until')}<input type="date" name="end" value="${esc(v.end)}"></label></div>`:''}
  </div>
  ${act?`<div class="oncebox" ${rep?'hidden':''}><label>${t('Date')}<input type="date" name="onDate" value="${esc(v.start)}"></label></div>`:''}
  <div class="${act?'':'repbox'}" ${!act&&!rep?'hidden':''}><label>${t('Time')}<input type="time" name="time" value="${esc(v.time||'08:00')}"></label>
  <label>${t('Reminders')}</label>${checks('rem',REMS.map(r=>[r[0],t(r[1])]),v.rem||['1d','12h','1h'])}</div>`}
function readSched(f,kind){const act=kind==='activity',rep=f.get('rep')==='1',o={time:f.get('time')||'',rem:f.getAll('rem')};
  if(!rep){if(act){const d=f.get('onDate');if(!d)throw new Error(t('Choose the date.'));return{...o,freq:'once',start:d,end:d,days:[],dates:[],months:[]}}
    return{rep:false,freq:'',days:[],dates:[],months:[],time:'',rem:[]}}
  const fq=f.get('freq');Object.assign(o,{freq:fq,days:fq==='weekly'?f.getAll('days').map(Number):[],dates:/monthly|yearly/.test(fq)?f.getAll('dates').map(Number):[],months:fq==='yearly'?f.getAll('months').map(Number):[]});
  if(fq==='weekly'&&!o.days.length)throw new Error(t('Choose the day(s) of the week.'));if(/monthly|yearly/.test(fq)&&!o.dates.length)throw new Error(t('Choose the date(s).'));if(fq==='yearly'&&!o.months.length)throw new Error(t('Choose the month(s).'));
  if(act){o.start=f.get('start');o.end=f.get('end');if(!o.start||!o.end)throw new Error(t('Choose the start and end dates.'))}else o.rep=true;return o}
/* ---- upcoming activities, reminders, home-screen / desktop display ---- */
const occAt=(x,d)=>{const[h,m]=(x.time||'08:00').split(':').map(Number);const z=pd(d);z.setHours(h||0,m||0,0,0);return+z};
function upcoming(days=45){const now=Date.now(),td=today(),out=[];
  const acts=items('activity').filter(a=>st(a)==='approved'&&a.end>=td),gs=items('goal').filter(g=>st(g)==='approved'&&g.rep&&g.end>=td&&(g.who||[]).includes(actId));
  for(let k=0;k<=days;k++){const d=addDays(td,k);
    acts.forEach(a=>{const on=a.freq==='once'?(d===a.start||(k===0&&a.start<d&&d<=a.end)):expected(a,d);if(!on||!effResp(a,d).includes(actId))return;
      if(actLogs(a).some(l=>(a.freq==='once'||l.date===d)&&l.for===actId&&logDone(l)))return;out.push({id:a.id,d,at:occAt(a,d),title:a.title,time:a.time||'',rem:a.rem||['1d','12h','1h']})});
    gs.forEach(g=>{if(d<g.start||!expected(g,d))return;out.push({id:g.id,d,at:occAt(g,d),title:g.title,time:g.time||'',rem:g.rem||[]})})}
  return out.filter(e=>e.at>=now||e.d===td).sort((a,b)=>a.at-b.at)}
function next3(){const seen=new Set(),r=[];for(const e of upcoming()){if(seen.has(e.id))continue;seen.add(e.id);r.push(e);if(r.length===3)break}return r}
const whenTxt=e=>(e.d===today()?t('Today'):e.d===addDays(today(),1)?t('Tomorrow'):fmtD(e.d,{weekday:'short',day:'numeric',month:'short'}))+(e.time?' · '+e.time:'');
const whenAbs=e=>fmtD(e.d,{weekday:'short',day:'numeric',month:'short'})+(e.time?' · '+e.time:'');
const WidgetBridge=registerPlugin('UchumikaWidget');
let deskKey='',deskT=0;
function deskSync(){clearTimeout(deskT);deskT=setTimeout(async()=>{if(!A()||!ready)return;
  const n3=next3(),rems=upcoming(14).flatMap(e=>(e.rem||[]).map(r=>{const R0=REMS.find(x=>x[0]===r);return R0?{at:e.at-R0[2],title:e.title,body:t(R0[1])+' · '+whenTxt(e)}:null}).filter(Boolean)).filter(x=>x.at>Date.now()).sort((a,b)=>a.at-b.at).slice(0,60);
  const key=JSON.stringify([fid,today(),fam?.review,n3.map(e=>[e.id,e.at,e.title]),rems.map(r=>[r.at,r.title]),notifyOK(),lang]);if(key===deskKey)return;deskKey=key;
  const items3=n3.map(e=>({title:e.title,when:whenAbs(e),at:e.at}));
  try{if(Capacitor.getPlatform()==='android')await WidgetBridge.setItems({items:JSON.stringify(items3),title:t('Next activities')+(fam?.name?' · '+fam.name:''),empty:t('Nothing coming up')})}catch(e){}
  try{if(Capacitor.isNativePlatform()&&notifyOK()){const pend=await LocalNotifications.getPending();const old=(pend.notifications||[]).filter(n=>n.id>=700000&&n.id<700100);if(old.length)await LocalNotifications.cancel({notifications:old.map(n=>({id:n.id}))});
    if(rems.length)await LocalNotifications.schedule({notifications:rems.map((r,i)=>({id:700000+i,title:r.title,body:r.body,schedule:{at:new Date(r.at),allowWhileIdle:true}}))})}}catch(e){}
  const labels={title:t('Next activities'),empty:t('Nothing coming up'),open:t('Open Uchumika Family App'),alerts:t('Turn on alerts'),widget:t('Show on desktop'),startup:t('Start with Windows'),quit:t('Quit'),family:fam?.name||''};
  try{if(window.uchumikaDesk)window.uchumikaDesk.update({next:items3,reminders:rems,labels})}catch(e){}
  if(DESK){const rv=fam?.review?.freq?nextReviewDates(6).flatMap(d=>[{at:+d-36e5,title:'Uchumika Family App',body:t('Family review meeting in one hour')},{at:+d,title:'Uchumika Family App',body:t('Family review meeting now')+' — '+fmtRev(d)}]).filter(x=>x.at>Date.now()):[];
    deskPost('/api/desk',{next:n3.map(e=>({title:e.title,when:whenTxt(e),day:e.d,at:e.at})),reminders:notifyOK()?rems.concat(rv).sort((a,b)=>a.at-b.at):[],labels,lang,ts:Date.now()})}
 },600)}
setInterval(()=>{deskKey='';deskSync()},15*60e3);

/* ================= money logic ================= */
function lineSpent(l){return sum(Object.values(D.spend).filter(s=>(s.line===l.id||(s.pline&&s.pline===l.id))&&s.status!=='pending'&&s.status!=='rejected'&&!s.ext),s=>s.amt)}
function spendVisible(){const a=A();return Object.values(D.spend).filter(s=>{if(isAdmin()||s.by===a?.id||s.for===a?.id)return true;if(s.line){const l=D.items[s.line];return l?canSee(l):false}return acc('budget')})}
const counted=s=>s.status!=='pending'&&s.status!=='rejected'&&!s.ext;
/* debts: loans and unpaid services, paid back in parts until settled */
const debtPaid=d=>sum(d.payments||[],x=>x.amt),debtLeft=d=>Math.max(0,(Number(d.amt)||0)-debtPaid(d));
const dirOf=d=>d.dir==='in'?'in':'out';
const debtsFor=(scope,who,dir='out')=>Object.values(D.debts).filter(d=>dirOf(d)===dir&&(scope==='family'?d.scope!=='personal':d.scope==='personal'&&d.owner===who));
const DEBTK={internal:'Borrowed from another budget item',loan:'Item paid for us on loan',money:'Money borrowed',service:'Unpaid work or service',old:'Old debt',lent:'Money we lent',spentfor:'We paid for them — they will pay back',oldin:'Old money owed to us'};
// names of people outside the family already in the records, so they can be picked instead of typed again
function peopleNames(){const n=[];Object.values(D.debts).forEach(d=>n.push(d.creditor));Object.values(D.spend).forEach(s=>{n.push(s.ext?.name,s.loan?.name,s.forOther?.name);(s.meal?.guests||[]).forEach(g=>n.push(g.name))});Object.values(D.logs).forEach(l=>n.push(l.helper));
  return uniq(n.map(x=>String(x||'').trim())).sort((a,b)=>a.localeCompare(b))}
const peopleList=()=>`<datalist id="people">${peopleNames().map(x=>`<option value="${esc(x)}">`).join('')}</datalist>`;
/* lists with "Other": members can add (+) or remove (−) items; family changes need the household head's approval */
const LISTS={out:SPENDC,sav:SAVC,in:INC,giv:GIVC,slot:SLOTS,unit:UNITS,pos:POS};
const LISTN={out:'Spending categories',sav:'Saving categories',in:'Income categories',giv:'Giving categories',slot:'Meals',unit:'Units',pos:'Member titles'};
function listOf(k,scope,keep){const base=LISTS[k];
  const ch=Object.values(D.items).filter(i=>i.kind==='list'&&i.list===k&&(i.scope!=='personal'?(st(i)==='approved'||(i.op==='add'&&st(i)==='pending'&&i.by===actId)):scope==='personal'&&i.owner===actId));
  const rm=new Set(ch.filter(x=>x.op==='remove').map(x=>x.name)),adds=ch.filter(x=>x.op==='add').map(x=>x.name);
  const oth=base.filter(isOther),main=uniq([...base.filter(x=>!isOther(x)),...adds]).filter(x=>!rm.has(x)||x===keep);
  if(keep&&!main.includes(keep)&&!oth.includes(keep))main.push(keep);return[...main,...oth]}

/* ================= stock logic ================= */
const stockCats=()=>[...STOCK_CATS.slice(0,-1),...(fam?.stockCats||[]).map(c=>['c_'+c.toLowerCase().replace(/[^a-z0-9]+/g,'-'),c]),STOCK_CATS.at(-1)];
const catName=k=>t((stockCats().find(c=>c[0]===k)||[,k])[1]);
const stockVisible=(sc='family',who)=>Object.values(D.stock).filter(s=>sc==='personal'?s.scope==='personal'&&s.owner===(who||actId):s.scope!=='personal'&&(isAdmin()||acc('stock')||s.owner===actId||(s.alertTo||[]).includes(actId)));
const allStockMine=()=>[...stockVisible(),...stockVisible('personal')];
const unitOf=s=>s.unit==='Other'?(s.unitOther||''):s.unit;
const low=s=>Number(s.threshold)>0&&Number(s.qty)<=Number(s.threshold);
const daysTo=d=>Math.round((pd(d)-pd(today()))/864e5);
const expiring=s=>s.expiry&&daysTo(s.expiry)<=30;
const fmtQ=(q,u)=>(Math.round(Number(q||0)*100)/100).toLocaleString('en-US')+' '+(u||'');

/* ================= alerts ================= */
function alerts(){
  if(!A())return[];const out=[],me=actId,adm=isAdmin();
  allStockMine().forEach(s=>{const mineAlert=adm||(s.alertTo||[]).includes(me)||(s.scope==='personal'&&s.owner===me);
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
// Windows app: the local Uchumika program shows the desktop panel, the tray icon and Windows notifications
const DESK=!Capacitor.isNativePlatform()&&/(^|[?&])desktop=1/.test(location.search)&&/^(localhost|127\.0\.0\.1)$/.test(location.hostname);
const deskPost=(p,body)=>fetch(p,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body||{})}).catch(()=>{});
async function enableNotifications(){if(DESK){lsSet('uch-notify','1');deskPost('/api/notify',{title:'Uchumika Family App',body:t('Reminders are on')});toast(t('Reminders are on'));deskKey='';deskSync();checkNotify();return}try{const p=await LocalNotifications.requestPermissions();if(p.display==='granted'){lsSet('uch-notify','1');toast(t('Reminders are on'));scheduleReviews();checkNotify()}else toast(t('Notifications were not allowed on this device'))}catch(e){toast(t('Notifications are not available here'))}}
let notifyBusy=false;
async function checkNotify(){if(!notifyOK()||notifyBusy||!ready||!A())return;notifyBusy=true;
  try{const sent=JSON.parse(lsGet('uch-sent')||'{}');const now=Date.now();const list=alerts().filter(a=>/^(low|exp|tr)-/.test(a.k)&&!sent[a.k]);
    if(list.length&&DESK){list.slice(0,5).forEach(a=>deskPost('/api/notify',{title:'Uchumika Family App',body:a.txt}));list.forEach(a=>sent[a.k]=now);lsSet('uch-sent',JSON.stringify(sent))}else if(list.length){await LocalNotifications.schedule({notifications:list.slice(0,5).map((a,i)=>({id:(now%100000)*10+i,title:'Uchumika Family App',body:a.txt}))});list.forEach(a=>sent[a.k]=now);lsSet('uch-sent',JSON.stringify(sent))}}catch(e){}finally{notifyBusy=false}}
async function scheduleReviews(){if(DESK){deskKey='';deskSync();return}if(!notifyOK()||!fam?.review?.freq)return;const key=JSON.stringify(fam.review);if(lsGet('uch-revkey')===key)return;
  try{const pend=await LocalNotifications.getPending();const old=(pend.notifications||[]).filter(n=>n.id>=900000&&n.id<900020);if(old.length)await LocalNotifications.cancel({notifications:old.map(n=>({id:n.id}))});
    const ds=nextReviewDates(8);await LocalNotifications.schedule({notifications:ds.flatMap((d,i)=>[{id:900000+i*2,title:'Uchumika Family App',body:t('Family review meeting now')+' — '+fmtRev(d),schedule:{at:d}},{id:900001+i*2,title:'Uchumika Family App',body:t('Family review meeting in one hour'),schedule:{at:new Date(d-36e5)}}]).filter(n=>n.schedule.at>new Date())});lsSet('uch-revkey',key)}catch(e){}}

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
function stopSubs(){unsubs.forEach(u=>{try{u()}catch(e){}});unsubs=[];for(const k in pend)delete pend[k];COLS.forEach(c=>{D[c]={};SH[c]={};PV[c]={}});privOK=false;D.chats={};fam=null;fid=null;myMid=null;ready=false}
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
    unsubs.push(onSnapshot(q,{includeMetadataChanges:true},s=>{const o={};let np=0;s.docs.forEach(d=>{o[d.id]=compat(c,{...d.data(),id:d.id});if(d.metadata.hasPendingWrites)np++});pend[c]=np;SH[c]=o;mergeD(c);netBar();mark(c)},e=>{console.warn(c,e.message);mark(c)}))}
  // my private personal space (needs the version 2.8 security rules; until they are published, personal records stay shared)
  privOK=lsGet('uch-privok-'+fid)==='1';
  unsubs.push(onSnapshot(query(collection(db,'families',fid,'priv'),where('owner','==',myMid)),{includeMetadataChanges:true},s=>{COLS.forEach(c=>PV[c]={});let np=0;
    s.docs.forEach(d=>{const o={...d.data(),id:d.id,priv:true};if(PV[o.col])PV[o.col][d.id]=o;if(d.metadata.hasPendingWrites)np++});pend.priv=np;
    if(!s.metadata.fromCache&&!privOK){privOK=true;lsSet('uch-privok-'+fid,'1');setTimeout(migratePriv,1500)}COLS.forEach(mergeD);if(ready)sched()},
    e=>{privOK=false;lsSet('uch-privok-'+fid,null);if(e.code==='permission-denied'){rulesOld=true;if(ready)sched()}console.warn('priv',e.message)}));
  const chatBase=collection(db,'families',fid,'chats');const part={fam:{},priv:{}};const merge=()=>{D.chats={...part.fam,...part.priv};if(ready)sched()};
  unsubs.push(onSnapshot(query(chatBase,where('room','==','family')),s=>{part.fam={};s.docs.forEach(d=>part.fam[d.id]={...d.data(),id:d.id});merge()},()=>{}));
  unsubs.push(onSnapshot(query(chatBase,where('readers','array-contains',myMid)),s=>{part.priv={};s.docs.forEach(d=>part.priv[d.id]={...d.data(),id:d.id});merge()},()=>{}));
}
if(configured)onAuthStateChanged(auth,onUser);

// first-version records: give old goals a start/end date and level
function compat(c,o){if(c==='items'&&o.kind==='goal'&&!o.start&&o.key){const r=o.rep?range('month',o.key):range(o.per||'month',o.key);o.start=r[0];o.end=r[1];o.level=o.level||o.per||'month'}if(c==='members'&&o.access&&!o.head&&o.access.chat===undefined&&!o.inactive){o.access={...o.access,chat:true,stock:!!o.access.meals,giving:!!o.access.budget}}return o}
// Move my own personal records made before version 2.8 into my private space (once per family and device).
async function migratePriv(){
  if(!privOK||!online()||!fid||actId!==myMid||lsGet('uch-migr-'+fid))return;const me=myMid;
  const its=Object.values(SH.items).filter(i=>i.scope==='personal'&&i.owner===me&&i.by===me&&['budget','goal','activity','meal'].includes(i.kind));
  const ids=new Set(its.map(i=>i.id));
  const sp=Object.values(SH.spend).filter(x=>x.by===me&&(x.for||me)===me&&(x.line?ids.has(x.line):x.personal));
  const lg=Object.values(SH.logs).filter(x=>x.by===me&&ids.has(x.act));
  try{for(const[c,list]of[['items',its],['spend',sp],['logs',lg]])for(const o of list){const n={...o,col:c,owner:me,priv:true};delete n.readers;delete n.id;
      await hset(fref('priv',o.id),n);await hdel(fref(c,o.id)).catch(()=>{})}
    lsSet('uch-migr-'+fid,'1')}catch(e){console.warn('migrate',e.message)}}
/* ================= render loop ================= */
let rq=false,held=false;
function sched(){if(rq)return;rq=true;requestAnimationFrame(()=>{rq=false;render()})}
// "!" marks: tap to read what a box or button is for
const helpOf=(k,f)=>HELP[f+'.'+k]||HELP[k];
function addHints(root,fk){if(!root)return;const mk=k=>`<span class="hint" data-act="hint" data-h="${esc(k)}" role="button" tabindex="0" aria-label="${t('What is this?')}">!</span>`;
  root.querySelectorAll('input[name],select[name],textarea[name]').forEach(el=>{if(el.type==='hidden')return;const lb=el.closest('label');if(!lb||lb.querySelector('.hint'))return;const nmK=el.name.replace(/^(mb|mn|sp)_.*/,'$1');const k=helpOf(nmK,fk)?(HELP[fk+'.'+nmK]?fk+'.'+nmK:nmK):null;if(!k)return;
    if(lb.classList.contains('chk'))lb.insertAdjacentHTML('beforeend',mk(k));else{const tn=[...lb.childNodes].find(n=>n.nodeType===3&&n.textContent.trim());if(tn){const sp=document.createElement('span');sp.className='lh';tn.replaceWith(sp);sp.append(tn);sp.insertAdjacentHTML('beforeend',mk(k))}}});
  root.querySelectorAll('button[data-act]').forEach(b=>{const k=b.dataset.act==='form'?'f:'+b.dataset.f:'a:'+b.dataset.act;if(!HELP[k]||/^a:list/.test(k)||b.closest('#dlg .menu')||b.nextElementSibling?.classList?.contains('hint'))return;b.insertAdjacentHTML('afterend',mk(k))})}
function showHint(el){const k=el.dataset.h,txt=t(HELP[k]||'');let p=$('#hintpop');if(!p){p=document.createElement('div');p.id='hintpop';p.setAttribute('role','tooltip');document.body.appendChild(p)}
  p.textContent=txt;p.hidden=false;const r=el.getBoundingClientRect(),w=Math.min(300,innerWidth-20);p.style.width=w+'px';p.style.left=Math.max(10,Math.min(innerWidth-w-10,r.left-w/2))+'px';
  const top=r.bottom+8;p.style.top=(top+120>innerHeight?Math.max(10,r.top-8-p.offsetHeight):top)+'px'}
function render(){resetAv();if(ready&&fid&&planning())setTimeout(syncPct,400);
  const ae=document.activeElement;
  if(tab==='chat'&&ae?.id==='chatIn'&&ready&&A()){const box=$('#msgs');if(box){box.innerHTML=chatMsgsHtml();box.scrollTop=box.scrollHeight}return}
  if(ae&&ae.closest&&ae.closest('#view')&&/INPUT|SELECT|TEXTAREA/.test(ae.tagName)){held=true;return}
  held=false;const v=$('#view');applyLook();deskSync();for(const k in MENUS)delete MENUS[k];menuN=0;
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
  const tabs=[['home',t('Home'),1],['approvals',t('Approvals')+(np?' ('+np+')':''),isAdmin()],['budget',t('Budget'),anySp('budget')],['giving',t('Giving'),anySp('giving')],['goals',t('Goals'),anySp('goals')],['meals',t('Meals'),anySp('meals')],['stock',t('Stock'),anySp('stock')||stockVisible().length],['reports',t('Reports'),1],['chat',t('Chat')+(unreadCount()?' ('+unreadCount()+')':''),acc('chat')],['family',t('Family'),isAdmin()]].filter(x=>x[2]);
  if(!tabs.some(x=>x[0]===tab))tab='home';
  hdr(true);if(SPACE_TABS.includes(tab))ui.scope=scopeFor(tab);
  $('#tabs').innerHTML=tabs.map(([k,l])=>`<a href="#${k}" ${k===tab?'aria-current="page"':''}>${l}</a>`).join('');
  v.innerHTML=({home:vHome,approvals:vApprovals,budget:vBudget,giving:vGiving,goals:vGoals,meals:vMeals,stock:vStock,achievements:vAch,reports:vReports,chat:vChat,family:vFamily})[tab]();addHints(v,'');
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
addEventListener('hashchange',()=>{let h=location.hash.slice(1);if(h==='achievements'){h='reports';ui.repPart='ach'}if(VIEWS.includes(h)){tab=h;render();scrollTo(0,0)}});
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
const lbtns=(lk,name)=>lk?`<button type="button" class="sm icon" data-act="listadd" data-l="${lk}" data-n="${name}" title="${t('Add an item to this list')}" aria-label="${t('Add an item to this list')}">+</button><button type="button" class="sm icon" data-act="listrm" data-l="${lk}" data-n="${name}" title="${t('Remove the chosen item from this list')}" aria-label="${t('Remove the chosen item from this list')}">−</button>`:'';
const otherSel=(label,name,list,val,otherVal,tr=true,lk)=>`<label>${label}<span class="lsel"><select name="${name}" data-other="${name}_o" ${lk?`data-list="${lk}"`:''}>${list.map(x=>Array.isArray(x)?opt(x[0],tr?t(x[1]):x[1],x[0]===val):opt(x,tr?t(x):x,x===val)).join('')}</select>${lbtns(lk,name)}</span></label><div class="laddbox" data-for="${name}" hidden><input maxlength="60" placeholder="${t('New item')}"><button type="button" class="sm pri" data-act="listaddok" data-l="${lk||''}" data-n="${name}">${t('Add')}</button></div><label class="otherbox" data-for="${name}" ${isOther(val)||(Array.isArray(list[0])&&String(val)==='other')?'':'hidden'}>${t('Please describe')}<input name="${name}_o" maxlength="80" value="${esc(otherVal)}"></label>`;
function audTxt(i){const a=audOf(i);if(a==='all')return i.scope==='personal'?t('Only the owner and the heads'):t('Everyone with access');return a.length?a.map(nm).map(esc).join(', '):t('Only the heads')}
const MENUS={};let menuN=0;
function moreBtn(html){if(!html)return'';const k='m'+(++menuN);MENUS[k]=html;return`<button class="sm more" data-act="more" data-k="${k}" aria-label="${t('More actions')}" title="${t('More actions')}">⋯</button>`}
function itemActs(i,prim='',extra=''){
  const b=[];const s=st(i);let first='';
  if(isAdmin()){if(s==='pending')first=`<button class="sm pri" data-act="approve" data-id="${i.id}">${t('Approve')}</button>`;else if(s==='rejected')b.push(`<button data-act="approve" data-id="${i.id}">${t('Approve')}</button>`);if(s!=='rejected')b.push(`<button data-act="reject" data-id="${i.id}">${t('Reject')}</button>`);b.push(`<button data-act="aud" data-id="${i.id}">${t('Who can see')}</button>`)}
  else if(i.scope==='personal'&&i.owner===actId)b.push(`<button data-act="aud" data-id="${i.id}">${t('Share with')}</button>`);
  if(canEdit(i))b.push(`<button data-act="edit" data-id="${i.id}">${t('Edit')}</button>`,`<button data-act="delitem" data-id="${i.id}">${i.series?t('Delete this month only'):t('Delete')}</button>`);
  if(canEdit(i)&&i.series&&laterMonths(i.month).length&&phase(i.month)==='planning')b.push(`<button data-act="delseries" data-id="${i.id}">${t('Delete this and later months')}</button>`);
  const m=moreBtn(extra+b.join(''));
  return(first||prim||m)?`<div class="acts">${first}${prim}${m}</div>`:'';
}
const planning=()=>phase(month)==='planning';
const addLbl=(admin,member)=>isAdmin()?t(admin):t(member);
function phaseBanner(){
  const p=phase(month),pend=Object.values(D.items).filter(i=>st(i)==='pending').length;
  if(p==='execution')return`<div class="banner exec"><div><b>${t('Execution phase')} · ${monLabel(month)}</b><div class="mut">${t('Record what happens, with date and time: spending, income, savings and meals.')}${pend?' '+pend+' '+t('suggestions awaiting approval.'):''}</div></div>${isAdmin()?`<button class="sm" data-act="reopen">${t('Back to planning')}</button>`:''}</div>`;
  return`<div class="banner plan"><div><b>${t('Planning phase')} · ${monLabel(month)}</b><div class="mut">${t('Add income, spending, savings and meals for the month. The heads approve each item.')}${pend?' '+pend+' '+t('awaiting approval.'):''}</div></div>${isAdmin()?`<button class="sm pri" data-act="execute">${t('Start execution')}</button>`:''}</div>`;
}
const scopeSeg=()=>famSp(tab)&&perSp(tab)?seg('scope',ui.scope,[['family',t('Family')],['personal',t('Personal')]]):`<span class="chip">${ui.scope==='personal'?t('Personal space'):t('Family space')}</span>`;
// personal spaces the heads may open: their own and those of members without their own phone (others are private)
const pwhoList=()=>members().filter(m=>m.id===actId||!m.uid);
const pwhoSel=()=>ui.scope==='personal'&&isAdmin()&&pwhoList().length>1?`<select class="inline" data-act-change="pwho" aria-label="${t('Whose personal space')}">${pwhoList().map(mm=>opt(mm.id,mm.name,mm.id===pwho())).join('')}</select>`:'';
const pwho=()=>isAdmin()?(ui.pwho&&D.members[ui.pwho]&&pwhoList().some(m=>m.id===ui.pwho)?ui.pwho:actId):actId;
const privNote=()=>ui.scope==='personal'&&privOK&&pwho()===myMid&&actId===myMid?`<p class="sec mut">🔒 ${t('Your personal space is private: only you can see it. The heads see only the money they give you from the family budget.')}</p>`:'';
const scopeMatch=i=>ui.scope==='family'?i.scope!=='personal':i.scope==='personal'&&(isAdmin()?i.owner===pwho():(i.owner===actId||canSee(i)));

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
  for(const c of COLS.filter(c=>c!=='members'))for(const id of Object.keys(SH[c]))await add(fref(c,id));
  for(const c of COLS)for(const id of Object.keys(PV[c]))await add(fref('priv',id));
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
    try{const q=await getDocs(query(collection(db,'families',f.fid,'priv'),where('owner','==',f.mid)));for(const d of q.docs)await hdel(d.ref).catch(()=>{})}catch(e){}
    await hupd(doc(db,'families',f.fid,'members',f.mid),{uid:'',pendingJoin:false}).catch(()=>{});
    await hdel(doc(db,'users',u.uid,'keys',f.fid)).catch(()=>{});
    await hdel(doc(db,'users',u.uid,'fams',f.fid)).catch(()=>{});
    lsSet(keyKey(f.fid),null);lsSet(openKey(f.fid),null)}
  for(const i of invs)await hdel(doc(db,'invites',i.id)).catch(()=>{});
  await hdel(doc(db,'users',u.uid)).catch(()=>{});
  lsSet('uch-cur-'+u.uid,null);lsSet('uch-as',null);stopSubs();closeForm();
  await deleteUser(u);authView='signin';toast(t('Your account has been deleted.'))}

/* ================= HOME ================= */
// The Firebase security rules must be the current ones for Debts and private personal spaces to work.
const rulesCard=()=>!rulesOld?'':isAdmin()?`<div class="sec card warnbox"><h3>⚠ ${t('One step needed: update the security rules in Firebase')}</h3>
  <p>${t('Debts, lending, money owed to you and private personal spaces need the newer security rules. Until they are published, saving these shows “You do not have permission to do this”.')}</p>
  <ol class="steps"><li>${t('Tap “Copy the rules” below.')}</li><li>${t('Open console.firebase.google.com and sign in with the Google account that owns the Uchumika project.')}</li><li>${t('Open the project uchumika-1b714 › Firestore Database › Rules.')}</li><li>${t('Delete all the text there, paste the copied rules and press Publish.')}</li><li>${t('Come back here and tap “Check again”.')}</li></ol>
  <div class="row"><button class="pri" data-act="copyrules">${t('Copy the rules')}</button><button data-act="rulescheck">${t('Check again')}</button></div></div>`
  :`<div class="sec card warnbox"><p>⚠ ${t('Debts and private personal spaces are not ready yet: the household head must update the security rules in Firebase (see the Home page on the head’s phone).')}</p></div>`;
function vHome(){
  const a=A(),d=today(),out=[];
  out.push(`<div class="sec"><h2>${t('Habari')}, ${esc(a.name)}</h2><p class="mut" style="margin:4px 0 14px">${esc(posTxt(a))}${a.id===fam.headMid?' · '+t('Household head'):a.id===fam.deputyMid?' · '+t('Assistant head'):''} · ${fmtD(d,{weekday:'long',day:'numeric',month:'long',year:'numeric'})}</p>${phaseBanner()}</div>`);
  if(rulesOld)out.push(rulesCard());
  const al=alerts();if(al.length)out.push(sec(t('Needs attention'),`<div class="list">${al.map(x=>`<a class="alert" href="#${x.go}">${esc(x.txt)}</a>`).join('')}</div>`));
  if(!notifyOK())out.push(`<div class="sec note row sp"><span>${t('Turn on reminders to get activity, stock and review meeting reminders on this device.')}</span><button class="sm pri" data-act="notify">${t('Turn on reminders')}</button></div>`);
  const tr=Object.values(D.transfers).filter(x=>x.to===actId&&x.status==='pending');
  if(tr.length)out.push(sec(t('Requests for you'),`<div class="list">${tr.map(x=>`<div class="item"><div><b>${esc(nm(x.from))}</b> ${t('asks you to take over')} <b>${esc(D.items[x.act]?.title)}</b> ${t('from')} ${fmtD(x.start)} ${t('to')} ${fmtD(x.end)}.${x.note?' '+esc(x.note):''}</div><div class="acts"><button class="sm pri" data-act="traccept" data-id="${x.id}">${t('Accept')}</button><button class="sm" data-act="trdecline" data-id="${x.id}">${t('Decline')}</button></div></div>`).join('')}</div>`));
  const tasks=myTasks(d);
  {const n3=next3();out.push(sec(t('Next activities'),n3.length?`<div class="list">${n3.map(e=>`<div class="item"><div class="t"><div><b>${esc(e.title)}</b><div class="mut">${esc(whenTxt(e))}</div></div>${e.rem?.length?`<span class="chip" title="${t('Reminders')}">🔔 ${e.rem.length}</span>`:''}</div></div>`).join('')}</div>${Capacitor.getPlatform()==='android'?`<p class="mut">${t('Tip: add the Uchumika widget to your phone’s home screen to see these there.')}</p>`:''}`:empty(t('Nothing coming up'))))}
  out.push(sec(t('My tasks today'),tasks.length?`<div class="list">${tasks.map(({a:x,logged})=>`<div class="item"><div class="t"><div><b>${esc(x.title)}</b><div class="mut">${esc(D.items[x.goal]?.title||'')} · ${esc(schedTxt(x))}</div></div>${logged?`<span class="chip yes">${t('Recorded')}</span>`:''}</div><div class="acts"><button class="sm pri" data-act="form" data-f="log" data-id="${x.id}">${t('Record')}</button></div></div>`).join('')}</div>`:empty(t('No tasks scheduled for you today.'))));
  const nr=nextReviewDate();
  out.push(`<div class="sec grid"><div class="card"><h3>${t('Next family review')}</h3><p style="margin:8px 0 0;font:600 18px 'Inter Tight'">${nr?esc(fmtRev(nr)):t('Not scheduled yet')}</p><p class="mut">${esc(reviewTxt())}</p></div>
  <div class="card"><h3>${t('Quick actions')}</h3><div class="row" style="margin-top:10px">${(planning()?[
    anySp('budget')&&`<button class="pri" data-act="form" data-f="budget" data-dir="in">${addLbl('Add income','Suggest income')}</button>`,
    anySp('budget')&&`<button class="pri" data-act="form" data-f="budget">${addLbl('Add spending','Suggest spending')}</button>`,
    anySp('budget')&&`<button data-act="form" data-f="budget" data-sv="1">${addLbl('Add saving','Suggest saving')}</button>`,
    anySp('goals')&&`<button data-act="form" data-f="goal">${addLbl('Add goal','Suggest a goal')}</button>`,
    anySp('meals')&&`<button data-act="form" data-f="meal">${t('Suggest a meal')}</button>`]:[
    anySp('budget')&&`<button class="pri" data-act="form" data-f="spend">${t('Record spending')}</button>`,
    anySp('budget')&&`<button data-act="form" data-f="spend" data-dir="in">${t('Record income')}</button>`,
    anySp('budget')&&`<button data-act="form" data-f="spend" data-sv="1">${t('Record saving')}</button>`,
    anySp('goals')&&`<button data-act="form" data-f="log">${t('Record activity')}</button>`,
    anySp('meals')&&`<button data-act="form" data-f="cook">${t('Record a meal')}</button>`,
    acc('stock')&&`<button data-act="form" data-f="request">${t('Ask for something')}</button>`]).filter(Boolean).join('')}</div></div></div>`);
  if(famSp('budget')){const fl=moneyFlow(month,'family'),s=fl.s;out.push(sec(t('This month’s family money'),`<div class="figs">
    <div class="fig"><span class="mut">${t('Planned income')}</span><b>${money(s.pin)}</b></div><div class="fig"><span class="mut">${t('Planned spending, saving and giving')}</span><b>${money(fl.pall)}</b></div>
    <div class="fig"><span class="mut">${t('Received so far')}</span><b>${money(s.ain)}</b></div><div class="fig"><span class="mut">${t('Used so far')}</span><b>${money(fl.aall)}</b></div><div class="fig"><span class="mut">${t('Left of money received')}</span><b class="${fl.cash<0?'neg':''}">${money(fl.cash)}</b></div></div>`))}
  if(anySp('meals'))out.push(sec(t('Today’s menu'),menuCard(d,famSp('meals')?'family':'personal')));
  return out.join('');
}

/* ================= APPROVALS ================= */
function vApprovals(){
  const p=Object.values(D.items).filter(i=>st(i)==='pending');const by=k=>p.filter(i=>i.kind===k);
  const card=i=>`<div class="item"><div class="t"><div><b>${esc(itemTitle(i))}</b><div class="mut">${esc(itemSub(i))} · ${t('suggested by')} ${esc(nm(i.by))}</div>${i.note?`<div class="mut">${esc(i.note)}</div>`:''}</div>${i.amt!=null?`<div class="amt">${money(i.amt)}</div>`:''}</div>${itemActs(i)}</div>`;
  const sp=Object.values(D.spend).filter(s=>s.status==='pending');const rq=Object.values(D.requests).filter(r=>r.status==='open');
  return`<div class="sec"><h2>${t('Approvals')}</h2><p class="mut">${t('Approve or reject each item on its own. Approved items take effect immediately.')}</p></div>
  ${sec(t('Purchases above budget or outside the plan'),sp.length?`<div class="list">${sp.map(s=>{const l=D.items[s.line];return`<div class="item"><div class="t"><div><b>${esc(spendName(s))}</b><div class="mut">${fmtD(s.date)} · ${esc(nm(s.by))}${s.for&&s.for!==s.by?' '+t('for')+' '+esc(nm(s.for)):''} · ${l?t('Budget left')+': '+money(lineLeft(l)):t('Not in the plan')}</div>${s.reason?`<div class="mut">${t('Reason')}: ${esc(s.reason)}</div>`:''}</div><div class="amt">${money(s.amt)}</div></div><div class="acts"><button class="sm pri" data-act="spendok" data-id="${s.id}">${t('Approve purchase')}</button><button class="sm" data-act="spendno" data-id="${s.id}">${t('Reject')}</button></div></div>`}).join('')}</div>`:empty(t('Nothing waiting.')))}
  ${[['budget',t('Budget lines')],['move',t('Money moved between items')],['goal',t('Goals')],['activity',t('Activities')],['meal',t('Meals')],['list',t('Changes to lists')]].map(([k,l])=>sec(l,by(k).length?`<div class="list">${by(k).map(card).join('')}</div>`:empty(t('Nothing waiting.')))).join('')}
  ${sec(t('Requests for missing items'),rq.length?`<div class="list">${rq.map(r=>`<div class="item"><div><b>${esc(r.name)}</b> · ${esc(fmtQ(r.qty,r.unit))} · ${esc(catName(r.cat))}<div class="mut">${t('asked by')} ${esc(nm(r.by))}${r.reason?' · '+esc(r.reason):''}</div></div><div class="acts"><button class="sm pri" data-act="reqbought" data-id="${r.id}">${t('Mark as bought')}</button><button class="sm" data-act="reqdecline" data-id="${r.id}">${t('Decline')}</button></div></div>`).join('')}</div>`:empty(t('Nothing waiting.')))}`;
}
const itemTitle=i=>i.kind==='move'?moveTxt(i):i.kind==='list'?(i.op==='add'?t('Add')+' “'+i.name+'”':t('Remove')+' “'+t(i.name)+'”'):i.kind==='budget'?(i.desc||catLabel(i)):i.kind==='meal'?(t(i.slot==='Other'?i.slotOther||'Other':i.slot)+': '+i.dish):i.title;
const catLabel=i=>isOther(i.cat)&&i.catOther?i.catOther:t(i.cat);
function itemSub(i){if(i.kind==='move')return t('Move money')+' · '+monLabel(i.month);if(i.kind==='list')return t('List')+': '+t(LISTN[i.list]||i.list);if(i.kind==='budget')return(i.group==='giving'?t('Giving'):t('Budget'))+' · '+catLabel(i)+' · '+monLabel(i.month)+(i.scope==='personal'?' · '+t('personal')+' ('+nm(i.owner)+')':'')+(i.member?' · '+nm(i.member):'');
  if(i.kind==='goal')return fmtD(i.start)+' – '+fmtD(i.end)+(i.parent&&D.items[i.parent]?' · '+t('part of')+' '+D.items[i.parent].title:'')+(i.scope==='personal'?' · '+t('personal'):'');
  if(i.kind==='activity')return(D.items[i.goal]?.title||'')+' · '+schedTxt(i);if(i.kind==='meal')return t(({day:'One day',week:'A week',month:'The whole month'})[i.per])+' · '+perLabel(i.per,i.key);return''}
const spendName=s=>s.line?(D.items[s.line]?itemTitle(D.items[s.line]):t('Budget line')):(isOther(s.cat)&&s.catOther?s.catOther:t(s.cat||'Not in the plan'));

/* ================= BUDGET ================= */
/* Money available on a budget item = its planned amount + what was left unspent on the same item in earlier months
   (carried forward, also into the next year) + money moved in from other items − money moved out. */
let _avC=null;const avCache=()=>_avC||(_avC=new Map());const resetAv=()=>{_avC=null};
const attrKey=l=>[l.cat,l.catOther||'',l.desc||'',l.scope||'family',l.owner||'',l.member||'',l.group||'general',l.dir||'out'].join('|');
const lineKey=l=>l.series?'s:'+l.series:attrKey(l);
const noCarry=l=>l.dir==='in'||l.cat===ALLOW||!!l.debt||!!l.rec;
function prevLine(l){const pm=keyOf('month',shiftPeriod('month',l.month+'-01',-1)),k=lineKey(l),ak=attrKey(l);const c=items('budget').filter(x=>x.month===pm&&st(x)==='approved'&&x.id!==l.id);return c.find(x=>lineKey(x)===k)||c.find(x=>attrKey(x)===ak)}
const moves=()=>Object.values(D.items).filter(x=>x.kind==='move'&&st(x)==='approved');
const moveIn=l=>sum(moves().filter(m=>m.to===l.id),m=>m.amt),moveOut=l=>sum(moves().filter(m=>m.from===l.id),m=>m.amt);
function carryIn(l,d=0){return 0;if(!l||noCarry(l)||d>36)return 0;const c=avCache(),k='c'+l.id;if(c.has(k))return c.get(k);const p=prevLine(l);const v=p?Math.max(0,lineAvail(p,d+1)-lineSpent(p)):0;c.set(k,v);return v}
function lineAvail(l,d=0){return(Number(l.amt)||0)+carryIn(l,d)+moveIn(l)-moveOut(l)}
const lineLeft=l=>lineAvail(l)-lineSpent(l);
const MOVET={transfer:'Transfer',borrow:'Borrow',repay:'Return'};
const lineName=id=>D.items[id]?itemTitle(D.items[id]):t('a budget item');
const moveTxt=x=>t(MOVET[x.type]||'Transfer')+': '+lineName(x.from)+' → '+lineName(x.to);
const debtOfMove=x=>Object.values(D.debts).find(d=>d.move===x.id);
// a borrowing between budget items is a debt the borrowing item owes to the lending item
async function borrowDebt(x){if(x.type!=='borrow'||debtOfMove(x))return;const fr=D.items[x.from],to=D.items[x.to];
  const o={id:uid(),by:x.by||actId,for:x.by||actId,ts:Date.now(),dir:'out',kind:'internal',creditor:lineName(x.from),amt:x.amt,date:new Date(x.ts||Date.now()).toISOString().slice(0,10),what:t('Borrowed for')+' '+lineName(x.to),line:x.to,fromLine:x.from,move:x.id,scope:x.scope||'family',owner:x.owner||'',payments:[],note:x.note||'',priv:!!x.priv};
  await put('debts',o.id,o)}
const moveLines=sc=>items('budget').filter(l=>l.month===month&&st(l)==='approved'&&l.dir!=='in'&&l.cat!==ALLOW&&(sc==='personal'?l.scope==='personal'&&l.owner===(isAdmin()?pwho():actId):l.scope!=='personal'));
// family spending items a personal budget line can draw from ("already budgeted in the family budget")
const famItems=m=>items('budget').filter(l=>l.month===m&&l.scope!=='personal'&&l.dir!=='in'&&(l.group||'general')==='general'&&l.cat!==ALLOW&&!isSav(l)&&st(l)!=='rejected');
const famItemFor=(m,id)=>{const b=D.items[id];if(!b)return'';if(b.month===m)return id;const c=famItems(m);return(c.find(l=>b.series&&l.series===b.series)||c.find(l=>l.cat===b.cat&&(l.desc||'')===(b.desc||''))||c.find(l=>l.cat===b.cat))?.id||''};
const famDraw=l=>items('budget').filter(x=>x.famLine===l.id&&x.scope==='personal'&&st(x)!=='rejected');
/* giving set as a percentage: of total income, of one income item or of one budget item (e.g. tithe = 10% of income) */
const PMODE={fixed:'A fixed amount',income:'A percentage of total income',inline:'A percentage of one income item',bline:'A percentage of one budget item'};
const sameSpace=(a,b)=>(a.scope==='personal')===(b.scope==='personal')&&(a.scope!=='personal'||a.owner===b.owner);
const NOTINC=['Loan received','Repayment from others'];
function pctBase(l){const p=l.pctOf;if(!p)return 0;const ls=items('budget').filter(x=>x.month===l.month&&x.id!==l.id&&st(x)!=='rejected'&&sameSpace(x,l));
  if(p.mode==='income')return sum(ls.filter(x=>x.dir==='in'&&!NOTINC.includes(x.cat)),x=>x.amt);
  const b=ls.find(x=>lineKey(x)===p.key)||ls.find(x=>attrKey(x)===p.akey);return b?Number(b.amt)||0:0}
const pctAmt=l=>Math.round((Number(l.pctOf?.pct)||0)/100*pctBase(l));
const pctTxt=l=>{const p=l.pctOf;if(!p)return'';if(p.mode==='income')return p.pct+'% '+t('of total income');const b=items('budget').find(x=>x.month===l.month&&(lineKey(x)===p.key||attrKey(x)===p.akey)&&sameSpace(x,l));return p.pct+'% '+t('of')+' '+(b?itemTitle(b):p.name||t('an item'))};
const pctLines=(m,v)=>{const ls=items('budget').filter(x=>x.month===m&&x.id!==v.id&&st(x)!=='rejected'&&x.group!=='giving'&&sameSpace(x,v));
  return`<optgroup label="${t('Income')}">${ls.filter(x=>x.dir==='in').map(x=>opt(x.id,itemTitle(x)+' · '+money(x.amt),v.pctOf&&lineKey(x)===v.pctOf.key)).join('')}</optgroup><optgroup label="${t('Budget items')}">${ls.filter(x=>x.dir!=='in').map(x=>opt(x.id,itemTitle(x)+' · '+money(x.amt),v.pctOf&&lineKey(x)===v.pctOf.key)).join('')}</optgroup>`};
// keep percentage-based amounts up to date while months are still being planned
let pctBusy=false;
async function syncPct(){if(pctBusy)return;pctBusy=true;try{for(const l of items('budget').filter(x=>x.pctOf&&phase(x.month)==='planning'&&st(x)!=='rejected')){
    if(!(isAdmin()||l.priv||(l.by===actId&&st(l)==='pending')))continue;const a=pctAmt(l);if(Math.abs(a-(Number(l.amt)||0))>=1)await put('items',l.id,{...l,amt:a}).catch(()=>{})}}finally{pctBusy=false}}
function budgetStats(m,scope,group='general',who){
  const g=l=>group==='all'||(l.group||'general')===group;
  const base=items('budget').filter(i=>i.month===m&&st(i)==='approved'&&g(i));let lines,alloc=[];
  if(scope==='all')lines=base;else if(scope==='family')lines=base.filter(i=>i.scope!=='personal');
  else{lines=base.filter(i=>i.scope==='personal'&&(who?i.owner===who:(i.owner===actId||isAdmin())));if(who&&group!=='giving')alloc=items('budget').filter(i=>i.month===m&&st(i)==='approved'&&i.scope!=='personal'&&i.cat===ALLOW&&i.member===who)}
  const ids=new Set(lines.map(l=>l.id)),wh=s=>who?(s.for||s.by)===who:(s.for===actId||s.by===actId||isAdmin());
  const sp=spendVisible().filter(s=>s.date.slice(0,7)===m&&counted(s)&&(s.line?ids.has(s.line):(scope==='family'&&group==='general'?!s.personal:scope==='personal'?s.personal&&wh(s):false)));
  // personal items paid from a family budget item: covered by the family, not by the personal purse
  const cov=scope==='personal'?lines.filter(l=>l.famLine&&l.dir!=='in'):[],covIds=new Set(cov.map(l=>l.id));
  const csp=scope==='personal'?spendVisible().filter(s=>s.date.slice(0,7)===m&&counted(s)&&((s.pline&&ids.has(s.pline))||(s.pspace&&wh(s)))):[];
  if(cov.length)lines=lines.filter(l=>!covIds.has(l.id));
  const fromFam=sum(alloc,l=>l.amt),own=sum(lines.filter(l=>l.dir==='in'),l=>l.amt);
  const pin=own+fromFam,pout=sum(lines.filter(l=>l.dir!=='in'),l=>l.amt);
  const aout=sum(sp.filter(s=>s.dir!=='in'),s=>s.amt),ain=sum(sp.filter(s=>s.dir==='in'),s=>s.amt)+sum(alloc,l=>lineSpent(l));
  const pri={Need:0,Want:0,Saving:0};lines.filter(l=>l.dir!=='in').forEach(l=>{const p=priOf(l);pri[p]=(pri[p]||0)+(Number(l.amt)||0)});
  const asav=sum(sp.filter(x=>x.dir!=='in'&&kindOfSpend(x)==='Saving'),x=>x.amt);
  const outL=lines.filter(l=>l.dir!=='in'),carry=sum(outL,l=>carryIn(l)),carrySp=sum(outL.filter(l=>priOf(l)!=='Saving'),l=>carryIn(l));
  return{carry,carrySp,lines,alloc,sp,pin,pout,aout,ain,pri,fromFam,own,psav:pri.Saving,pspend:pri.Need+pri.Want,asav,aspend:aout-asav,cov,pcov:sum(cov,l=>l.amt),csp,acov:sum(csp,x=>x.amt)}}
// the whole month's money: budget lines plus giving (giving is paid from the same income)
function moneyFlow(m,sc,who){const s=budgetStats(m,sc,'general',who),g=budgetStats(m,sc,'giving',who);
  const ugive=sum(s.sp.filter(x=>!x.line&&x.dir!=='in'&&kindOfSpend(x)==='Giving'),x=>x.amt);
  const pgive=g.pout,agive=g.aout+ugive,spent=s.aspend-ugive;
  return{s,g,pgive,agive,spent,ugive,bal:s.pin+s.carry-s.pout-pgive,cash:s.ain-s.aout-g.aout,pall:s.pout+pgive,aall:s.aout+g.aout}}
function lineCard(l,ro){const a=lineSpent(l),inc=l.dir==='in',giv=l.group==='giving',av=inc?Number(l.amt)||0:lineAvail(l),over=!inc&&a>av,p=av?a/av*100:0,ci=inc?0:carryIn(l),mi=moveIn(l),mo=moveOut(l);
  const sub=[catLabel(l)];if(!inc&&!giv&&priOf(l)!=='Saving')sub.push(t(priOf(l)));if(l.series){const f0=items('budget').filter(x=>x.series===l.series).map(x=>x.month).sort()[0];sub.push(f0&&f0<l.month?'↻ '+t('repeating, entered in')+' '+monLabel(f0):'↻ '+t('repeats monthly'))}else sub.push(t('this month only'));
  if(l.member&&(giv||l.cat===ALLOW))sub.push((giv?'':t('for')+' ')+nm(l.member));
  if(inc&&l.earner)sub.push(t('earned by')+' '+nm(l.earner));if(!inc&&!giv&&(l.payer||l.resp))sub.push((priOf(l)==='Saving'?t('saved by'):t('paid by'))+' '+nm(l.payer||l.resp));
  if(l.scope==='personal'&&isAdmin())sub.push(t('personal')+' · '+nm(l.owner));
  if(l.pctOf)sub.push(pctTxt(l));
  if(l.famLine)sub.push(t('from family item')+': '+(D.items[l.famLine]?itemTitle(D.items[l.famLine]):t('family budget')));
  const dr=l.scope!=='personal'&&l.dir!=='in'?famDraw(l):[];if(dr.length)sub.push(t('shared out')+': '+dr.map(x=>nm(x.owner)+' '+money(x.amt)).join(', ')+(sum(dr,x=>x.amt)>l.amt?' ⚠ '+t('more than this item'):''));if(st(l)!=='approved'&&l.by!==actId)sub.push(t('from')+' '+nm(l.by));
  const showBar=st(l)==='approved'&&(phase(l.month)==='execution'||a>0);
  return`<div class="item ${st(l)==='rejected'?'dim':''}"><div class="t"><div><b>${esc(itemTitle(l))}</b><div class="mut">${sub.map(esc).join(' · ')}</div></div><div style="text-align:right"><div class="amt">${money(l.amt)}</div>${st(l)!=='approved'?chip(st(l)):''}</div></div>
  ${ci||mi||mo?`<div class="mut">${[ci?'+'+money(ci)+' '+t('carried from earlier months'):'',mi?'+'+money(mi)+' '+t('moved in'):'',mo?'−'+money(mo)+' '+t('moved out'):''].filter(Boolean).join(' · ')} → ${t('available')} <b>${money(av)}</b></div>`:''}
  ${showBar?`${bar(p,over)}<div class="mut">${inc?t('Received'):priOf(l)==='Saving'?t('Saved'):t('Spent')} ${money(a)}${!inc?' · '+(over?money(a-av)+' '+t('over budget'):money(av-a)+' '+t('left')):''}</div>`:''}
  ${l.hnote?`<div class="mut">${t('Head’s note')}: ${esc(l.hnote)}</div>`:''}${ro?'':itemActs(l)}</div>`}
function vBudget(){
  if(ui.bview==='debts')return vDebts();
  const m=month,plan=phase(m)==='planning',sc=ui.scope,who=sc==='personal'?pwho():null,fl=moneyFlow(m,sc,who),s=fl.s;
  const all=items('budget').filter(i=>i.month===m&&(i.group||'general')==='general'&&scopeMatch(i));
  const givL=items('budget').filter(i=>i.month===m&&i.group==='giving'&&(sc==='family'?i.scope!=='personal':i.scope==='personal'&&i.owner===who));
  const bal=fl.bal,sr=s.pin?(s.pri.Saving+Math.max(0,bal))/s.pin:0,tot=s.pri.Need+s.pri.Want+s.pri.Saving||1;
  const checks=[];
  if(plan){if(s.pin&&bal<0)checks.push(t('Planned spending is more than planned income. A deficit must be covered by savings or debt — trim wants first.'));
  if(s.pin&&bal>0)checks.push(t('Some income is not yet allocated. Consider moving it to savings or the emergency fund.'));
  if(s.pin&&sr<.1)checks.push(t('Savings are below 10% of income. Pay yourself first: set the savings line before the wants.'));
  if(sc==='family'&&s.pout&&!s.lines.some(l=>l.cat==='Emergency fund'))checks.push(t('No emergency fund line yet. Families usually aim for 3–6 months of essential spending.'));
  if(s.pout&&s.pri.Want/tot>.3)checks.push(t('Wants take more than 30% of planned spending. Weigh each against its opportunity cost.'))}
  const inc=all.filter(l=>l.dir==='in'),exp=all.filter(l=>l.dir!=='in'&&!(sc==='personal'&&l.famLine)),covL=sc==='personal'?all.filter(l=>l.dir!=='in'&&l.famLine):[];
  const allocAll=sc==='personal'?items('budget').filter(i=>i.month===m&&i.scope!=='personal'&&i.cat===ALLOW&&i.member===who):[];
  const log=s.sp.slice().concat(s.csp||[]).concat(spendVisible().filter(x=>x.date.slice(0,7)===m&&x.status==='pending'&&(sc==='family'?!x.personal:x.personal&&(x.for||x.by)===who))).sort((a,b)=>b.date.localeCompare(a.date)||(b.ts||0)-(a.ts||0));
  const btns=plan?[`<button class="pri" data-act="form" data-f="budget" data-dir="in">${addLbl('Add income','Suggest income')}</button>`,`<button class="pri" data-act="form" data-f="budget">${addLbl('Add spending','Suggest spending')}</button>`,`<button class="pri" data-act="form" data-f="budget" data-sv="1">${addLbl('Add saving','Suggest saving')}</button>`,debtBtn(sc,who),`<button data-act="form" data-f="move">⇄ ${t('Move money')}</button>`,sc==='personal'?`<button data-act="form" data-f="fund">${t('Funding')}</button>`:'']
    :[`<button class="pri" data-act="form" data-f="spend">${t('Record spending')}</button>`,`<button class="pri" data-act="form" data-f="spend" data-dir="in">${t('Record income')}</button>`,`<button class="pri" data-act="form" data-f="spend" data-sv="1">${t('Record saving')}</button>`,debtBtn(sc,who),`<button data-act="form" data-f="move">⇄ ${t('Move money')}</button>`];
  const groups=[['Need','Needs'],['Want','Wants']].map(([k,l])=>[k,l,exp.filter(x=>priOf(x)===k)]).filter(x=>x[2].length),savs=exp.filter(x=>priOf(x)==='Saving');
  return`<div class="sec">${phaseBanner()}</div>
  <div class="sec row sp"><h2>${t('Budget')}</h2><div class="row">${scopeSeg()}${pwhoSel()}</div></div>${privNote()}
  <div class="sec row">${btns.join('')}</div>
  <div class="sec figs">
    <div class="fig"><span class="mut">${t('Planned income')}</span><b>${money(s.pin)}</b></div><div class="fig"><span class="mut">${t('Planned spending')}</span><b>${money(s.pspend)}</b></div><div class="fig"><span class="mut">${t('Planned savings')}</span><b>${money(s.psav)}</b></div><div class="fig"><span class="mut">${t('Planned giving')}</span><b>${money(fl.pgive)}</b></div>
    ${plan?`<div class="fig"><span class="mut">${t('Balance')}</span><b class="${bal<0?'neg':'pos'}">${money(bal)}</b></div>`
    :`<div class="fig"><span class="mut">${t('Received so far')}</span><b>${money(s.ain)}</b></div><div class="fig"><span class="mut">${t('Spent so far')}</span><b>${money(fl.spent)}</b></div><div class="fig"><span class="mut">${t('Saved so far')}</span><b>${money(s.asav)}</b></div><div class="fig"><span class="mut">${t('Given so far')}</span><b>${money(fl.agive)}</b></div><div class="fig"><span class="mut">${t('Left of money received')}</span><b class="${fl.cash<0?'neg':''}">${money(fl.cash)}</b></div><div class="fig"><span class="mut">${t('Left to spend')}</span><b class="${s.pspend+s.carrySp-s.aspend<0?'neg':''}">${money(s.pspend+s.carrySp-s.aspend)}</b></div>`}${s.carry?`<div class="fig"><span class="mut">${t('Carried from earlier months')}</span><b class="pos">+${money(s.carry)}</b></div>`:''}</div>
  ${sc==='personal'?`<div class="sec card"><h3>${t('Where the money comes from')}</h3><div class="kv"><span>${t('From the family budget')}</span><b>${money(s.fromFam)}</b><span>${t('From own efforts')}</span><b>${money(s.own)}</b><span>${t('Total available')}</span><b>${money(s.pin)}</b>${s.pcov?`<span>${t('Paid directly from family budget items')}</span><b>${money(s.pcov)}${plan?'':' · '+t('used')+' '+money(s.acov)}</b>`:''}</div>${allocAll.some(x=>st(x)==='pending')?`<p class="mut">${t('The family part is waiting for the heads’ approval.')}</p>`:''}</div>`:''}
  ${s.pout?`<div class="sec card"><h3>${t('Needs, wants and savings')}</h3><div class="split"><i style="width:${s.pri.Need/tot*100}%;background:var(--teal)"></i><i style="width:${s.pri.Want/tot*100}%;background:var(--amb)"></i><i style="width:${s.pri.Saving/tot*100}%;background:var(--ok)"></i></div>
   <div class="mut">${t('Needs')} ${pct(s.pri.Need,tot)}% · ${t('Wants')} ${pct(s.pri.Want,tot)}% · ${t('Savings')} ${pct(s.pri.Saving,tot)}% — ${t('a common guide is 50 / 30 / 20.')}</div>${checks.length?`<ul class="steps">${checks.map(c=>`<li>${esc(c)}</li>`).join('')}</ul>`:''}</div>`:''}
  ${sec(t('Income'),`<div class="list">${allocAll.map(l=>lineCard({...l,dir:'in',desc:t('From the family budget')},true)).join('')}${inc.map(l=>lineCard(l)).join('')}${inc.length||allocAll.length?'':empty(t('No income planned for this month.'))}</div>`)}
  ${sec(t('Spending'),groups.length?groups.map(([k,l,ls])=>`<div class="grp"><div class="grph"><span>${t(l)}</span><b>${money(sum(ls.filter(x=>st(x)==='approved'),x=>x.amt))}</b></div><div class="list">${ls.map(x=>lineCard(x)).join('')}</div></div>`).join(''):empty(t('No spending planned for this month.')))}
  ${givL.length?sec(t('Giving'),`<div class="grp"><div class="grph"><span>${t('Planned in the Giving tab — paid from this income')}</span><b>${money(sum(givL.filter(x=>st(x)==='approved'),x=>x.amt))}</b></div><div class="list">${givL.map(x=>lineCard(x,true)).join('')}</div></div>`):''}
  ${covL.length?sec(t('Paid from family budget items'),`<div class="list">${covL.map(x=>lineCard(x)).join('')}</div>`):''}
  ${sec(t('Savings'),savs.length?`<div class="list">${savs.map(x=>lineCard(x)).join('')}</div>`:empty(t('No savings planned for this month.')))}
  ${(()=>{const mv=Object.values(D.items).filter(x=>x.kind==='move'&&x.month===m&&(sc==='family'?x.scope!=='personal':x.scope==='personal'&&x.owner===who)).sort((a,b)=>(b.ts||0)-(a.ts||0));
     return mv.length?sec(t('Money moved between items'),`<div class="list">${mv.map(x=>`<div class="item ${st(x)==='rejected'?'dim':''}"><div class="t"><div><b>${esc(moveTxt(x))}</b><div class="mut">${fmtD(new Date(x.ts||Date.now()).toISOString().slice(0,10))} · ${esc(nm(x.by))}${x.note?' · '+esc(x.note):''}${x.type==='borrow'?' · '+(debtOfMove(x)&&debtLeft(debtOfMove(x))<=0?t('returned'):t('to be returned')):''}</div></div><div style="text-align:right"><div class="amt">${money(x.amt)}</div>${st(x)!=='approved'?chip(st(x)):''}</div></div>${itemActs(x)}</div>`).join('')}</div>`):''})()}
  ${log.length||!plan?sec(t('Money records'),log.length?spendTable(log):empty(t('Nothing recorded this month.'))):''}`;
}
const debtBtn=(sc,who)=>{const o=sum(debtsFor(sc,who,'out'),debtLeft),i=sum(debtsFor(sc,who,'in'),debtLeft);return`<button data-act="bview" data-k="debts">💳 ${t('Debts')}${o||i?` <span class="mut">(${o?t('we owe')+' '+money(o):''}${o&&i?' · ':''}${i?t('owed to us')+' '+money(i):''})</span>`:''}</button>`};
function vDebts(){const sc=ui.scope,who=sc==='personal'?pwho():null,plan=planning();
  const out=debtsFor(sc,who,'out'),inn=debtsFor(sc,who,'in'),to=sum(out,debtLeft),ti=sum(inn,debtLeft);
  const btns=plan?[`<button class="pri" data-act="form" data-f="plandebt">${t('Plan debt repayment')}</button>`,`<button class="pri" data-act="form" data-f="plandebt" data-dir="in">${t('Plan money to receive back')}</button>`]
    :[`<button class="pri" data-act="form" data-f="paydebt">${t('Repay a debt')}</button>`,`<button class="pri" data-act="form" data-f="receive">${t('Receive money back')}</button>`,`<button data-act="form" data-f="lend">${t('Lend money')}</button>`];
  return`${rulesCard()}<div class="sec">${phaseBanner()}</div>
  <div class="sec row sp"><h2>${t('Debts')}</h2><div class="row">${scopeSeg()}${pwhoSel()}<button class="sm" data-act="bview" data-k="">‹ ${t('Back to budget')}</button></div></div>${privNote()}
  <div class="sec row">${btns.join('')}</div>
  <div class="sec figs"><div class="fig"><span class="mut">${t('We owe')}</span><b class="${to?'neg':''}">${money(to)}</b></div><div class="fig"><span class="mut">${t('Owed to us')}</span><b>${money(ti)}</b></div><div class="fig"><span class="mut">${t('Net')}</span><b class="${ti-to<0?'neg':'pos'}">${money(ti-to)}</b></div></div>
  <p class="sec mut">${plan?t('Planning: set aside money in this month’s budget to repay debts, and plan the money people will pay back to you.'):t('Execution: record what you actually repaid or received. Part payments are fine — the rest stays here until it is settled.')}</p>
  ${debtList(out,sc,plan,'out')}${debtList(inn,sc,plan,'in')}`}
function debtList(ds,sc,plan,dir){ds=ds.slice().sort((a,b)=>a.date.localeCompare(b.date));const open=ds.filter(d=>debtLeft(d)>0),done=ds.filter(d=>debtLeft(d)<=0);
  const row=d=>{const left=debtLeft(d),old=d.kind==='old'||d.kind==='oldin'||daysTo(d.date)<-90,pl=Object.values(D.items).filter(l=>l.kind==='budget'&&(l.debt===d.id||l.rec===d.id)&&l.month===month&&st(l)!=='rejected');
   return`<div class="item"><div class="t"><div><b>${esc(d.creditor)}</b>${old&&left>0?` <span class="chip no">${t('Old')}</span>`:''}<div class="mut">${esc(t(DEBTK[d.kind]||'Debt'))}${d.what?' · '+esc(d.what):''} · ${fmtD(d.date,{day:'numeric',month:'short',year:'numeric'})}${d.for&&sc==='family'?' · '+esc(nm(d.for)):''}</div>
   ${(d.payments||[]).length?`<div class="mut">${dir==='in'?t('Received'):t('Paid')}: ${d.payments.map(x=>money(x.amt)+' ('+fmtD(x.date)+')').join(', ')}</div>`:''}${pl.length?`<div class="mut">${dir==='in'?t('Planned to receive in'):t('Planned repayment in')} ${monLabel(month)}: ${money(sum(pl,l=>l.amt))}${pl.some(l=>st(l)==='pending')?' · '+t('awaiting approval'):''}</div>`:''}</div>
   <div style="text-align:right"><div class="amt">${money(left)}</div><div class="mut">${t('of')} ${money(d.amt)}</div></div></div>
   <div class="acts">${left>0?(plan?(d.kind==='internal'?'':`<button class="sm" data-act="form" data-f="plandebt" data-id="${d.id}" data-dir="${dir}">${t('Plan')}</button>`):`<button class="sm pri" data-act="form" data-f="${dir==='in'?'receive':'paydebt'}" data-id="${d.id}">${dir==='in'?t('Receive'):t('Pay')}</button>`):''}${moreBtn((isAdmin()||d.by===actId)?`<button data-act="deldebt" data-id="${d.id}">${t('Delete')}</button>`:'')}</div></div>`};
  return sec(dir==='in'?t('Owed to us — money people will pay back'):t('We owe'),(open.length?`<div class="list">${open.map(row).join('')}</div>`:empty(dir==='in'?t('Nobody owes you money. When you lend money or pay for someone who will pay back, it appears here.'):t('No debts. Loans and unpaid services you record appear here until they are fully paid.')))+(done.length?`<details style="margin-top:10px"><summary>${t('Fully settled')} (${done.length})</summary><div class="list" style="margin-top:8px">${done.map(row).join('')}</div></details>`:''),
   `<button class="sm" data-act="form" data-f="olddebt" data-dir="${dir}">+ ${dir==='in'?t('Add money owed to us'):t('Add a debt')}</button>`)}
function spendTable(rows){
  return`<table class="stack"><thead><tr><th>${t('When')}</th><th>${t('Member')}</th><th>${t('Item')}</th><th class="n">${t('Amount')}</th><th>${t('Status')}</th><th>${t('Reason / note')}</th><th></th></tr></thead><tbody>${rows.map(s=>`<tr><td>${fmtD(s.date)}${s.time?' · '+esc(s.time):''}</td><td>${esc(nm(s.for||s.by))}</td><td>${esc(spendName(s))}${s.what?' · '+esc(s.what):''}${s.ext?`<div class="mut">${t('Paid by')} ${esc(s.ext.name)}${s.ext.loan?' · '+t('loan'):' · '+t('not family money')}</div>`:''}${s.loan?`<div class="mut">${t('Loan from')} ${esc(s.loan.name)}</div>`:''}${s.pspace?`<div class="mut">${t('Personal spending of')} ${esc(nm(s.for||s.by))} · ${t('paid from the family item')}</div>`:''}${s.forOther?`<div class="mut">${t('For')} ${esc(s.forOther.name)} · ${s.forOther.refund?t('will pay back'):t('no refund')}</div>`:''}${s.meal?`<div class="mut">${esc(mealTxt(s.meal))}</div>`:''}</td><td class="n">${s.dir==='in'?'+':''}${money(s.amt)}</td><td>${s.status==='pending'?chip('pending'):s.status==='rejected'?chip('rejected'):yn(s.followed)}</td><td>${esc([s.reason,s.note].filter(Boolean).join(' · '))}</td><td>${(isAdmin()||(s.by===actId&&(s.status!=='ok'||s.priv||s.personal)))?`<button class="sm link" data-act="delrec" data-c="spend" data-id="${s.id}">${t('Delete')}</button>`:''}</td></tr>`).join('')}</tbody></table>`}

/* ================= GIVING ================= */
function vGiving(){
  const m=month,sc=ui.scope,lines=items('budget').filter(i=>i.month===m&&i.group==='giving'&&(sc==='family'?i.scope!=='personal':i.scope==='personal'&&i.owner===pwho()));
  const byCat={};lines.filter(l=>st(l)==='approved').forEach(l=>{const k=catLabel(l);byCat[k]=byCat[k]||{b:0,g:0};byCat[k].b+=Number(l.amt)||0;byCat[k].g+=lineSpent(l)});
  const fl=moneyFlow(m,sc,sc==='personal'?pwho():null),ug=fl.ugive;
  const tb=sum(Object.values(byCat),x=>x.b),tg=sum(Object.values(byCat),x=>x.g)+ug;
  const ms=sc==='personal'?[]:uniq(lines.map(l=>l.member||''));
  return`<div class="sec">${phaseBanner()}</div><div class="sec row sp"><h2>${t('Giving & contributions')}</h2><div class="row">${scopeSeg()}${pwhoSel()}</div></div>${privNote()}<div class="sec row">${planning()?`<button class="pri" data-act="form" data-f="budget" data-g="giving">${addLbl('Plan a contribution','Suggest a contribution')}</button>`:`<button class="pri" data-act="form" data-f="spend" data-g="giving">${t('Record a contribution')}</button>`}</div>
  <p class="mut">${t('Tithe, offerings, church contributions, weddings, send-offs, funerals, other social contributions and contingencies — budgeted for each member.')}</p>
  <div class="sec figs"><div class="fig"><span class="mut">${t('Planned income (Budget)')}</span><b>${money(fl.s.pin)}</b></div><div class="fig"><span class="mut">${t('Budgeted for giving')}</span><b>${money(tb)}</b><span class="mut">${pct(tb,fl.s.pin)}% ${t('of income')}</span></div>
   <div class="fig"><span class="mut">${t('Received so far (Budget)')}</span><b>${money(fl.s.ain)}</b></div><div class="fig"><span class="mut">${t('Given so far')}</span><b>${money(tg)}</b><span class="mut">${pct(tg,fl.s.ain)}% ${t('of money received')}</span></div><div class="fig"><span class="mut">${t('Left to give')}</span><b class="${tb-tg<0?'neg':''}">${money(tb-tg)}</b></div></div>
  <p class="sec mut">${t('Giving is paid from the same income as the budget: what is planned here lowers the budget balance, and what is given lowers the money left from income received.')}</p>
  ${Object.keys(byCat).length?sec(t('By type'),`<div class="card">${Object.entries(byCat).map(([k,v])=>`<div class="hbar"><span>${esc(k)}</span><div class="tr"><i style="width:${pct(v.g,Math.max(v.b,v.g))}%;background:var(--teal)"></i></div><span>${money(v.g)} / ${money(v.b)}</span></div>`).join('')}</div>`):''}
  ${ms.length?ms.map(mm=>sec(mm?esc(nm(mm)):t('Whole family'),`<div class="list">${lines.filter(l=>(l.member||'')===mm).map(l=>lineCard(l)).join('')}</div>`)).join(''):sec(t('Contributions'),lines.length?`<div class="list">${lines.map(l=>lineCard(l)).join('')}</div>`:empty(t('No contributions planned for this month yet.')))}`;
}

/* ================= GOALS ================= */
function actRow(a){
  const d=today(),rs=effResp(a,d),base=a.resp||[],plan=planning();const u=actUnits(a,[maxS(a.start,month+'-01'),range('month',month)[1]]);
  const tr=Object.values(D.transfers).filter(x=>x.act===a.id&&x.status==='accepted'&&x.end>=d);
  const ok=st(a)==='approved',canLog=ok&&a.start<=d&&(isAdmin()||rs.includes(actId)||base.includes(actId));
  const prim=(canLog?`<button class="sm pri" data-act="form" data-f="log" data-id="${a.id}">${t('Record')}</button>`:'')+(ok&&a.freq!=='once'&&base.includes(actId)?`<button class="sm" data-act="form" data-f="transfer" data-id="${a.id}">${t('Ask someone to cover')}</button>`:'');
  const more=isAdmin()&&ok?`<button data-act="form" data-f="assign" data-id="${a.id}">${t('Change who is responsible')}</button>`:'';
  const bl=linkedLines(a.id).filter(l=>l.month===month&&st(l)!=='rejected'),paidX=sum(Object.values(D.spend).filter(x=>x.act===a.id&&x.date.slice(0,7)===month&&counted(x)),x=>x.amt),owedX=sum(Object.values(D.debts).filter(d=>d.dir!=='in'&&d.kind==='service'&&d.what===a.title),debtLeft);
  const money_=bl.length||paidX||owedX?`<div class="mut">${bl.length?t('Budget')+' '+money(sum(bl,l=>lineAvail(l)))+' · ':''}${t('paid')} ${money(paidX)}${bl.length?' · '+t('left')+' '+money(sum(bl,l=>lineAvail(l))-sum(bl,l=>lineSpent(l))):''}${owedX?' · '+t('still owed')+' '+money(owedX):''}</div>`:'';
  return`<div class="act ${st(a)==='rejected'?'dim':''}"><div class="t"><div><b>${esc(a.title)}</b> ${!ok?chip(st(a)):''}<div class="mut">${esc(schedTxt(a))} · ${rs.map(nm).map(esc).join(', ')||'—'}${tr.length?' · '+tr.map(x=>esc(nm(x.to))+' '+t('covering for')+' '+esc(nm(x.from))+' '+t('until')+' '+fmtD(x.end)).join('; '):''}</div>${money_}</div>${u.units?`<span class="chip">${pct(u.done,u.units)}%</span>`:''}</div>
  ${itemActs(a,prim,more)}</div>`}
function goalCard(g,depth=0){
  const p=Math.round(goalProgress(g)*100),kids=items('goal').filter(k=>k.parent===g.id&&scopeMatch(k)).sort((a,b)=>a.start.localeCompare(b.start));
  const acts=items('activity').filter(a=>a.goal===g.id);const sc=g.score,live=g.end>=today(),ok=st(g)==='approved';
  const inds=(g.indicators||[]).filter(x=>x.name);
  const prim=live&&st(g)!=='rejected'?`<button class="sm" data-act="form" data-f="goal" data-parent="${g.id}">+ ${t('Sub-goal')}</button><button class="sm" data-act="form" data-f="activity" data-goal="${g.id}">+ ${t('Activity')}</button>`:'';
  const more=isAdmin()&&ok?`<button data-act="form" data-f="score" data-id="${g.id}">${t('Review score')}</button>`:'';
  return`<div class="item goal lvl${Math.min(depth,3)} ${st(g)==='rejected'?'dim':''}"><div class="t"><div><b>${esc(g.title)}</b><div class="mut">${t('By')} ${fmtD(g.end)}${g.rep?' · '+esc(schedTxt(g)):''}${g.who?.length?' · '+g.who.map(nm).map(esc).join(', '):''}${g.scope==='personal'&&isAdmin()?' · '+t('personal')+' · '+esc(nm(g.owner)):''}</div></div>${!ok?chip(st(g)):''}</div>
  ${g.desc?`<div class="mut">${esc(g.desc)}</div>`:''}
  ${inds.length?`<div class="mut">${t('Measured by')}: ${inds.map(x=>esc(x.name)+(x.type==='number'&&x.target?' ('+esc(x.target)+' '+esc(x.unit||'')+')':'')).join('; ')}</div>`:''}
  ${ok?`${bar(p)}<div class="mut">${t('Progress')}: ${p}%${sc?` · ${t('Review score')}: ${sc.pct}%`:''}</div>`:''}
  ${g.hnote?`<div class="mut">${t('Head’s note')}: ${esc(g.hnote)}</div>`:''}
  ${itemActs(g,prim,more)}
  ${acts.length?`<div class="acts-list">${acts.map(actRow).join('')}</div>`:''}
  ${kids.length?`<div class="kids">${kids.map(k=>goalCard(k,depth+1)).join('')}</div>`:''}</div>`}
function vGoals(){
  const gs=items('goal').filter(g=>scopeMatch(g)),ids=new Set(gs.map(g=>g.id)),td=today();
  const roots=gs.filter(g=>!g.parent||!ids.has(g.parent));
  const cur=roots.filter(g=>g.end>=td).sort((a,b)=>a.end.localeCompare(b.end)),past=roots.filter(g=>g.end<td).sort((a,b)=>b.end.localeCompare(a.end));
  return`<div class="sec row sp"><h2>${t('Goals')}</h2><div class="row">${scopeSeg()}${pwhoSel()}</div></div>${privNote()}
  <p class="sec mut">${t('Goals follow their own deadlines, not the monthly budget phases.')}</p>
  <div class="sec row"><button class="pri" data-act="form" data-f="goal">${addLbl('Add goal','Suggest a goal')}</button><button data-act="form" data-f="log">${t('Record activity')}</button></div>
  <div class="sec list">${cur.length?cur.map(g=>goalCard(g)).join(''):empty(t('No goals yet. Add a goal, then add its sub-goals and activities.'))}</div>
  ${past.length?`<details class="sec"><summary>${t('Past goals')} (${past.length})</summary><div class="list" style="margin-top:10px">${past.map(g=>goalCard(g)).join('')}</div></details>`:''}`;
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
  return`<div class="sec row sp"><h3>${t('Activities done')}</h3>${seg('achper',per,[['day',t('Daily')],['week',t('Weekly')],['month',t('Monthly')],['quarter',t('Quarterly')],['year',t('Yearly')]])}</div>
  <div class="sec row"><button class="sm" data-act="achnav" data-n="-1" aria-label="${t('Previous')}">‹</button><b style="min-width:12em;text-align:center">${esc(perLabel(per,key))}</b><button class="sm" data-act="achnav" data-n="1" aria-label="${t('Next')}">›</button><button class="sm" data-act="achnav" data-n="0">${t('Today')}</button>
   <label class="inline">${t('Show')} <select id="achWho" data-act-change="achwho">${whoList.map(([k,l])=>opt(k,l,k===who)).join('')}</select></label></div>
  <div class="sec figs"><div class="fig"><span class="mut">${t('Scheduled activities')}</span><b>${units}</b></div><div class="fig"><span class="mut">${t('Done')}</span><b>${done}</b></div><div class="fig"><span class="mut">${t('Achievement rate')}</span><b class="${pct(done,units)>=70?'pos':units&&pct(done,units)<40?'neg':''}">${pct(done,units)}%</b></div></div>
  ${sec(t('Activities'),rows.length?`<table class="stack"><thead><tr><th>${t('Activity')}</th><th>${t('Goal')}</th><th>${t('Schedule')}</th><th class="n">${t('Done')}</th><th class="n">%</th></tr></thead><tbody>${rows.map(({a,u})=>`<tr><td>${esc(a.title)}</td><td>${esc(D.items[a.goal]?.title)}</td><td>${esc(schedTxt(a))}</td><td class="n">${u.done}/${u.units}</td><td class="n">${pct(u.done,u.units)}%</td></tr>`).join('')}</tbody></table>`:empty(t('No activities scheduled in this period.')))}
  ${who==='family'&&Object.keys(byM).length?sec(t('Contribution of each member to family tasks'),`<div class="card">${Object.entries(byM).map(([id,[d,u]])=>`<div class="hbar"><span>${esc(nm(id))}</span><div class="tr"><i style="width:${pct(d,u)}%;background:var(--ok)"></i></div><span>${d}/${u} · ${pct(d,u)}%</span></div>`).join('')}</div>`):''}
  ${sec(t('Goals'),goals.length?`<table class="stack"><thead><tr><th>${t('Goal')}</th><th>${t('Period')}</th><th class="n">${t('From records')}</th><th class="n">${t('Review score')}</th></tr></thead><tbody>${goals.map(g=>`<tr><td>${esc(g.title)}</td><td>${fmtD(g.start)} – ${fmtD(g.end)}</td><td class="n">${Math.round(goalProgress(g)*100)}%</td><td class="n">${g.score?g.score.pct+'%':'—'}</td></tr>`).join('')}</tbody></table>`:empty(t('No goals in this period.')))}
  ${misses.length?sec(t('Missed, with reasons'),`<table class="stack"><thead><tr><th>${t('Date')}</th><th>${t('Member')}</th><th>${t('Activity')}</th><th>${t('Reason')}</th></tr></thead><tbody>${misses.map(l=>`<tr><td>${fmtD(l.date)}</td><td>${esc(nm(l.for))}</td><td>${esc(D.items[l.act]?.title)}</td><td>${esc(l.note)}</td></tr>`).join('')}</tbody></table>`):''}`;
}
const activeAndInactive=()=>members();

/* ================= MEALS ================= */
const mealSc=(i,sc,who)=>sc==='personal'?i.scope==='personal'&&i.owner===(who||actId):i.scope!=='personal';
const mealTxt=m=>{const ps=Object.entries(m.per||{}).filter(([,v])=>v>0),gs=(m.guests||[]).filter(g=>g.amt>0);return[...ps.map(([k,v])=>nm(k)+' '+money(v)),...gs.map(g=>g.name+' ('+t('guest')+') '+money(g.amt))].join(', ')};
function mealCount(per,key,dow){if(per==='day')return 1;const R=range(per,key);let n=0;for(let d=R[0];d<=R[1];d=addDays(d,1))if(dow===''||dow==null||+dow===dowIdx(d))n++;return n}
function planFor(d,sc='family',who){
  const o={};items('meal').filter(i=>st(i)==='approved'&&mealSc(i,sc,who)).forEach(i=>{let hit=false;if(i.per==='day')hit=i.key===d;else if(i.per==='week')hit=i.key===isoWeek(d)&&(i.dow===''||i.dow==null||+i.dow===dowIdx(d));else hit=i.key===d.slice(0,7)&&(i.dow===''||i.dow==null||+i.dow===dowIdx(d));if(hit){const s=i.slot==='Other'?(i.slotOther||t('Other')):t(i.slot);(o[s]||(o[s]=[])).push(i)}});return o}
function menuCard(d,sc='family',who){const p=planFor(d,sc,who);const logs=Object.values(D.cook).filter(c=>c.date===d&&(sc==='personal'?c.scope==='personal'&&(c.owner||c.by)===(who||actId):c.scope!=='personal'));
  const rows=uniq([...Object.keys(p),...logs.map(l=>l.slot==='Other'?l.slotOther:t(l.slot))]);
  return`<div class="card">${rows.length?rows.map(s=>{const l=logs.find(x=>(x.slot==='Other'?x.slotOther:t(x.slot))===s);return`<p style="margin:6px 0"><b>${esc(s)}:</b> ${(p[s]||[]).map(i=>esc(i.dish)+(i.how==='buy'?' <span class="chip">'+t('bought')+'</span>':'')).join(' '+t('or')+' ')||`<span class="mut">${t('no plan')}</span>`} ${l?' · '+(l.bought?t('bought'):t('cooked'))+' '+esc(l.cooked)+(l.cost?' · '+money(l.cost):'')+' '+yn(l.followed):''}</p>`}).join(''):`<p class="mut">${t('No approved menu for this day.')}</p>`}</div>`}
function vMeals(){
  const sc=ui.scope,who=sc==='personal'?pwho():null;
  const R=range('month',month);const wk=ui.mealWeek||(inter([today(),today()],R)?isoWeek(today()):isoWeek(R[0]));const ws=weekStart(wk),days=[...Array(7)].map((_,i)=>addDays(ws,i));
  const sug=items('meal').filter(i=>inter(range(i.per,i.key),R)&&mealSc(i,sc,who)).sort((a,b)=>(b.ts||0)-(a.ts||0));
  const logs=Object.values(D.cook).filter(c=>c.date.slice(0,7)===month&&(sc==='personal'?c.scope==='personal'&&(c.owner||c.by)===who:c.scope!=='personal')).sort((a,b)=>b.date.localeCompare(a.date));
  return`<div class="sec">${phaseBanner()}</div>
  <div class="sec row sp"><h2>${t('Meal plan')}</h2><div class="row">${scopeSeg()}${pwhoSel()}</div></div>${privNote()}
  <div class="sec row">${planning()?`<button class="pri" data-act="form" data-f="meal">${sc==='personal'||isAdmin()?t('Plan a meal'):t('Suggest a meal')}</button>`:`<button class="pri" data-act="form" data-f="cook">${t('Record a meal')}</button>`}</div>
  ${sec(t('Today'),menuCard(today(),sc,who))}
  ${sec(esc(perLabel('week',wk)),`<div class="days">${days.map(d=>{const p=planFor(d,sc,who);return`<div class="card day ${d===today()?'today':''}"><h3>${fmtD(d,{weekday:'long',day:'numeric',month:'short'})}</h3>${Object.entries(p).map(([s,l])=>`<p><span class="mut">${esc(s)}:</span> ${l.map(i=>esc(i.dish)).join(' '+t('or')+' ')}</p>`).join('')||`<p class="mut">${t('No plan')}</p>`}</div>`}).join('')}</div>`,`<div class="row"><button class="sm" data-act="mweek" data-n="-1" aria-label="${t('Previous week')}">‹</button><button class="sm" data-act="mweek" data-n="1" aria-label="${t('Next week')}">›</button></div>`)}
  ${sec(t('Meal suggestions'),`<div class="list">${sug.length?sug.map(i=>`<div class="item ${st(i)==='rejected'?'dim':''}"><div class="t"><div><b>${esc(itemTitle(i))}</b><div class="mut">${esc(itemSub(i))}${i.dow!==''&&i.dow!=null&&i.per!=='day'?' · '+t(DOWS[+i.dow]):''} · ${t('by')} ${esc(nm(i.by))}</div>${i.how==='buy'&&i.buy?`<div class="mut">${t('Bought')} · ${esc(mealTxt(i.buy))} · ${t('budget')} ${money(i.buyTotal||0)}</div>`:''}</div>${chip(st(i))}</div>${i.note?`<div class="mut">${esc(i.note)}</div>`:''}${itemActs(i)}</div>`).join(''):empty(t('No meal suggestions yet.'))}</div>`)}
  ${sec(t('Cooking log'),logs.length?`<table class="stack"><thead><tr><th>${t('Date')}</th><th>${t('Meal')}</th><th>${t('Cooked')}</th><th>${t('Stock used')}</th><th>${t('Plan')}</th><th>${t('Reason')}</th><th>${t('By')}</th></tr></thead><tbody>${logs.map(c=>`<tr><td>${fmtD(c.date)}</td><td>${esc(c.slot==='Other'?c.slotOther:t(c.slot))}</td><td>${esc(c.cooked)}${c.bought?`<div class="mut">${t('Bought')} · ${money(c.cost||0)}</div>`:''}</td><td>${esc((c.used||[]).map(u=>(D.stock[u.item]?.name||'?')+' '+fmtQ(u.qty,u.unit)).join(', '))}</td><td>${yn(c.followed)}</td><td>${esc(c.reason)}</td><td>${esc(nm(c.by))}</td></tr>`).join('')}</tbody></table>`:empty(t('No cooking recorded this month.')))}`;
}

/* ================= STOCK ================= */
function vStock(){
  const sc=ui.scope,who=sc==='personal'?pwho():null,cats=stockCats(),c=ui.stockCat;const all=stockVisible(sc,who);const fs=sc==='family';
  const list=c==='shop'||c==='requests'?[]:all.filter(s=>s.cat===c).sort((a,b)=>(low(b)-low(a))||a.name.localeCompare(b.name));
  const counts=Object.fromEntries(cats.map(([k])=>[k,all.filter(s=>s.cat===k&&(low(s)||(s.cat==='medicine'&&expiring(s)))).length]));
  const reqs=fs?Object.values(D.requests).sort((a,b)=>(b.ts||0)-(a.ts||0)):[];if(!fs&&c==='requests')ui.stockCat='food';
  const head=`<div class="sec row sp"><h2>${fs?t('Home stock'):t('My stock')}</h2><div class="row">${scopeSeg()}${pwhoSel()}</div></div>${privNote()}<div class="sec row"><button class="pri" data-act="form" data-f="stockitem" data-cat="${c==='shop'||c==='requests'?'food':c}">${t('Add item')}</button>${planning()||!fs?'':`<button data-act="form" data-f="request">${t('Ask for something')}</button>`}</div>
  <div class="sec chips">${[...cats.map(([k,l])=>[k,t(l)+(counts[k]?' ⚠'+counts[k]:'')]),['shop',t('Shopping list')],...(fs?[['requests',t('Requests')+(reqs.filter(r=>r.status==='open').length?' ('+reqs.filter(r=>r.status==='open').length+')':'')]]:[])].map(([k,l])=>`<button class="chipbtn" data-act="stockcat" data-k="${k}" aria-pressed="${c===k}">${esc(l)}</button>`).join('')}</div>`;
  if(c==='requests')return head+sec(t('Requests for missing or low items'),reqs.length?`<div class="list">${reqs.map(r=>`<div class="item"><div class="t"><div><b>${esc(r.name)}</b> · ${esc(fmtQ(r.qty,r.unit))}<div class="mut">${esc(catName(r.cat))} · ${t('asked by')} ${esc(nm(r.by))} · ${fmtD(new Date(r.ts).toISOString?ymd(new Date(r.ts)):today())}${r.reason?' · '+esc(r.reason):''}</div></div>${chip(r.status)}</div>${isAdmin()&&r.status==='open'?`<div class="acts"><button class="sm pri" data-act="reqbought" data-id="${r.id}">${t('Mark as bought')}</button><button class="sm" data-act="reqdecline" data-id="${r.id}">${t('Decline')}</button></div>`:''}</div>`).join('')}</div>`:empty(t('No requests.')));
  if(c==='shop'){const lows=all.filter(low);const open=reqs.filter(r=>r.status==='open');
    return head+sec(t('Shopping list'),(lows.length||open.length)?`<table class="stack"><thead><tr><th>${t('Item')}</th><th>${t('Category')}</th><th>${t('In stock')}</th><th>${t('Alert level')}</th><th>${t('Why')}</th></tr></thead><tbody>${lows.map(s=>`<tr><td>${esc(s.name)}</td><td>${esc(catName(s.cat))}</td><td>${esc(fmtQ(s.qty,unitOf(s)))}</td><td>${esc(fmtQ(s.threshold,unitOf(s)))}</td><td>${t('Low stock')}</td></tr>`).join('')}${open.map(r=>`<tr><td>${esc(r.name)}</td><td>${esc(catName(r.cat))}</td><td>—</td><td>${esc(fmtQ(r.qty,r.unit))}</td><td>${t('Requested by')} ${esc(nm(r.by))}</td></tr>`).join('')}</tbody></table>`:empty(t('Nothing to buy right now.')))}
  const med=c==='medicine',own=fs&&['medicine','clothing','school'].includes(c);
  return head+sec(catName(c),list.length?`<table class="stack"><thead><tr><th>${t('Item')}</th><th class="n">${t('In stock')}</th><th class="n">${t('Alert level')}</th>${own?`<th>${t('Belongs to')}</th>`:''}${med?`<th>${t('Use')}</th>`:''}${med||c==='food'?`<th>${t('Expiry')}</th>`:''}<th></th></tr></thead><tbody>${list.map(s=>`<tr class="${low(s)?'lowrow':''}"><td><b>${esc(s.name)}</b>${s.notes?`<div class="mut">${esc(s.notes)}</div>`:''}</td><td class="n">${esc(fmtQ(s.qty,unitOf(s)))}${low(s)?' ⚠':''}</td><td class="n">${s.threshold?esc(fmtQ(s.threshold,unitOf(s))):'—'}</td>${own?`<td>${s.owner?esc(nm(s.owner)):t('Family')}</td>`:''}${med?`<td>${s.status==='active'?t('Currently taking'):t('Stored for emergency')}</td>`:''}${med||c==='food'?`<td>${s.expiry?`<span class="${expiring(s)?'neg':''}">${fmtD(s.expiry)}${daysTo(s.expiry)<0?' ('+t('expired')+')':''}</span>`:'—'}</td>`:''}<td><div class="row"><button class="sm" data-act="form" data-f="restock" data-id="${s.id}">${t('Add')}</button><button class="sm" data-act="form" data-f="use" data-id="${s.id}">${t('Use')}</button>${moreBtn(`<button data-act="form" data-f="stockitem" data-id="${s.id}">${t('Edit')}</button>`+(isAdmin()?`<button data-act="delrec" data-c="stock" data-id="${s.id}">${t('Delete')}</button>`:''))}</div></td></tr>`).join('')}</tbody></table>`:empty(t('No items in this category yet. Add the first one.')))
   +sec(t('Recent movements'),stockMoves(c,all));
}
function stockMoves(c,all){const ids=new Set(all.map(s=>s.id));const mv=Object.values(D.moves).filter(m=>D.stock[m.item]?.cat===c&&ids.has(m.item)).sort((a,b)=>(b.ts||0)-(a.ts||0)).slice(0,30);
  return mv.length?`<table class="stack"><thead><tr><th>${t('Date')}</th><th>${t('Item')}</th><th class="n">${t('Change')}</th><th>${t('Why')}</th><th>${t('By')}</th></tr></thead><tbody>${mv.map(m=>`<tr><td>${fmtD(m.date)}</td><td>${esc(D.stock[m.item]?.name)}</td><td class="n">${m.delta>0?'+':''}${esc(fmtQ(m.delta,m.unit))}</td><td>${t(({bought:'Bought',found:'Already at home',gift:'Gift',paidby:'Paid by someone outside the family',insurance:'Insurance',used:'Used',cooked:'Cooked',adjust:'Corrected'})[m.reason]||m.reason)}${m.note?' · '+esc(m.note):''}</td><td>${esc(nm(m.by))}</td></tr>`).join('')}</tbody></table>`:empty(t('No movements yet.'))}
async function moveStock(itemId,delta,unit,reason,note,date){
  const s=D.stock[itemId];if(!s)throw new Error(t('Item not found'));
  let q=convert(Number(delta),unit,s.unit);if(q==null)throw new Error(t('That unit cannot be converted to')+' '+unitOf(s));
  const nq=Math.round((Number(s.qty||0)+q)*1000)/1000;
  await updateDoc(fref(s.priv?'priv':'stock',itemId),{qty:nq,updatedAt:Date.now()});s.qty=nq;
  const mid_=uid();await put('moves',mid_,{id:mid_,item:itemId,delta:q,unit:s.unit,reason,note:note||'',by:actId,date:date||today(),ts:Date.now(),priv:!!s.priv});
}

/* ================= CHARTS ================= */
const kfmt=v=>{const a=Math.abs(v);return a>=1e9?+(v/1e9).toFixed(1)+'B':a>=1e6?+(v/1e6).toFixed(1)+'M':a>=1e3?Math.round(v/1e3)+'k':String(Math.round(v))};
function niceMax(v){if(v<=0)return 1;const p=Math.pow(10,Math.floor(Math.log10(v)));return[1,2,4,6,8,10].map(x=>x*p).find(x=>x>=v)}
function colChart(labels,series,line,label){
  const W=420,H=230,L=40,B=26,T=10,n=labels.length,cw=(W-L-6)/n;const mx=niceMax(Math.max(1,...series.flatMap(x=>x.vals),...(line?line.vals:[])));
  const y=v=>T+(H-T-B)*(1-v/mx);const bw=Math.max(3,Math.min(14,(cw-4)/series.length));let g='';
  for(let k=0;k<=4;k++){const v=mx*k/4;g+=`<line x1="${L}" x2="${W-4}" y1="${y(v)}" y2="${y(v)}" class="gl"/><text x="${L-6}" y="${y(v)+4}" text-anchor="end" class="ax">${kfmt(v)}</text>`}
  labels.forEach((lb,i)=>{const x0=L+i*cw+(cw-bw*series.length)/2;series.forEach((se,j)=>{const v=se.vals[i]||0;if(v>0)g+=`<rect x="${x0+j*bw}" y="${y(v)}" width="${bw-1}" height="${Math.max(0,H-B-y(v))}" rx="2" style="fill:${se.color}"><title>${esc(lb)} · ${esc(se.name)}: ${esc(money(v))}</title></rect>`});
    if(n<=7||i%2===0)g+=`<text x="${L+i*cw+cw/2}" y="${H-8}" text-anchor="middle" class="ax">${esc(lb)}</text>`});
  if(line){const pts=line.vals.map((v,i)=>v>0?`${L+i*cw+cw/2},${y(v)}`:'').filter(Boolean);g+=`<polyline points="${pts.join(' ')}" class="ln" style="stroke:${line.color}"/>`+line.vals.map((v,i)=>v>0&&`<circle cx="${L+i*cw+cw/2}" cy="${y(v)}" r="3" style="fill:${line.color}"><title>${esc(labels[i])} · ${esc(line.name)}: ${esc(money(v||0))}</title></circle>`).filter(Boolean).join('')}
  const leg=[...series,...(line?[{...line,ln:1}]:[])].map(x=>`<span><i class="${x.ln?'lnk':''}" style="background:${x.color}"></i>${esc(x.name)}</span>`).join('');
  return`<figure class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label||'')}">${g}</svg><figcaption>${leg}</figcaption></figure>`}
function donut(parts,label){const tot=sum(parts,x=>x[1]);if(!tot)return'';let a=0,g='';const R0=60,C=2*Math.PI*R0;
  parts.forEach(([l,v,c])=>{if(!v)return;const d=v/tot*C;g+=`<circle r="${R0}" cx="80" cy="80" fill="none" stroke-width="26" style="stroke:${c}" stroke-dasharray="${d} ${C-d}" stroke-dashoffset="${-a}" transform="rotate(-90 80 80)"><title>${esc(l)}: ${esc(money(v))}</title></circle>`;a+=d});
  return`<figure class="chart donut"><svg viewBox="0 0 160 160" role="img" aria-label="${esc(label||'')}">${g}<text x="80" y="76" text-anchor="middle" class="ax">${t('Total')}</text><text x="80" y="96" text-anchor="middle" class="dv" style="font-size:${tot>=1e7?13:16}px">${Math.round(tot).toLocaleString('en-US')}</text></svg><figcaption>${parts.filter(x=>x[1]).map(([l,v,c])=>`<span><i style="background:${c}"></i>${esc(l)} · ${pct(v,tot)}% · ${money(v)}</span>`).join('')}</figcaption></figure>`}
const MONS=y=>[...Array(12)].map((_,i)=>y+'-'+String(i+1).padStart(2,'0'));
const monShort=k=>new Date(k+'-15').toLocaleDateString(locale(),{month:'short'});
function kindOfSpend(s){const l=s.line&&D.items[s.line];if(l)return l.group==='giving'?'Giving':l.dir==='in'?'Income':priOf(l);if(s.dir==='in')return'Income';return GIVC.includes(s.cat)&&!PRI[s.cat]?'Giving':PRI[s.cat]||'Want'}
function yearMoney(y,f){const ks=MONS(y),rec=spendVisible().filter(s=>s.date.slice(0,4)===y&&counted(s)&&f(s));
  return{ks,inc:ks.map(k=>sum(rec.filter(s=>s.date.slice(0,7)===k&&s.dir==='in'),s=>s.amt)),out:ks.map(k=>sum(rec.filter(s=>s.date.slice(0,7)===k&&s.dir!=='in'),s=>s.amt))}}
function nwsParts(sp){const o={Need:0,Want:0,Saving:0,Giving:0};sp.filter(s=>s.dir!=='in').forEach(s=>{const k=kindOfSpend(s);if(o[k]!=null)o[k]+=s.amt});
  return[[t('Needs'),o.Need,'var(--teal)'],[t('Wants'),o.Want,'var(--amb)'],[t('Savings'),o.Saving,'var(--ok)'],[t('Giving'),o.Giving,'var(--plum)']]}

/* ================= EXPORT ================= */
const csvq=v=>{v=v==null?'':String(v);return/[",\n;]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v};
const varName=(p,x)=>(p+'_'+String(x).toLowerCase().replace(/&/g,'and').replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,'')).slice(0,32);
const pKey=(d,g)=>g==='day'?d:g==='month'?d.slice(0,7):d.slice(0,4);
function periodsBetween(from,to,g){const out=[];if(g==='day'){let d=from;while(d<=to&&out.length<4000){out.push(d);d=addDays(d,1)}}
  else if(g==='month'){let k=from.slice(0,7);while(k<=to.slice(0,7)){out.push(k);k=keyOf('month',shiftPeriod('month',k+'-01',1))}}
  else for(let y=+from.slice(0,4);y<=+to.slice(0,4);y++)out.push(String(y));return out}
function pRange(k,g,from,to){const r=g==='day'?[k,k]:g==='month'?range('month',k):[k+'-01-01',k+'-12-31'];return[maxS(r[0],from),r[1]<to?r[1]:to]}
async function exportData(f){
  const set=f.get('set'),g=f.get('gran'),from=f.get('from'),to=f.get('to'),who=f.get('who');
  if(!from||!to||to<from)throw new Error(t('Check the dates: “To” must be after “From”.'));
  const famOK=isAdmin()||acc('reports');const W=famOK?who:actId;
  const mf=s=>W==='all'?true:W==='family'?!s.personal:(s.for||s.by)===W;
  const ps=periodsBetween(from,to,g);let rows=[];
  if(set==='money'||set==='records'){
    const rec=spendVisible().filter(s=>s.date>=from&&s.date<=to&&mf(s)).sort((a,b)=>a.date.localeCompare(b.date));
    if(set==='records'){rows.push(['period','date','type','category','item','member','amount','currency','status','in_plan','personal','need_want_saving','reason','note']);
      rec.forEach(s=>{const k=kindOfSpend(s);rows.push([pKey(s.date,g),s.date,s.dir==='in'?'income':k==='Giving'?'contribution':'spending',isOther(s.cat)&&s.catOther?s.catOther:s.cat||'',spendName(s),nm(s.for||s.by),s.dir==='in'?s.amt:-s.amt,cur(),s.status||'ok',s.line?1:0,s.personal?1:0,s.dir==='in'||k==='Giving'?'':k.toLowerCase(),s.reason||'',s.note||''])})}
    else{const ok=rec.filter(counted);const ic=uniq(ok.filter(s=>s.dir==='in').map(s=>s.cat||'Other income')),oc=uniq(ok.filter(s=>s.dir!=='in').map(s=>s.cat||'Other'));
      const lines=items('budget').filter(l=>st(l)==='approved'&&(W==='all'||(W==='family'?l.scope!=='personal':l.scope==='personal'&&l.owner===W)));
      rows.push(['period','income','spending','needs','wants','savings','giving','unplanned_spending','records',...(g==='day'?[]:['planned_income','planned_spending']),...ic.map(c=>varName('inc',c)),...oc.map(c=>varName('out',c))]);
      ps.forEach(k=>{const r=ok.filter(s=>pKey(s.date,g)===k),o=r.filter(s=>s.dir!=='in'),i_=r.filter(s=>s.dir==='in');const kk=x=>sum(o.filter(s=>kindOfSpend(s)===x),s=>s.amt);
        const pl=g==='day'?[]:(()=>{const L=lines.filter(l=>g==='month'?l.month===k:l.month.slice(0,4)===k);return[sum(L.filter(l=>l.dir==='in'),l=>l.amt),sum(L.filter(l=>l.dir!=='in'),l=>l.amt)]})();
        rows.push([k,sum(i_,s=>s.amt),sum(o,s=>s.amt),kk('Need'),kk('Want'),kk('Saving'),kk('Giving'),sum(o.filter(s=>!s.line),s=>s.amt),r.length,...pl,...ic.map(c=>sum(i_.filter(s=>(s.cat||'Other income')===c),s=>s.amt)),...oc.map(c=>sum(o.filter(s=>(s.cat||'Other')===c),s=>s.amt))])})}}
  else if(set==='acts'){const ms=W==='family'||W==='all'?members():[D.members[W]].filter(Boolean);
    const acts=items('activity').filter(a=>st(a)==='approved'&&(W==='family'?a.scope!=='personal':true));
    rows.push(['period','member','scheduled','done','rate_pct']);
    ps.forEach(k=>{const R=pRange(k,g,from,to);let TU=0,TD=0;ms.forEach(m=>{const u=acts.filter(a=>inter([a.start,a.end],R)).map(a=>actUnits(a,R,m.id));const su=sum(u,x=>x.units),sd=sum(u,x=>x.done);TU+=su;TD+=sd;if(su)rows.push([k,m.name,su,sd,pct(sd,su)])});if(ms.length>1)rows.push([k,'ALL',TU,TD,pct(TD,TU)])})}
  else{rows.push(['period','date','item','category','change','unit','reason','note','by']);
    Object.values(D.moves).filter(m=>m.date>=from&&m.date<=to&&D.stock[m.item]).sort((a,b)=>a.date.localeCompare(b.date)).forEach(m=>{const it=D.stock[m.item];rows.push([pKey(m.date,g),m.date,it.name,catName(it.cat),m.delta,m.unit,m.reason,m.note||'',nm(m.by)])})}
  if(rows.length<2)throw new Error(t('There is no data for these choices.'));
  const name=`uchumika-${set}-${g}-${from}_${to}.csv`.replace(/[^a-z0-9._-]/gi,'-');
  await saveFile(name,rows.map(r=>r.map(csvq).join(',')).join('\r\n'));toast(t('Exported')+' '+(rows.length-1)+' '+t('rows'))}
async function saveBlob(name,blob,mime){
  if(Capacitor.isNativePlatform()){const b64=await new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(String(r.result).split(',')[1]);r.onerror=rej;r.readAsDataURL(blob)});
    const r=await Filesystem.writeFile({path:name,data:b64,directory:Directory.Cache});await Share.share({title:name,files:[r.uri],dialogTitle:t('Save or send the file')});return}
  const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),8000)}
async function saveFile(name,text){const data='\ufeff'+text;
  if(Capacitor.isNativePlatform()){const r=await Filesystem.writeFile({path:name,data,directory:Directory.Cache,encoding:Encoding.UTF8});await Share.share({title:name,files:[r.uri],dialogTitle:t('Save or send the file')});return}
  const url=URL.createObjectURL(new Blob([data],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),5000)}

/* ================= REPORTS ================= */
function bars(rows,fmt,color){const mx=Math.max(1,...rows.map(r=>Math.max(r[1],r[2]||0)));
  return rows.map(([l,v,v2])=>`<div class="hbar"><span>${esc(l)}</span><div class="tr" style="flex-direction:column;height:${v2!=null?18:12}px;gap:2px;background:none">${v2!=null?`<i style="width:${v2/mx*100}%;background:var(--line);height:8px;border-radius:4px"></i>`:''}<i style="width:${v/mx*100}%;background:${color||'var(--teal)'};height:${v2!=null?8:12}px;border-radius:4px"></i></div><span>${fmt(v)}${v2!=null?' / '+fmt(v2):''}</span></div>`).join('')}
const catOf=s=>{const l=s.line&&D.items[s.line];return l?catLabel(l):isOther(s.cat)&&s.catOther?s.catOther:t(s.cat||'Other')};
initInsights({lineAvail,t,money,monLabel,fmtD,today,nm,range,keyOf,shiftPeriod,pd,ymd,addDays,daysTo,sum,uniq,members,actUnits,inter,isOther,PRI,spendVisible,kindOfSpend,items,st,lineSpent,debtLeft,itemTitle,spendName,catOf,lineAvail,lineLeft,lineName,
  get D(){return D},get actId(){return actId},get fam(){return fam}});
const insWhose=()=>{const famOK=isAdmin()||acc('reports');const w=ui.ins.whose;if(w==='me'||(famOK&&(w==='family'||D.members[w])))return w;return famOK&&famSp('budget')?'family':'me'};
const insF=()=>({R:presetRange(ui.ins.p,month,ui.ins.from,ui.ins.to),whose:insWhose(),type:ui.ins.type,cat:ui.ins.cat,unplanned:ui.ins.unplanned});
function vInsights(){
  const famOK=isAdmin()||acc('reports'),F=insF(),A=analyze(F),I=ui.ins;
  const whoOpts=[...(famOK?[['family',t('The family')]]:[]),['me',t('My personal money')],...(famOK?members().filter(m=>m.id!==actId).map(m=>[m.id,m.name]):[])];
  const catsAll=uniq(spendVisible().filter(x=>x.date>=F.R[0]&&x.date<=F.R[1]).map(catOf)).sort();
  const kb=(l,v,neg)=>`<div class="fig"><span class="mut">${l}</span><b class="${neg?'neg':''}">${v}</b></div>`;
  return`<div class="sec card filters"><div class="row">
   <label class="inline">${t('Period')} <select data-act-change="insp">${[['month',monLabel(month)],['last',t('Last month')],['quarter',t('This quarter')],['ytd',t('This year so far')],['year',t('Whole year')+' '+month.slice(0,4)],['custom',t('Choose dates')]].map(([k,l])=>opt(k,l,I.p===k)).join('')}</select></label>
   ${I.p==='custom'?`<label class="inline">${t('From')} <input type="date" data-act-change="insfrom" value="${esc(I.from||F.R[0])}"></label><label class="inline">${t('To')} <input type="date" data-act-change="insto" value="${esc(I.to||F.R[1])}"></label>`:''}
   <label class="inline">${t('Whose')} <select data-act-change="inswho">${whoOpts.map(([k,l])=>opt(k,l,F.whose===k)).join('')}</select></label>
   <label class="inline">${t('Type')} <select data-act-change="instype">${[['all',t('All')],['Income',t('Income')],['Need',t('Needs')],['Want',t('Wants')],['Saving',t('Savings')],['Giving',t('Giving')]].map(([k,l])=>opt(k,l,I.type===k)).join('')}</select></label>
   <label class="inline">${t('Category')} <select data-act-change="inscat">${opt('all',t('All'))}${catsAll.map(c=>opt(c,c,I.cat===c)).join('')}</select></label>
   <label class="inline chk2"><input type="checkbox" data-act-change="insunpl" ${I.unplanned?'checked':''}> ${t('Only unplanned')}</label></div>
   <div class="row" style="margin-top:10px"><button class="pri" data-act="form" data-f="pdf" data-id="view">⬇ ${t('Download this report (PDF)')}</button>${famOK&&famSp('budget')?`<button data-act="form" data-f="pdf" data-id="family">⬇ ${t('Full family report for the review (PDF)')}</button>`:''}<button data-act="form" data-f="pdf" data-id="me">⬇ ${t('My own report (PDF)')}</button></div></div>
  <div class="sec figs">${kb(t('Money in'),money(A.tIn))}${kb(t('Money out'),money(A.tOut))}${kb(t('Saved'),money(A.tSaved))}${kb(t('Given'),money(A.tGive)+(A.pGive?' / '+money(A.pGive):''))}${kb(t('Balance'),money(A.tIn-A.tOut),A.tIn-A.tOut<0)}${kb(t('Savings rate'),A.tEarned?pct(A.tSaved,A.tEarned)+'%':'—')}${kb(t('Budget used'),pct(A.tOut,A.pOut)+'%',A.pOut&&A.tOut>A.pOut)}</div>
  ${A.loansIn||A.repaidToUs||A.extGift?`<p class="sec mut">${[A.loansIn?t('Money in includes borrowed money')+': '+money(A.loansIn):'',A.repaidToUs?t('Money paid back to us')+': '+money(A.repaidToUs):'',A.extGift?t('Paid for us by people outside the family (not our money)')+': '+money(A.extGift):''].filter(Boolean).join(' · ')}</p>`:''}
  ${sec(t('Where money may be leaking'),A.leaks.length?`<div class="list">${A.leaks.map(l=>`<div class="item leak"><div class="t"><div><b>${esc(l.title)}</b><div class="mut">${esc(l.detail)}</div></div><div class="amt">${money(l.amt)}</div></div></div>`).join('')}</div>`:empty(t('No leaks found in this period. Well done.')))}
  ${sec(t('Suggestions to cut costs and save more'),`<ul class="steps">${(A.sug.length?A.sug:[t('Keep recording every spending so the family sees where the money goes.')]).map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`)}
  ${A.unspent.length?sec(t('Money left unspent in budget items'),`<div class="list">${A.unspent.slice(0,10).map(x=>`<div class="item"><div class="t"><div><b>${esc(itemTitle(x.l))}</b><div class="mut">${monLabel(x.l.month)} · ${t('budget')} ${money(lineAvail(x.l))} · ${t('spent')} ${money(lineSpent(x.l))}</div></div><div class="amt">${money(x.left)}</div></div></div>`).join('')}</div><p class="mut">${t('Unspent money is not carried forward in the Budget tab; decide at the review whether it goes to savings or next month’s plan.')}</p>`):''}
  ${sec(t('Where the money goes'),A.cats.length?`<div class="card">${bars(A.cats.slice(0,12),money)}</div>`:empty(t('No spending recorded.')))}
  ${A.tSpend?sec(t('Needs, wants and savings'),`<div class="card">${donut([[t('Needs'),A.needs,'var(--teal)'],[t('Wants'),A.wants,'var(--amb)'],[t('Savings'),A.tSaved,'var(--ok)'],[t('Giving'),A.tGive,'var(--plum)']],t('Spending by type'))}</div>`):''}
  ${sec(t('Highest spending'),A.top.length?spendTable(A.top):empty(t('No spending recorded.')))}
  ${A.moves.length||A.underB.length||A.overB.length?sec(t('Money moved between budget items'),`${A.moves.length?`<div class="list">${A.moves.map(x=>`<div class="item"><div class="t"><div><b>${esc(moveTxt(x))}</b><div class="mut">${monLabel(x.month)}${x.note?' · '+esc(x.note):''}</div></div><div class="amt">${money(x.amt)}</div></div></div>`).join('')}</div>`:''}
   ${A.underB.length?`<p><b>${t('Under-budgeted')}:</b> ${A.underB.map(x=>esc(itemTitle(x.l))+' +'+money(x.amt)).join(', ')}</p>`:''}${A.overB.length?`<p><b>${t('Over-budgeted')}:</b> ${A.overB.slice(0,6).map(x=>esc(itemTitle(x.l))+(x.gave?' · '+t('gave')+' '+money(x.gave):'')+(x.left?' · '+t('left')+' '+money(x.left):'')).join('; ')}</p>`:''}`):''}
  ${A.owe.length||A.recv.length?sec(t('Debts and money owed to us'),`<div class="figs">${kb(t('We owe'),money(A.tOwe),A.tOwe>0)}${kb(t('Owed to us'),money(A.tRecv))}</div><p class="mut">${[...A.owe.map(d=>t('We owe')+' '+d.creditor+' '+money(debtLeft(d))),...A.recv.map(d=>d.creditor+' '+t('owes us')+' '+money(debtLeft(d)))].map(esc).join(' · ')}</p>`):''}
  ${A.rec.length?sec(t('All records in this view')+' ('+A.rec.length+')',`<details><summary>${t('Show')}</summary>${spendTable(A.rec.slice().sort((a,b)=>b.date.localeCompare(a.date)))}</details>`):''}`}
function vReports(){
  const famOK=isAdmin()||acc('reports');const part=ui.repPart==='personal'&&!ui.repSet?'insights':(famOK||['insights','personal','ach'].includes(ui.repPart)?ui.repPart:'insights');
  const parts=[['insights',t('Money insights')],['personal',t('My report')],...(famOK?[['family',t('Family')],['member',t('A member')]]:[]),['ach',t('Activities')]];
  let body='';
  if(part==='insights')body=vInsights();
  else if(part==='personal')body=personalReport(actId,true);
  else if(part==='member'){const who=ui.repWho&&D.members[ui.repWho]?ui.repWho:(members().find(m=>m.id!==actId)||{}).id;
    body=`<div class="sec"><label class="inline">${t('Member')} <select data-act-change="repwho">${members().filter(m=>m.id!==actId).map(m=>opt(m.id,m.name,m.id===who)).join('')}</select></label></div>`+(who?personalReport(who,false):'')}
  else if(part==='ach')body=vAch();
  else body=familyReport();
  return`<div class="sec row sp"><h2>${t('Reports')}</h2>${seg('reppart',part,parts)}</div><div class="sec row"><button data-act="form" data-f="export">${t('Export data')}</button>${isAdmin()&&part==='family'?`<button data-act="form" data-f="review">${t('Record a family review')}</button>`:''}</div>${body}`;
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
  ${(()=>{const y=month.slice(0,4),ym=yearMoney(y,s=>(s.for||s.by)===mid);return sec(t('Income and spending in')+' '+y,colChart(MONS(y).map(monShort),[{name:t('Received'),vals:ym.inc,color:'var(--teal)'},{name:t('Spent'),vals:ym.out,color:'var(--amb)'}],null,t('Income and spending by month')))})()}
  ${ok.some(s=>s.dir!=='in')?sec(t('Where the money went'),`<div class="card">${donut(nwsParts(ok),t('Spending by type'))}</div>`):''}
  ${sec(t('Spending by item'),Object.keys(byCat).length?`<div class="card">${bars(Object.entries(byCat).sort((a,b)=>b[1]-a[1]),money)}</div>`:empty(t('No spending recorded.')))}
  ${plines.length?sec(t('Personal budget'),`<div class="card">${bars(plines.map(l=>[itemTitle(l),lineSpent(l),l.amt]),money)}</div>`):''}
  ${sec(t('Personal goals'),goals.length?`<div class="list">${goals.map(g=>`<div class="item"><b>${esc(g.title)}</b>${bar(goalProgress(g)*100)}<div class="mut">${t('Progress from records')}: ${Math.round(goalProgress(g)*100)}%${g.score?' · '+t('Review score')+': '+g.score.pct+'%':''}</div></div>`).join('')}</div>`:empty(self?t('You have no personal goals this month.'):t('No personal goals shared with you.')))}
  ${sec(t('Family tasks'),fam_.length?`<table class="stack"><thead><tr><th>${t('Activity')}</th><th>${t('Goal')}</th><th class="n">${t('Done')}</th></tr></thead><tbody>${fam_.map(({a,u})=>`<tr><td>${esc(a.title)}</td><td>${esc(D.items[a.goal]?.title)}</td><td class="n">${u.done}/${u.units}</td></tr>`).join('')}</tbody></table>`:empty(t('No family tasks this month.')))}
  ${sp.length?sec(t('Spending log'),spendTable(sp)):''}`}
function familyReport(){
  const m=month,R=range('month',m);const out=[];
  if(acc('budget')){const fl=moneyFlow(m,'family'),s0=fl.s,s={...s0,pout:fl.pall,aout:fl.aall,lines:[...s0.lines,...fl.g.lines],sp:[...s0.sp,...fl.g.sp]};const lines=s.lines.filter(l=>l.dir!=='in');
    const rows=lines.map(l=>[itemTitle(l),lineSpent(l),l.amt]);const un=sum(s.sp.filter(x=>!x.line&&x.dir!=='in'),x=>x.amt);if(un)rows.push([t('Not in the plan'),un,0]);
    const byM={};s.sp.filter(x=>x.dir!=='in').forEach(x=>{const k=x.for||x.by;byM[k]=(byM[k]||0)+x.amt});
    const dev=spendVisible().filter(x=>x.date.slice(0,7)===m&&(!x.followed||x.status!=='ok'));
    out.push(`<div class="sec figs"><div class="fig"><span class="mut">${t('Budget used')}</span><b class="${s.aout>s.pout?'neg':''}">${pct(s.aout,s.pout)}%</b></div><div class="fig"><span class="mut">${t('Spent')}</span><b>${money(s.aout)}</b></div><div class="fig"><span class="mut">${t('Income received')}</span><b>${money(s.ain)}</b></div><div class="fig"><span class="mut">${t('Balance')}</span><b class="${s.pout-s.aout<0?'neg':''}">${money(s.pout-s.aout)}</b></div></div>`,
      (()=>{const y=m.slice(0,4),ym=yearMoney(y,x=>!x.personal),pl=MONS(y).map(k=>sum(items('budget').filter(l=>l.month===k&&st(l)==='approved'&&l.scope!=='personal'&&l.dir!=='in'),l=>l.amt));
        return sec(t('Income and spending in')+' '+y,colChart(MONS(y).map(monShort),[{name:t('Income received'),vals:ym.inc,color:'var(--teal)'},{name:t('Spent'),vals:ym.out,color:'var(--amb)'}],{name:t('Planned spending'),vals:pl,color:'var(--ink)'},t('Family income and spending by month')))})(),
      s.sp.some(x=>x.dir!=='in')?sec(t('Where the money went this month'),`<div class="card">${donut(nwsParts(s.sp),t('Spending by type'))}</div>`):'',
      sec(t('Budget vs actual'),`<div class="card"><p class="mut" style="margin:0 0 6px">${t('Coloured bar is spent; grey is the budget.')}</p>${rows.length?bars(rows,money):''}</div>`),
      sec(t('Spending by member'),Object.keys(byM).length?`<div class="card">${bars(Object.entries(byM).map(([k,v])=>[nm(k),v]),money)}</div>`:empty(t('No spending recorded.'))),
      sec(t('Deviations, over-budget and unplanned purchases'),dev.length?spendTable(dev):empty(t('All spending followed the plan.'))))}
  if(acc('giving')){const g=items('budget').filter(l=>l.month===m&&l.group==='giving'&&st(l)==='approved');if(g.length){const byT={};g.forEach(l=>{const k=catLabel(l);byT[k]=byT[k]||[0,0];byT[k][0]+=lineSpent(l);byT[k][1]+=Number(l.amt)||0});out.push(sec(t('Giving & contributions'),`<div class="card">${bars(Object.entries(byT).map(([k,v])=>[k,v[0],v[1]]),money)}</div>`))}}
  const gs=items('goal').filter(g=>st(g)==='approved'&&g.scope!=='personal'&&inter(gRange(g),R));
  out.push(sec(t('Family goals'),gs.length?`<table class="stack"><thead><tr><th>${t('Goal')}</th><th>${t('Deadline')}</th><th class="n">${t('From records')}</th><th class="n">${t('Review score')}</th></tr></thead><tbody>${gs.map(g=>`<tr><td>${esc(g.title)}</td><td>${fmtD(g.end)}</td><td class="n">${Math.round(goalProgress(g)*100)}%</td><td class="n">${g.score?g.score.pct+'%':'—'}</td></tr>`).join('')}</tbody></table>`:empty(t('No family goals this month.'))));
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
  <div class="sec"><table class="stack"><thead><tr><th>${t('Name')}</th><th>${t('Position')}</th><th>${t('Email (username)')}</th><th>${t('Status')}</th><th>${t('Can open')}</th><th></th></tr></thead><tbody>${ms.map(m=>`<tr><td>${esc(m.name)}${m.head?` <span class="chip">${t('Head')}</span>`:m.id===fam.deputyMid?` <span class="chip">${t('Assistant head')}</span>`:''}</td><td>${esc(posTxt(m))}</td><td>${esc(m.email||'—')}</td><td>${esc(status(m))}</td><td>${m.head||m.id===fam.deputyMid?t('Everything'):m.inactive?t('Recorded by the heads'):[...SPACE_TABS.filter(k=>spaceOfM(m,k)!=='none').map(k=>t(SPACEN[k])+(spaceOfM(m,k)==='both'?'':' ('+(spaceOfM(m,k)==='personal'?t('personal'):t('family'))+')')),...['reports','chat'].filter(k=>m.access?.[k]).map(k=>t(SECS.find(x=>x[0]===k)[1]))].join(', ')||t('Home only')}</td><td><div class="row"><button class="sm" data-act="form" data-f="member" data-id="${m.id}">${t('Edit')}</button>${m.head?'':`${m.email&&!m.inactive?`<button class="sm" data-act="invite" data-id="${m.id}">${m.invitedAt?t('Resend invitation'):t('Send invitation')}</button>`:''}<button class="sm" data-act="viewas" data-id="${m.id}">${t('Act as')}</button>${headUser()||m.id!==fam.deputyMid?`<button class="sm" data-act="delmember" data-id="${m.id}">${t('Remove')}</button>`:''}`}</div></td></tr>`).join('')}</tbody></table></div>
  <div class="sec grid">
   <div class="card"><h3>${t('Family review routine')}</h3><p style="margin:8px 0">${esc(reviewTxt())}</p><p class="mut">${t('Next')}: ${esc(nextReviewDate()?fmtRev(nextReviewDate()):'—')}</p><button class="sm" data-act="settings">⚙️ ${t('Change in settings')}</button></div>
   <div class="card"><h3>${t('Assistant household head')}</h3><p style="margin:8px 0">${fam.deputyMid?esc(nm(fam.deputyMid)):t('None')}</p><p class="mut">${t('Can do everything the head does. Only the head can change this, in settings.')}</p></div>
   <div class="card"><h3>${monLabel(month)}</h3><p style="margin:8px 0">${phase(month)==='execution'?t('Execution phase'):t('Planning phase')}</p><p class="mut">${t('Approve items one by one under Approvals. Starting execution does not approve anything automatically.')}</p>${phase(month)==='execution'?`<button class="sm" data-act="reopen">${t('Back to planning')}</button>`:`<button class="sm pri" data-act="execute">${t('Start execution')}</button>`}</div></div>
  ${(()=>{const ch=Object.values(D.items).filter(i=>i.kind==='list'&&i.scope!=='personal'&&st(i)==='approved').sort((a,b)=>(b.ts||0)-(a.ts||0));return ch.length?sec(t('Changes to lists'),`<div class="list">${ch.map(i=>`<div class="item"><div class="t"><div><b>${esc(itemTitle(i))}</b><div class="mut">${esc(itemSub(i))} · ${esc(nm(i.by))}</div></div><button class="sm" data-act="delitem" data-id="${i.id}">${t('Undo')}</button></div></div>`).join('')}</div>`):''})()}
  <div class="sec note"><h3>${t('How members join')}</h3><ol class="steps">
   <li>${t('Add the member with their email and choose what they can open. Tick “Send invitation email”.')}</li>
   <li>${t('They receive an email from noreply@uchumika-1b714.firebaseapp.com titled “Reset your password for Uchumika” (check spam). The link lets them choose their password. Their email is their username.')}</li>
   <li>${t('Members without their own phone (for example young children) are added as inactive. Give them tasks; the heads record their achievements and spending, using “For member” in the forms or “Act as”.')}</li></ol></div>`;
}

/* ================= forms ================= */
let curForm=null;
const goalOpts=(sel,filter)=>items('goal').filter(g=>st(g)!=='rejected'&&(!filter||filter(g))).sort((a,b)=>LVI[a.level]-LVI[b.level]).map(g=>opt(g.id,'  '.repeat(LVI[g.level])+g.title+' · '+t((LEVELS.find(x=>x[0]===g.level)||[])[1])+(g.scope==='personal'?' · '+t('personal'):''),g.id===sel)).join('');
const unitSel=(name,val,sc)=>`<select name="${name}">${listOf('unit',sc,val).map(u=>opt(u,t(u),u===val)).join('')}</select>`;
const forSel=sel=>isAdmin()?`<label>${t('For member')}<select name="for">${memberOpts(sel||actId)}</select></label>`:'';
function scopeSel(v,owner,k){const fa=famSp(k),pe=perSp(k);
  if(!(fa&&pe)){const sc=fa?'family':'personal';return`<input type="hidden" name="scope" value="${sc}"><input type="hidden" name="owner" value="${sc==='personal'?esc(owner||actId):''}">`}
  const ol=isAdmin()?pwhoList():[A()];
  return`<div class="two"><label>${t('Space')}<select name="scope" data-toggle="ownerbox">${opt('family',t('Family space'),v!=='personal')}${opt('personal',t('Personal space'),v==='personal')}</select></label><label class="ownerbox" ${v==='personal'&&ol.length>1?'':'hidden'}>${t('Whose personal space')}<select name="owner">${ol.map(m=>opt(m.id,m.name,m.id===(owner||actId))).join('')}</select></label></div>`}
function newItem(i,kind,f){const scope=f.get('scope')||i?.scope||'family',owner=scope==='personal'?(f.get('owner')||i?.owner||actId):'';
  const pv=scope==='personal'&&(i&&i.owner===owner&&i.scope==='personal'?!!i.priv||privFor(owner):privFor(owner));
  const autoOK=isAdmin()||pv||(scope==='personal'&&owner===actId&&(kind==='goal'||kind==='activity'));
  return{...(i||{}),kind,id:i?.id||uid(),by:i?.by||actId,ts:i?.ts||Date.now(),status:pv?'approved':i?.status&&i.status!=='rejected'?i.status:(autoOK?'approved':'pending'),aud:i?.aud||'all',scope,owner,priv:pv}}
const FORMS={
 budget:{t:(i,o={})=>{const g=i?.group||o.g,inc=(i?.dir||o.dir)==='in',sv=i?isSav(i):!!o.sv;return i?(g==='giving'?t('Edit contribution'):inc?t('Edit income'):sv?t('Edit saving'):t('Edit spending')):(g==='giving'?addLbl('Plan a contribution','Suggest a contribution'):inc?addLbl('Add income','Suggest income'):sv?addLbl('Add saving','Suggest saving'):addLbl('Add spending','Suggest spending'))},
  h:(i,o={})=>{const g=i?.group||o.g||'general',dir=i?.dir||(o.dir==='in'?'in':'out'),inc=dir==='in',giv=g==='giving',sv=i?isSav(i):!!o.sv&&!inc&&!giv;
   const k=giv?'giving':'budget',v=i||{dir,month,group:g,cat:giv?'Tithe':inc?'Salary':sv?'Savings':'Food & groceries',scope:scopeFor(k),owner:scopeFor(k)==='personal'?pwho():''};
   const lk=giv?'giv':inc?'in':sv?'sav':'out',cats=listOf(lk,v.scope,v.cat);const pri=v.pri&&v.pri!=='Saving'?v.pri:(PRI[v.cat]==='Need'?'Need':'Want');
   const planM=phase(v.month)==='planning',later=laterMonths(v.month);
   return`<input type="hidden" name="group" value="${g}"><input type="hidden" name="dir" value="${dir}"><input type="hidden" name="sv" value="${sv?1:''}">
  ${scopeSel(v.scope,v.owner,k)}
  ${giv?`<label class="famonly" ${v.scope==='personal'?'hidden':''}>${t('Whose contribution')}<select name="member">${memberOpts(v.member||actId,t('Whole family'))}</select></label>`:''}
  ${otherSel(t('Category'),'cat',cats,v.cat,v.catOther,true,lk)}
  ${giv?`<label>${t('How is the amount set?')}<select name="pmode" data-showsel="pctbox">${Object.entries(PMODE).map(([k,l])=>opt(k,t(l),(v.pctOf?.mode||'fixed')===k)).join('')}</select></label>
  <div class="pctbox" data-v="income inline bline" ${v.pctOf?'':'hidden'}><div class="two"><label>${t('Percentage')} (%)<input type="number" name="pct" min="0" max="100" step="any" inputmode="decimal" value="${v.pctOf?.pct??10}"></label>
   <label class="pctbox" data-v="inline bline" ${v.pctOf&&v.pctOf.mode!=='income'?'':'hidden'}>${t('Of which item')}<select name="pctLine">${pctLines(v.month,v)}</select></label></div>
   <p class="mut">${t('The amount is worked out from this month’s planned amounts and updates itself when they change.')}</p></div>`:''}
  ${!inc&&!giv&&!sv?`<label class="allowbox" ${v.cat===ALLOW?'':'hidden'}>${t('Which member receives it')}<select name="member">${memberOpts(v.member)}</select></label>`:''}
  <div class="two"><label>${t('Amount for the month')} (${cur()})<input type="text" data-money name="amt" min="0" step="any" inputmode="decimal" ${giv?'':'required'} value="${v.amt??''}"></label><label>${t('Month')}<input type="month" name="month" value="${esc(v.month)}" required ${i?'readonly':''}></label></div>
  ${inc?`<label class="famonly" ${v.scope==='personal'?'hidden':''}>${t('Who earns it')}<select name="earner">${memberOpts(v.earner,t('The family (joint)'))}</select></label>`
   :giv?'':sv?`<label class="famonly" ${v.scope==='personal'?'hidden':''}>${t('Who saves')}<select name="payer">${memberOpts(v.payer||v.resp,t('Family purse'))}</select></label>`
   :`<div class="two"><label>${t('Type')}<select name="pri" id="bPri">${[['Need','Need'],['Want','Want']].map(([k,l])=>opt(k,t(l),k===pri)).join('')}</select></label><label class="famonly" ${v.scope==='personal'?'hidden':''}>${t('Who pays')}<select name="payer">${memberOpts(v.payer||v.resp,t('Family purse'))}</select></label></div>`}
  ${!inc&&!giv&&!sv?`<label class="peronly" ${v.scope==='personal'?'':'hidden'}>${t('Who pays for it?')}<select name="famLine">${opt('',t('My own money'),!v.famLine)}${famItems(v.month).map(l=>opt(l.id,t('The family — budget item')+': '+itemTitle(l)+' · '+money(l.amt)+(famDraw(l).filter(x=>x.id!==v.id).length?' ('+t('shared out')+' '+money(sum(famDraw(l).filter(x=>x.id!==v.id),x=>x.amt))+')':''),l.id===v.famLine)).join('')}</select></label>`:''}
  <label>${t('Description (optional)')}<input name="desc" maxlength="80" value="${esc(v.desc)}"></label>
  ${planM&&later.length?(!i?`<label class="chk"><input type="checkbox" name="rpt" value="1"> ${t('Repeat every month until')} ${monLabel(later.at(-1))}</label>`
   :i.series?`<label class="chk"><input type="checkbox" name="later" value="1" checked> ${t('Also change the later months')} (${monLabel(later[0])} – ${monLabel(later.at(-1))})</label>`:''):''}`},
  save:async(f,i)=>{const dir=f.get('dir'),g=f.get('group'),sv=f.get('sv')==='1';
   const o={...newItem(i,'budget',f),group:g,dir,month:i?.month||f.get('month'),cat:f.get('cat'),catOther:f.get('cat_o')?.trim()||'',desc:(f.get('desc')||'').trim(),amt:+f.get('amt'),pri:dir==='in'||g==='giving'?'':sv?'Saving':(f.get('pri')||''),payer:f.get('payer')||'',earner:f.get('earner')||'',member:f.get('member')||'',resp:''};
   if(g==='giving'){if(o.scope==='personal')o.member=o.owner;const pm=f.get('pmode')||'fixed';
     if(pm==='fixed'){o.pctOf=null;if(!(o.amt>0))throw new Error(t('Enter the amount.'))}
     else{const pct=+f.get('pct');if(!(pct>0))throw new Error(t('Enter the percentage.'));const b=pm==='income'?null:D.items[f.get('pctLine')];if(pm!=='income'&&!b)throw new Error(t('Choose the item the percentage is taken from.'));
       o.pctOf={mode:pm,pct,key:b?lineKey(b):'',akey:b?attrKey(b):'',name:b?itemTitle(b):''};o.amt=pctAmt(o)}}
   if(dir!=='in'&&g!=='giving'&&o.cat!==ALLOW)o.member='';
   o.famLine=o.scope==='personal'&&dir!=='in'&&g!=='giving'&&!sv?(f.get('famLine')||''):'';if(o.famLine)o.payer='';
   if(o.cat===ALLOW){if(!o.member)throw new Error(t('Choose the member who receives the allowance.'));o.scope='family';o.owner=''}
   if(isOther(o.cat)&&!o.catOther)throw new Error(t('Please describe the “Other” category.'));
   if(!isAdmin()&&i&&i.status==='approved')o.status='pending';
   const planM=phase(o.month)==='planning';
   if(!i&&planM&&f.get('rpt')==='1'){o.series=uid();await put('items',o.id,o);for(const m of laterMonths(o.month)){const nid=uid();await put('items',nid,{...o,id:nid,month:m,ts:Date.now(),famLine:o.famLine?famItemFor(m,o.famLine):''}).catch(()=>{})}toast(t('Added to every month until December'));return}
   await put('items',o.id,o);
   if(i?.series&&planM&&f.get('later')==='1'){const keep=['kind','id','by','ts','month','series','status','readers','hnote','score'];
     for(const x of Object.values(D.items).filter(x=>x.series===i.series&&x.month>o.month&&x.id!==o.id)){if(!isAdmin()&&x.by!==actId&&!(x.scope==='personal'&&x.owner===actId))continue;
       const n={...x};for(const k in o)if(!keep.includes(k))n[k]=o[k];if(o.famLine)n.famLine=famItemFor(x.month,o.famLine);if(!isAdmin()&&x.status==='approved'&&!x.priv)n.status='pending';await put('items',x.id,n).catch(()=>{})}}}},
 fund:{t:()=>t('Funding of a personal budget'),h:()=>{const who=pwho();const al=Object.values(D.items).find(x=>x.kind==='budget'&&x.month===month&&x.cat===ALLOW&&x.member===who&&x.scope!=='personal');
   const own=Object.values(D.items).find(x=>x.kind==='budget'&&x.month===month&&x.scope==='personal'&&x.owner===who&&x.dir==='in'&&x.fund);
   return`<p class="mut">${t('Say where this personal budget gets its money: part from the family budget, part from the member’s own efforts.')}</p>
  <label>${t('Member')}<select name="who">${isAdmin()?memberOpts(who):opt(actId,nm(actId),true)}</select></label>
  <div class="two"><label>${t('From the family budget')} (${cur()})<input type="text" data-money name="famAmt" min="0" step="any" inputmode="decimal" value="${al?.amt??''}" ${al&&!isAdmin()&&al.by!==actId?'readonly':''}></label><label>${t('From own efforts')} (${cur()})<input type="text" data-money name="ownAmt" min="0" step="any" inputmode="decimal" value="${own?.amt??''}"></label></div>
  <label>${t('Own income comes from')}<select name="ownCat">${INC.map(c=>opt(c,t(c),c===(own?.cat||'Own earnings'))).join('')}</select></label>
  ${planning()&&laterMonths(month).length?`<label class="chk"><input type="checkbox" name="rpt" value="1" ${al?.series||own?.series?'checked':''}> ${t('Repeat every month until')} ${monLabel(laterMonths(month).at(-1))}</label>`:''}
  <p class="mut">${isAdmin()?t('The family part is added to the family budget as an allowance for this member.'):al&&al.by!==actId?t('The heads set the family part. Ask them if it should change.'):t('The family part goes to the heads for approval.')}</p>`},
  save:async f=>{const who=f.get('who')||actId,fa=+f.get('famAmt')||0,oa=+f.get('ownAmt')||0,rpt=f.get('rpt')==='1',ser=rpt?uid():'';
   const ms=[month,...(rpt?laterMonths(month):[])];
   for(const m of ms){
    const al=Object.values(D.items).find(x=>x.kind==='budget'&&x.month===m&&x.cat===ALLOW&&x.member===who&&x.scope!=='personal');
    const own=Object.values(D.items).find(x=>x.kind==='budget'&&x.month===m&&x.scope==='personal'&&x.owner===who&&x.dir==='in'&&x.fund);
    if(m!==month&&phase(m)!=='planning')continue;
    const lockFam=al&&!isAdmin()&&al.by!==actId;
    if(lockFam){}else if(fa>0){const o={...(al||{}),kind:'budget',id:al?.id||uid(),by:al?.by||actId,ts:al?.ts||Date.now(),group:'general',dir:'out',scope:'family',owner:'',cat:ALLOW,catOther:'',member:who,pri:'Need',desc:t('Personal budget of')+' '+nm(who),month:m,amt:fa,aud:al?.aud||'all',series:ser||al?.series||'',status:isAdmin()?'approved':'pending'};await put('items',o.id,o)}
    else if(al&&(isAdmin()||al.by===actId))await del('items',al.id);
    const pv=own?!!own.priv:privFor(who);
    if(oa>0){const o={...(own||{}),kind:'budget',id:own?.id||uid(),by:own?.by||actId,ts:own?.ts||Date.now(),group:'general',dir:'in',scope:'personal',owner:who,cat:f.get('ownCat'),catOther:'',earner:who,desc:'',month:m,amt:oa,fund:true,aud:own?.aud||'all',series:ser||own?.series||'',priv:pv,status:isAdmin()||pv?'approved':'pending'};await put('items',o.id,o)}
    else if(own&&(isAdmin()||own.by===actId||own.priv))await del('items',own.id)}
   if(rpt)toast(t('Added to every month until December'))}},
 goal:{t:(i,o={})=>i?t('Edit goal'):o.parent?addLbl('Add sub-goal','Suggest sub-goal'):addLbl('Add goal','Suggest a goal'),h:(i,o={})=>{const par=D.items[i?.parent||o.parent]||null;
   const st0=i?.start||(par?maxS(par.start,today()):today()),en0=par?par.end:periodEnd('year',st0);
   const v=i||{start:st0,end:en0,scope:par?.scope||scopeFor('goals'),owner:par?.owner||(scopeFor('goals')==='personal'?pwho():''),who:[actId],indicators:[{}],parent:par?.id||''};
   return`<input type="hidden" name="parent" value="${esc(v.parent||'')}">
  ${par?`<p class="mut">${t('Part of')}: <b>${esc(par.title)}</b></p><input type="hidden" name="scope" value="${esc(par.scope||'family')}"><input type="hidden" name="owner" value="${esc(par.owner||'')}">`:scopeSel(v.scope,v.owner,'goals')}
  <label>${t('Goal')}<input name="title" required maxlength="120" value="${esc(v.title)}"></label>
  <div class="two"><label>${t('Start')}<input type="date" name="start" required value="${esc(v.start)}"></label><label>${t('Deadline')}<input type="date" name="end" required value="${esc(v.end)}"></label></div>
  <label>${t('What exactly is to be achieved? (optional)')}<textarea name="desc" maxlength="500">${esc(v.desc)}</textarea></label>
  <label>${t('How will you know it is achieved?')}</label><div id="inds">${(v.indicators||[]).concat(v.indicators?.length?[]:[{}]).map((x,k)=>indRow(x,k)).join('')}</div>
  <button type="button" class="sm" data-act="addind">+ ${t('Add indicator')}</button>
  <div class="famonly" ${v.scope==='personal'?'hidden':''}><label>${t('Who is responsible')}</label>${checks('who',members().map(m=>[m.id,m.name+(m.inactive?' ('+t('inactive')+')':'')]),v.who||[])}</div>
  ${schedFields(v,'goal')}`},
  save:async(f,i)=>{const names=f.getAll('ind_name'),types=f.getAll('ind_type'),targets=f.getAll('ind_target'),units=f.getAll('ind_unit'),ids=f.getAll('ind_id');
   const indicators=names.map((n,k)=>({id:ids[k]||uid(),name:n.trim(),type:types[k],target:types[k]==='number'?+targets[k]||0:'',unit:units[k]||''})).filter(x=>x.name);
   const o={...newItem(i,'goal',f),title:f.get('title').trim(),desc:f.get('desc').trim(),level:i?.level||'',parent:f.get('parent')||'',start:f.get('start'),end:f.get('end'),indicators,who:f.getAll('who'),...readSched(f,'goal')};
   if(o.scope==='personal')o.who=[o.owner];
   if(o.end<o.start)throw new Error(t('The deadline is before the start date.'));
   const p=D.items[o.parent];if(p&&(o.end>p.end||o.start<p.start))throw new Error(t('A sub-goal must fit within its main goal’s dates')+' ('+fmtD(p.start)+' – '+fmtD(p.end)+').');
   if(!isAdmin()&&i&&i.status==='approved'&&o.scope!=='personal')o.status='pending';await put('items',o.id,o)}},
 activity:{t:i=>i?t('Edit activity'):addLbl('Add activity','Suggest an activity'),h:(i,o={})=>{const gid=i?.goal||o.goal||'';const g=D.items[gid];const v=i||{goal:gid,type:'tick',freq:'once',start:maxS(g?.start||today(),today()),end:g?.end||periodEnd('month',today()),resp:[actId],days:[],dates:[],months:[],time:'08:00',rem:['1d','12h','1h']};return`
  <label>${t('Goal')}<select name="goal" id="aGoal" required>${opt('',t('Choose a goal'))}${goalOpts(v.goal)}</select></label>
  <label>${t('Activity')}<input name="title" required maxlength="120" value="${esc(v.title)}" placeholder="${t('e.g. Water the vegetables')}"></label>
  <div class="two"><label>${t('How it is recorded')}<select name="type">${opt('tick',t('Tick (done / not done)'),v.type==='tick')}${opt('number',t('Number'),v.type==='number')}${opt('text',t('Written statement'),v.type==='text')}</select></label><label>${t('Unit for numbers')}<input name="unit" maxlength="20" value="${esc(v.unit)}" placeholder="${t('e.g. litres, pages')}"></label></div>
  <label>${t('Counts towards indicator')}<select name="ind">${opt('',t('None'))}${(g?.indicators||[]).filter(x=>x.name).map(x=>opt(x.id,x.name,x.id===v.ind)).join('')}</select></label>
  ${schedFields(v,'activity')}
  <label>${t('Who is responsible')}</label>${checks('resp',members().map(m=>[m.id,m.name+(m.inactive?' ('+t('inactive')+')':'')]),v.resp||[])}
  <label class="chk"><input type="checkbox" name="hasB" value="1" data-tog="abox" ${v.budget?'checked':''}> ${t('This activity has a budget (for example to pay someone to do it)')}</label>
  <div class="abox" ${v.budget?'':'hidden'}><div class="two"><label>${t('Amount per month')} (${cur()})<input type="text" data-money name="bAmt" min="0" step="any" inputmode="decimal" value="${v.budget?.amt??''}"></label><label>${t('Spending category')}<select name="bCat">${listOf('out',g?.scope).filter(x=>x!==ALLOW).map(c=>opt(c,t(c),c===(v.budget?.cat||'Household items & repairs'))).join('')}</select></label></div>
  <p class="mut">${t('It is added to the budget (family or personal, like the goal) for each month of the activity until December, and counts in the planned spending.')}</p></div>`},
  save:async(f,i)=>{const g=D.items[f.get('goal')];if(!g)throw new Error(t('Choose a goal.'));
   const o={...newItem(i,'activity',{get:k=>k==='scope'?g.scope:k==='owner'?g.owner:null}),goal:g.id,title:f.get('title').trim(),type:f.get('type'),unit:f.get('unit').trim(),ind:f.get('ind'),...readSched(f,'activity'),resp:f.getAll('resp')};
   if(o.end<o.start)throw new Error(t('The end date is before the start date.'));if(o.end>g.end)o.end=g.end;
   o.budget=f.get('hasB')==='1'&&+f.get('bAmt')>0?{amt:+f.get('bAmt'),cat:f.get('bCat')}:null;
   if(!isAdmin()&&i&&i.status==='approved'&&o.scope!=='personal')o.status='pending';await put('items',o.id,o);await syncActBudget(o)}},
 meal:{t:i=>i?t('Edit meal'):scopeFor('meals')==='personal'||isAdmin()?t('Plan a meal'):t('Suggest a meal'),h:i=>{const v=i||{per:'day',slot:'Dinner',dow:'',scope:scopeFor('meals'),owner:scopeFor('meals')==='personal'?pwho():'',how:'cook'};const anchor=v.key?range(v.per,v.key)[0]:(today().slice(0,7)===month?today():month+'-01');return`
  ${scopeSel(v.scope,v.owner,'meals')}
  <div class="two"><label>${t('Plan for')}<select name="per">${opt('day',t('One day'),v.per==='day')}${opt('week',t('A week'),v.per==='week')}${opt('month',t('The whole month'),v.per==='month')}</select></label><label>${t('Date (or any day in the week / month)')}<input type="date" name="anchor" required value="${esc(anchor)}"></label></div>
  ${otherSel(t('Meal'),'slot',listOf('slot',v.scope,v.slot),v.slot,v.slotOther,true,'slot')}
  <label>${t('On which day (week / month plans)')}<select name="dow">${opt('',t('Every day'),v.dow===''||v.dow==null)}${DOWS.map((d,k)=>opt(String(k),t(d),String(v.dow)===String(k))).join('')}</select></label>
  <label>${t('Dish')}<input name="dish" required maxlength="80" value="${esc(v.dish)}" placeholder="${t('e.g. Ugali, fish and greens')}"></label>
  <label>${t('How')}<select name="how" data-showsel="buybox">${opt('cook',t('Cooked at home'),v.how!=='buy')}${opt('buy',t('Bought ready-made (not cooked)'),v.how==='buy')}</select></label>
  <div class="buybox" data-v="buy" ${v.how==='buy'?'':'hidden'}>${mealBuyFields(v.buy,v.scope,v.owner,t('Budget per person, each time this meal is eaten'))}</div>
  <label>${t('Notes for the cook')}<textarea name="note" maxlength="300">${esc(v.note)}</textarea></label>`},
  save:async(f,i)=>{const per=f.get('per');const o={...newItem(i,'meal',f),per,key:keyOf(per,f.get('anchor')),slot:f.get('slot'),slotOther:f.get('slot_o')?.trim()||'',dow:per==='day'?'':f.get('dow'),dish:f.get('dish').trim(),note:f.get('note').trim(),how:f.get('how')||'cook'};
   if(o.slot==='Other'&&!o.slotOther)throw new Error(t('Please describe the “Other” meal.'));
   if(o.how==='buy'){o.buy=readMealBuy(f,o.scope==='personal'?o.owner:null);const each=mealBuySum(o.buy);if(!each)throw new Error(t('Enter the amount for at least one person.'));o.buyTotal=each*mealCount(per,o.key,o.dow)}else{o.buy=null;o.buyTotal=0}
   await put('items',o.id,o);await syncMealBudget(o)}},
 spend:{t:(i,o={})=>o.dir==='in'?t('Record income'):o.g==='giving'?t('Record a contribution'):o.sv?t('Record saving'):t('Record spending'),h:(i,o={})=>{const giving=o.g==='giving',inc=o.dir==='in',sv=!!o.sv&&!inc&&!giving;const nowT=new Date().toTimeString().slice(0,5);const d=today().slice(0,7)===month?today():month+'-01';
   const k=giving?'giving':'budget',ls=items('budget').filter(l=>l.month===month&&st(l)==='approved'&&(inc?l.dir==='in':l.dir!=='in')&&(giving?l.group==='giving':(l.group||'general')!=='giving')&&(inc||giving||isSav(l)===sv)&&(l.scope!=='personal'?famSp(k):l.owner===actId||(isAdmin()&&pwhoList().some(m=>m.id===l.owner))));
   const sp0=scopeFor(k);return`
  <input type="hidden" name="dir" value="${inc?'in':'out'}">
  <input type="hidden" name="sv" value="${sv?1:''}">
  <label>${inc?t('Income item'):giving?t('Contribution'):sv?t('Saving item'):t('Budget item')}<select name="line" data-toggle-line="1">${ls.map(l=>opt(l.id,itemTitle(l)+(l.member?' · '+nm(l.member):'')+(l.scope==='personal'?(l.owner===actId?' · '+t('my personal'):' · '+nm(l.owner)+' ('+t('personal')+')'):'')+(inc?'':' · '+t('left')+' '+money(lineLeft(l))))).join('')}${opt('',t('Not in the plan'))}</select></label>
  <label>${inc?t('Details (optional)'):t('What exactly? (e.g. electricity, cooking gas)')}<input name="what" maxlength="80"></label>
  <label>${t('Amount')} (${cur()})<input type="text" data-money name="amt" min="0" step="any" inputmode="decimal" required></label>
  <div class="two"><label>${t('Date')}<input type="date" name="date" required value="${d}"></label><label>${t('Time')}<input type="time" name="time" value="${nowT}"></label></div>
  ${isAdmin()?`<label>${inc?t('Who earned it'):sv?t('Who saved'):t('Who paid')}<select name="for">${memberOpts(actId)}</select></label>`:''}
  <div class="unplanned" ${ls.length?'hidden':''}>${(()=>{const lk=giving?'giv':inc?'in':sv?'sav':'out';return otherSel(t('Category'),'cat',listOf(lk,sp0),giving?'Offering':inc?'Other income':sv?'Savings':'Food & groceries','',true,lk)})()}
  ${(()=>{const o=[];if(famSp(k))o.push(['fam',t('Family money')]);if(perSp(k))o.push(['own',t('My own money')]);
     if(perSp(k)&&!inc&&!giving&&!sv)famItems(month).filter(l=>st(l)==='approved').forEach(l=>o.push(['fl:'+l.id,t('The family — budget item')+': '+itemTitle(l)+' · '+t('left')+' '+money(lineLeft(l))]));
     const def=sp0==='personal'?'own':'fam';return`<input type="hidden" name="personal" value="${def==='own'?1:0}"><input type="hidden" name="pfrom" value="">`+(o.length>1?`<label>${inc?t('Whose income is it?'):t('Whose money paid?')}<select name="paysrc" data-act-change="paysrc">${o.map(([v,l])=>opt(v,l,v===def)).join('')}</select></label>`:'')})()}
  ${inc?'':`<label class="whybox">${t('Why was this not in the plan?')}<input name="reason" maxlength="200"></label>`}</div>
  ${inc?`<label class="chk"><input type="checkbox" name="isloan" value="1" data-tog="loanbox"> ${t('This money is a loan — it must be paid back')}</label>
  <div class="loanbox" hidden><label>${t('Lent by (name)')}<input name="lender" maxlength="80" list="people" autocomplete="off"></label></div>`
  :sv?'':`<label class="chk"><input type="checkbox" name="ext" value="1" data-tog="extbox"> ${t('Paid by someone outside the family')}</label>
  <div class="extbox" hidden><label>${t('Who paid (name)')}<input name="extName" maxlength="80" list="people" autocomplete="off"></label><label class="chk"><input type="checkbox" name="loan" value="1"> ${t('It is a loan — we must pay it back')}</label><p class="mut">${t('Family money is not used now. A loan is listed under Debts until it is paid back.')}</p></div>
  ${giving?'':`<label class="chk"><input type="checkbox" name="forO" value="1" data-tog="forobox"> ${t('Spent on someone outside the family')}</label>
  <div class="forobox" hidden><label>${t('For whom (name)')}<input name="forName" maxlength="80" list="people" autocomplete="off"></label><label>${t('Will they pay it back?')}<select name="refund">${opt('1',t('Yes — they will pay it back'))}${opt('0',t('No — it is support, they will not refund'))}</select></label></div>`}`}
  <label>${t('Note (optional)')}<input name="note" maxlength="120"></label>
  ${inc?'':`<p class="mut">${t('Spending above what is left in the budget, or outside the plan, waits for the heads’ approval.')}</p>`}`},
  check:f=>{const ext=f.get('ext')==='1';if(ext&&!String(f.get('extName')||'').trim())return t('Write the name of the person who paid.');if(f.get('forO')==='1'&&!String(f.get('forName')||'').trim())return t('Write the name of the person the money was spent on.');if(f.get('isloan')==='1'&&!String(f.get('lender')||'').trim())return t('Write the name of the person who lent the money.');
   if(f.get('dir')!=='in'&&!ext&&!f.get('line')&&!String(f.get('reason')||'').trim())return t('Please write why this spending was not in the plan.');if(!f.get('line')&&isOther(f.get('cat'))&&!f.get('cat_o')?.trim())return t('Please describe the “Other” category.')},
  save:async f=>{const line=f.get('line'),l=D.items[line],amt=+f.get('amt'),dir=f.get('dir');
   const o={id:uid(),by:actId,for:f.get('for')||actId,ts:Date.now(),dir,date:f.get('date'),time:f.get('time')||'',what:(f.get('what')||'').trim(),amt,line,cat:l?l.cat:f.get('cat'),catOther:l?l.catOther||'':(f.get('cat_o')||'').trim(),personal:l?l.scope==='personal':f.get('personal')==='1',followed:!!line,reason:String(f.get('reason')||'').trim(),note:f.get('note').trim()};
   o.priv=l?!!l.priv:(o.personal&&privFor(o.for));
   // personal spending paid from a family budget item: charged to that family item (family money), shown in the person's space too
   const fl=l&&l.famLine&&D.items[l.famLine]?D.items[l.famLine]:(!l&&o.personal&&f.get('pfrom')?D.items[f.get('pfrom')]:null);
   if(fl&&dir!=='in'){o.pline=l?l.id:'';o.pspace=true;o.line=fl.id;o.cat=fl.cat;o.catOther=fl.catOther||'';o.personal=false;o.priv=false;o.followed=true;o.for=isAdmin()?o.for:actId}
   const L=o.line?D.items[o.line]:null;
   if(f.get('ext')==='1')o.ext={name:String(f.get('extName')).trim(),loan:f.get('loan')==='1'};
   if(f.get('isloan')==='1')o.loan={name:String(f.get('lender')).trim()};
   if(f.get('forO')==='1')o.forOther={name:String(f.get('forName')).trim(),refund:f.get('refund')==='1'};
   o.status='ok';if(dir!=='in'&&!isAdmin()&&!o.ext&&!o.priv){if(!L)o.status='pending';else{const left=Math.min(lineLeft(L),l&&o.pline?lineLeft(l):Infinity);if(amt>left){o.status='pending';o.over=amt-left}}}
   await put('spend',o.id,o);
   const debt=(o.ext&&o.ext.loan)?{kind:'loan',creditor:o.ext.name}:o.loan?{kind:'money',creditor:o.loan.name}:null;
   if(debt)await addDebt({...debt,amt,date:o.date,what:o.what||spendName(o),line:o.dir==='in'?'':line,personal:o.personal,for:o.for,priv:o.priv,spend:o.id});
   if(o.forOther?.refund)await addDebt({dir:'in',kind:'spentfor',creditor:o.forOther.name,amt,date:o.date,what:o.what||spendName(o),personal:o.personal,for:o.for,priv:o.priv,spend:o.id});
   if(o.status==='pending')toast(t('Sent to the heads for approval.'));else if(debt)toast(t('Added to Debts until it is paid back.'))}},
 log:{t:()=>t('Record activity'),h:id=>{const a=D.items[id];const opts=items('activity').filter(x=>st(x)==='approved'&&(isAdmin()||(x.resp||[]).includes(actId)||effResp(x,today()).includes(actId)));
   const v=a||opts[0];if(!v)return`<p class="mut">${t('There are no approved activities for you right now.')}</p>`;return`
  <label>${t('Activity')}<select name="act" data-act-change="logact">${opts.map(x=>opt(x.id,x.title+' · '+(D.items[x.goal]?.title||''),x.id===v.id)).join('')}</select></label>
  <div class="two"><label>${t('Date')}<input type="date" name="date" required value="${today()}"></label>${isAdmin()?`<label>${t('Done by')}<select name="for">${memberOpts(effResp(v,today())[0]||actId)}</select></label>`:''}</div>
  <div id="logInput">${logInput(v)}</div>
  <label>${t('Who did it?')}<select name="how" data-showsel="howbox">${opt('self',t('The person responsible'))}${opt('helped',t('Someone outside the family helped (free)'))}${opt('paid',t('We paid someone else to do it'))}</select></label>
  <div class="howbox" data-v="helped paid" hidden><label>${t('Name of the person who did it')}<input name="helper" maxlength="80" list="people" autocomplete="off"></label></div>
  <div class="howbox" data-v="paid" hidden><div class="two"><label>${t('Amount')} (${cur()})<input type="text" data-money name="hAmt" min="0" step="any" inputmode="decimal"></label><label>${t('Payment')}<select name="hPay">${opt('now',t('Paid now'))}${opt('owed',t('Not yet paid — we owe them'))}</select></label></div>
   <label>${t('Was it in the budget?')}<select name="hLine" id="hLine">${helpLines(v)}</select></label></div>
  <label>${t('Note — and the reason if not done')}<textarea name="note" maxlength="300"></textarea></label>`},
  check:f=>{const a=D.items[f.get('act')];if(!a)return t('Choose an activity.');if(a.type==='tick'&&f.get('done')==='0'&&!f.get('note').trim())return t('Please write why it was not done.');if(a.type==='text'&&!String(f.get('text')||'').trim()&&!f.get('note').trim())return t('Please write the statement.');
   const how=f.get('how');if(how!=='self'&&!String(f.get('helper')||'').trim())return t('Write the name of the person who did it.');if(how==='paid'&&!(+f.get('hAmt')>0))return t('Enter the amount paid.')},
  save:async f=>{const a=D.items[f.get('act')];const how=f.get('how')||'self';
   const o={id:uid(),act:a.id,goal:a.goal,type:a.type,by:actId,for:f.get('for')||actId,date:f.get('date'),done:a.type==='tick'?f.get('done')==='1':undefined,val:a.type==='number'?+f.get('val')||0:undefined,text:a.type==='text'?String(f.get('text')||'').trim():undefined,unit:a.unit||'',note:f.get('note').trim(),ts:Date.now(),priv:!!a.priv};
   if(how!=='self'){o.how=how;o.helper=String(f.get('helper')).trim()}
   if(how==='paid'){const amt=+f.get('hAmt'),hl=f.get('hLine'),l=D.items[hl]||null,personal=l?l.scope==='personal':a.scope==='personal';o.paid=amt;
     const what=t('Paid')+' '+o.helper+' · '+a.title,pv=l?!!l.priv:(personal&&privFor(o.for));
     if(f.get('hPay')==='owed'){o.owed=true;await addDebt({kind:'service',creditor:o.helper,amt,date:o.date,what:a.title,line:hl||'',personal,for:o.for,priv:pv})}
     else{const sp={id:uid(),by:actId,for:o.for,ts:Date.now(),dir:'out',date:o.date,time:'',what,amt,line:hl||'',cat:l?l.cat:(a.budget?.cat||'Household items & repairs'),catOther:'',personal,followed:!!l,reason:l?'':t('Paid help for an activity'),note:'',act:a.id,priv:pv,status:'ok'};
       if(!isAdmin()&&!pv&&(!l||amt>lineLeft(l)))sp.status='pending';await put('spend',sp.id,sp);o.spend=sp.id;if(sp.status==='pending')toast(t('The payment is above the budget, so it waits for the heads’ approval.'))}}
   await put('logs',o.id,o)}},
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
 cook:{t:()=>t('Record a meal'),h:d=>{d=d||today();const sc=scopeFor('meals'),p=planFor(d,sc);const food=stockVisible(sc).filter(s=>s.cat==='food');return`
  <input type="hidden" name="scope" value="${sc}">
  <div class="two"><label>${t('Date')}<input type="date" name="date" required value="${d}"></label><div>${otherSel(t('Meal'),'slot',listOf('slot',sc),'Lunch','',true,'slot')}</div></div>
  <div class="note">${Object.entries(p).map(([s,l])=>`<div><b>${esc(s)}:</b> ${l.map(i=>esc(i.dish)+(i.how==='buy'?' ('+t('bought')+')':'')).join(' '+t('or')+' ')}</div>`).join('')||t('No approved plan for this date.')}</div>
  <label>${t('How')}<select name="how" data-showsel="cookbox">${opt('cook',t('Cooked at home'))}${opt('buy',t('Bought ready-made (not cooked)'))}</select></label>
  <label>${t('What was eaten')}<input name="cooked" required maxlength="100"></label>
  <div class="cookbox" data-v="cook"><label>${t('Stock used (it will be subtracted)')}</label><div id="useRows">${[0,1,2].map(()=>useRow(food)).join('')}</div>
  <button type="button" class="sm" data-act="adduse">+ ${t('Add another item')}</button></div>
  <div class="cookbox" data-v="buy" hidden>${mealBuyFields(null,sc,actId,t('What was spent on each person'))}
   <label>${t('Budget line')}<select name="mline">${buyLines(sc,(()=>{const pm=Object.values(p).flat().find(i=>i.how==='buy');const ml=pm&&linkedLines(pm.id)[0];return ml?.id||items('budget').find(l=>l.month===month&&st(l)==='approved'&&l.cat==='Food & groceries'&&(sc==='personal'?l.scope==='personal':l.scope!=='personal'))?.id})())}</select></label></div>
  <label>${t('Did you follow the plan?')}<select name="followed">${opt('1',t('Yes'))}${opt('0',t('No'))}</select></label>
  <label>${t('Reason for not following the plan')}<textarea name="reason" maxlength="300"></textarea></label>`},
  check:f=>{if(f.get('followed')==='0'&&!f.get('reason').trim())return t('Please write why the plan was not followed.');if(f.get('slot')==='Other'&&!f.get('slot_o')?.trim())return t('Please describe the “Other” meal.');if(f.get('how')==='buy'&&!mealBuySum(readMealBuy(f,f.get('scope')==='personal'?actId:null)))return t('Enter the amount for at least one person.')},
  save:async f=>{const bought=f.get('how')==='buy',sc=f.get('scope')||'family',pv=sc==='personal'&&privFor(actId);
   const its=bought?[]:f.getAll('u_item'),qs=f.getAll('u_qty'),us=f.getAll('u_unit');const used=its.map((x,k)=>({item:x,qty:+qs[k]||0,unit:us[k]})).filter(u=>u.item&&u.qty>0);
   for(const u of used){const s=D.stock[u.item];if(convert(u.qty,u.unit,s.unit)==null)throw new Error(s.name+': '+t('That unit cannot be converted to')+' '+unitOf(s))}
   const o={id:uid(),by:actId,ts:Date.now(),date:f.get('date'),slot:f.get('slot'),slotOther:f.get('slot_o')?.trim()||'',cooked:f.get('cooked').trim(),followed:f.get('followed')==='1',reason:f.get('reason').trim(),used,scope:sc,owner:sc==='personal'?actId:'',priv:pv};
   if(bought){const buy=readMealBuy(f,sc==='personal'?actId:null),amt=mealBuySum(buy),line=f.get('mline'),l=D.items[line],personal=l?l.scope==='personal':(sc==='personal'||buy.from==='own');
     const sp={id:uid(),by:actId,for:actId,ts:Date.now(),dir:'out',date:o.date,time:new Date().toTimeString().slice(0,5),what:t('Meal')+': '+o.cooked,amt,line:line||'',cat:l?l.cat:'Food & groceries',catOther:'',personal,followed:!!l,reason:l?'':t('Bought meal'),note:'',meal:buy,priv:l?!!l.priv:(personal&&privFor(actId)),status:'ok'};
     if(!isAdmin()&&!sp.priv&&(!l||amt>lineLeft(l)))sp.status='pending';await put('spend',sp.id,sp);o.bought=true;o.cost=amt;o.spend=sp.id;if(sp.status==='pending')toast(t('Sent to the heads for approval.'))}
   await put('cook',o.id,o);for(const u of used)await moveStock(u.item,-u.qty,u.unit,'cooked',o.cooked,o.date)}},
 stockitem:{t:i=>i?t('Edit stock item'):scopeFor('stock')==='personal'?t('Add item to my stock'):t('Add item to stock'),h:(i,o={})=>{const v=i||{cat:o.cat||'food',unit:'kg',qty:'',threshold:'',alertTo:[],status:'emergency',scope:scopeFor('stock')};const ps=v.scope==='personal';return`
  <label>${t('Category')}<select name="cat" data-toggle-cat="1">${stockCats().map(([k,l])=>opt(k,t(l),k===v.cat)).join('')}</select></label>
  <label class="otherbox" data-for="cat" ${v.cat==='other'?'':'hidden'}>${t('Please describe')}<input name="catOther" maxlength="60" value="${esc(v.catOther)}"></label>
  <label>${t('Name')}<input name="name" required maxlength="80" value="${esc(v.name)}" placeholder="${t('e.g. Rice, Panadol, School shirt')}"></label>
  <div class="two"><label>${t(i?'Quantity in stock':'Quantity now')}<input type="number" name="qty" min="0" step="any" required value="${v.qty}"></label><label>${t('Unit')}${unitSel('unit',v.unit,v.scope)}</label></div>
  <label class="otherbox" data-for="unit" ${v.unit==='Other'?'':'hidden'}>${t('Please describe the unit')}<input name="unitOther" maxlength="20" value="${esc(v.unitOther)}"></label>
  <label>${t('Alert me when it falls to (0 = no alert)')}<input type="number" name="threshold" min="0" step="any" value="${v.threshold}"></label>
  ${ps?'':`<label>${t('Also alert these members')}</label>${checks('alertTo',activeMembers().filter(m=>!isAdminMid(m.id)).map(m=>[m.id,m.name]),v.alertTo||[])}
  <div class="catbox" data-cats="medicine clothing school" ${['medicine','clothing','school'].includes(v.cat)?'':'hidden'}><label>${t('Belongs to')}<select name="owner">${memberOpts(v.owner,t('Family / shared'))}</select></label></div>`}
  <div class="catbox" data-cats="medicine" ${v.cat==='medicine'?'':'hidden'}><label>${t('Use')}<select name="status">${opt('active',t('Currently taking'),v.status==='active')}${opt('emergency',t('Stored for emergency'),v.status!=='active')}</select></label></div>
  <div class="catbox" data-cats="medicine food toiletries" ${['medicine','food','toiletries'].includes(v.cat)?'':'hidden'}><label>${t('Expiry date')}<input type="date" name="expiry" value="${esc(v.expiry)}"></label></div>
  <label>${t('Notes')}<input name="notes" maxlength="200" value="${esc(v.notes)}"></label>
  ${i?'':srcFields(v.cat,'found',v.scope)}`},
  save:async(f,i)=>{let cat=f.get('cat');if(cat==='other'&&!f.get('catOther').trim())throw new Error(t('Please describe the “Other” category.'));
   const ps=i?i.scope==='personal':scopeFor('stock')==='personal',own=ps?(i?.owner||pwho()):(f.get('owner')||'');
   const o={...(i||{}),id:i?.id||uid(),cat,catOther:f.get('catOther')?.trim()||'',name:f.get('name').trim(),unit:f.get('unit'),unitOther:f.get('unitOther')?.trim()||'',threshold:+f.get('threshold')||0,alertTo:ps?[]:f.getAll('alertTo'),owner:own,status:f.get('status')||'',expiry:f.get('expiry')||'',notes:f.get('notes').trim(),by:i?.by||actId,ts:i?.ts||Date.now(),qty:i?i.qty:0,scope:ps?'personal':'family',priv:i?!!i.priv:ps&&privFor(own)};
   const q=+f.get('qty')||0;
   if(i){o.qty=q;await put('stock',o.id,o);if(q!==Number(i.qty))await put('moves',uid(),{item:o.id,delta:q-Number(i.qty||0),unit:o.unit,reason:'adjust',by:actId,date:today(),ts:Date.now(),priv:!!o.priv});return}
   await put('stock',o.id,o);D.stock[o.id]=o;if(q)await addFromSource(o.id,q,o.unit,f,o.name)}},
 restock:{t:()=>t('Add to stock'),h:id=>{const s=D.stock[id];return`<p><b>${esc(s.name)}</b> · ${t('in stock')}: ${esc(fmtQ(s.qty,unitOf(s)))}</p>
  <div class="two"><label>${t('Quantity')}<input type="number" name="qty" min="0" step="any" required></label><label>${t('Unit')}${unitSel('unit',s.unit,s.scope)}</label></div>
  ${srcFields(s.cat,'bought',s.scope)}`},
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
  ${otherSel(t('Position'),'pos',listOf('pos','family',v.pos),v.pos,v.posOther,true,isAdmin()?'pos':'')}
  ${v.head?'':`<label>${t('Does this person have their own phone and sign-in?')}<select name="inactive" data-toggle-inactive="1">${opt('0',t('Yes — active member'),!v.inactive)}${opt('1',t('No — inactive (e.g. young child)'),!!v.inactive)}</select></label>`}
  <div class="actbox" ${v.inactive?'hidden':''}><label>${t('Email — this becomes their username')}<input type="email" name="email" maxlength="120" value="${esc(v.email)}" ${v.uid&&!v.head?'readonly':''}></label>
  ${v.head?'':`<label>${t('Spaces this person gets in each tab')}</label><div class="sptab">${SPACE_TABS.map(k=>`<label class="mrow"><span>${t(SPACEN[k])}</span><select name="sp_${k}">${['none','family','personal','both'].map(x=>opt(x,t(spTxt[x]),(id?spaceOfM(v,k):defSpaces(v.pos)[k])===x)).join('')}</select></label>`).join('')}</div>
  <p class="mut">${t('A personal space is private: only this person sees it. The heads see only the money they give from the family budget.')}</p>
  <label>${t('Other sections')}</label>${checks('access',SECS.filter(([k])=>!SPACE_TABS.includes(k)).map(([k,l])=>[k,t(l)]),['reports','chat'].filter(k=>v.access?.[k]))}
  ${v.uid?'':`<div class="checks"><label><input type="checkbox" name="send" value="1" checked> ${t('Send invitation email now')}</label></div>`}`}</div>`},
  save:async(f,id)=>{const old=D.members[id]||{};const inactive=f.get('inactive')==='1';
   const o={...old,id:id||uid(),name:f.get('name').trim(),pos:f.get('pos'),posOther:f.get('pos_o')?.trim()||'',inactive,email:inactive?(old.email||''):((old.uid&&!old.head)?old.email:String(f.get('email')||'').trim().toLowerCase()),ts:old.ts||Date.now()};
   if(!old.head&&!inactive){o.access={};o.pspace={};f.getAll('access').forEach(k=>o.access[k]=true);SPACE_TABS.forEach(k=>{const x=f.get('sp_'+k)||'none';if(x==='family'||x==='both')o.access[k]=true;o.pspace[k]=x==='personal'||x==='both'})}if(inactive){o.access={};o.pspace={}}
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
  save:async(f,id)=>{const i={...D.items[id],status:'rejected',hnote:f.get('note').trim()};await put('items',id,i);D.items[id]=i;for(const x of linkedLines(id).filter(x=>x.status!=='approved'))await put('items',x.id,{...x,status:'rejected',hnote:i.hnote})}},
 alerts:{t:()=>t('Alerts'),h:()=>{const al=alerts();return al.length?`<div class="list">${al.map(x=>`<a class="alert" href="#${x.go}" data-act="close">${esc(x.txt)}</a>`).join('')}</div>`:`<p class="mut">${t('Nothing needs attention.')}</p>`},noSave:1},
 settings:{t:()=>t('Settings'),h:()=>{const r=fam?.review||{};const adm=isAdmin();return`
  <h3>${t('Language')}</h3><select name="lang">${opt('en','English',lang==='en')}${opt('sw','Kiswahili',lang==='sw')}</select>
  ${adm?`<h3>${t('Security rules')}</h3><p class="mut">${t('If Debts or private personal spaces say “You do not have permission”, copy these rules and publish them in Firebase › Firestore Database › Rules.')}</p><button type="button" data-act="copyrules">${t('Copy the rules')}</button>`:''}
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
 export:{t:()=>t('Export report data'),h:()=>{const y=month.slice(0,4),famOK=isAdmin()||acc('reports');return`
  <label>${t('Data')}<select name="set">${opt('money',t('Money summary: income, spending, needs, wants, savings'))}${opt('records',t('Every money record'))}${opt('acts',t('Activities done'))}${famOK&&acc('stock')?opt('stock',t('Stock movements')):''}</select></label>
  <label>${t('One row per')}<select name="gran">${opt('day',t('Day'))}${opt('month',t('Month'),true)}${opt('year',t('Year'))}</select></label>
  <div class="two"><label>${t('From')}<input type="date" name="from" required value="${y}-01-01"></label><label>${t('To')}<input type="date" name="to" required value="${y}-12-31"></label></div>
  <label>${t('Whose data')}<select name="who">${famOK?opt('family',t('The family'))+opt('all',t('Family and all members'))+members().map(m=>opt(m.id,m.name)).join(''):opt(actId,nm(actId))}</select></label>
  <p class="mut">${t('The file is a CSV table that opens in Excel, Google Sheets, Stata or SPSS. Amounts are in')} ${cur()}.</p>`},save:async f=>exportData(f),ok:()=>t('Export')},
 olddebt:{t:(i,o={})=>o.dir==='in'?t('Add money owed to us'):t('Add a debt'),h:(i,o={})=>{const sc=scopeFor('budget'),inn=o.dir==='in';return`<input type="hidden" name="dir" value="${inn?'in':'out'}">
  <p class="mut">${inn?t('Record money someone outside the family owes you — for example money they borrowed. It stays under Debts until they have paid it all back.'):t('Record money still owed — for example an old loan from before using Uchumika. It stays under Debts until it is fully paid.')}</p>
  ${scopeSel(sc,sc==='personal'?pwho():'','budget')}
  <label>${inn?t('Owed by (name)'):t('Owed to (name)')}<input name="creditor" required maxlength="80" list="people" autocomplete="off"></label>
  <div class="two"><label>${t('Amount still owed')} (${cur()})<input type="text" data-money name="amt" inputmode="decimal" required></label><label>${t('Date')}<input type="date" name="date" required value="${today()}"></label></div>
  <label>${t('What it was for')}<input name="what" maxlength="80"></label>
  <label class="chk"><input type="checkbox" name="old" value="1"> ${t('This is an old debt')}</label>`},
  save:async f=>{const sc=f.get('scope')||'family',owner=sc==='personal'?(f.get('owner')||actId):'',inn=f.get('dir')==='in';if(!(+f.get('amt')>0))throw new Error(t('Enter the amount.'));
   await addDebt({dir:inn?'in':'out',kind:inn?(f.get('old')==='1'?'oldin':'lent'):(f.get('old')==='1'?'old':'loan'),creditor:f.get('creditor').trim(),amt:+f.get('amt'),date:f.get('date'),what:f.get('what').trim(),personal:sc==='personal',for:sc==='personal'?owner:actId,priv:sc==='personal'&&privFor(owner)})}},
 plandebt:{t:(i,o={})=>o.dir==='in'||(i&&D.debts[i]?.dir==='in')?t('Plan money to receive back'):t('Plan debt repayment'),h:(id,o={})=>{const d0=D.debts[id],dir=d0?dirOf(d0):o.dir==='in'?'in':'out',sc=scopeFor('budget'),who=sc==='personal'?pwho():null;const ds=debtsFor(sc,who,dir).filter(d=>debtLeft(d)>0&&d.kind!=='internal');
   if(!ds.length)return noDebts(dir);const later=laterMonths(month);
   return`<p class="mut">${dir==='in'?t('Add the money you expect someone to pay back this month to the planned income (“Repayment from others”).'):t('Set aside money in this month’s budget to pay back a debt. It is added as a “Debt repayment” spending line.')}</p>
  <label>${dir==='in'?t('Who will pay back'):t('Debt')}<select name="debt">${ds.map(d=>opt(d.id,d.creditor+' · '+t('left')+' '+money(debtLeft(d))+(d.what?' · '+d.what:''),d.id===id)).join('')}</select></label>
  <label>${dir==='in'?t('Amount expected in'):t('Amount to repay in')} ${monLabel(month)} (${cur()})<input type="text" data-money name="amt" inputmode="decimal" required value="${d0?debtLeft(d0):''}"></label>
  ${later.length?`<label class="chk"><input type="checkbox" name="rpt" value="1"> ${t('Repeat every month until')} ${monLabel(later.at(-1))}</label>`:''}`},
  save:async f=>{const d=D.debts[f.get('debt')];if(!d)throw new Error(t('Choose a debt.'));const amt=+f.get('amt');if(!(amt>0))throw new Error(t('Enter the amount.'));const inn=dirOf(d)==='in';
   const personal=d.scope==='personal',pv=!!d.priv,base={kind:'budget',by:actId,group:'general',dir:inn?'in':'out',cat:inn?'Repayment from others':'Debt repayment',catOther:'',pri:inn?'':'Need',desc:(inn?t('Repayment from'):t('Repay'))+' '+d.creditor,amt,[inn?'rec':'debt']:d.id,scope:personal?'personal':'family',owner:personal?d.owner:'',payer:'',earner:'',member:'',aud:'all',priv:pv,status:pv||isAdmin()?'approved':'pending'};
   const ms=[month,...(f.get('rpt')==='1'?laterMonths(month):[])],series=ms.length>1?uid():'';
   for(const m of ms){const id=uid();await put('items',id,{...base,id,month:m,ts:Date.now(),series})}
   if(base.status==='pending')toast(t('Sent to the heads for approval.'))}},
 receive:{t:()=>t('Receive money back'),h:id=>{const sc=scopeFor('budget'),who=sc==='personal'?pwho():null;const ds=debtsFor(sc,who,'in').filter(d=>debtLeft(d)>0);const d0=D.debts[id]||ds[0];
   if(!d0)return noDebts('in');const nowT=new Date().toTimeString().slice(0,5),dd=today().slice(0,7)===month?today():month+'-01';
   return`<label>${t('Who is paying back')}<select name="debt" data-act-change="recpick">${ds.map(d=>opt(d.id,d.creditor+' · '+t('left')+' '+money(debtLeft(d))+(d.what?' · '+d.what:''),d.id===d0.id)).join('')}</select></label>
  <div class="two"><label>${t('Amount received')} (${cur()})<input type="text" data-money name="amt" inputmode="decimal" required value="${debtLeft(d0)}"></label><label>${t('Date')}<input type="date" name="date" required value="${dd}"></label></div>
  <label>${t('Time')}<input type="time" name="time" value="${nowT}"></label>
  <label>${t('Income line')}<select name="line" id="recLine">${recLines(d0,sc)}</select></label>
  <p class="mut">${t('If this does not clear what they owe, the rest stays under Debts until it is fully paid back.')}</p>`},
  save:async f=>{const d=D.debts[f.get('debt')];if(!d)throw new Error(t('Choose a debt.'));const amt=+f.get('amt'),left=debtLeft(d);if(!(amt>0))throw new Error(t('Enter the amount.'));if(amt>left+1e-6)throw new Error(t('That is more than what is left')+': '+money(left));
   const line=f.get('line'),l=D.items[line],personal=d.scope==='personal';
   const sp={id:uid(),by:actId,for:isAdmin()?(d.for||actId):actId,ts:Date.now(),dir:'in',date:f.get('date'),time:f.get('time')||'',what:t('Paid back by')+' '+d.creditor,amt,line:line||'',cat:l?l.cat:'Repayment from others',catOther:'',personal,followed:!!l,reason:'',note:d.what||'',rec:d.id,priv:!!d.priv,status:'ok'};
   await put('spend',sp.id,sp);await put('debts',d.id,{...d,payments:[...(d.payments||[]),{id:sp.id,amt,date:sp.date}]});
   toast(left-amt<=0?t('Fully paid back.'):t('Received. Still owed to you')+': '+money(left-amt))}},
 lend:{t:()=>t('Lend money'),h:()=>{const sc=scopeFor('budget'),nowT=new Date().toTimeString().slice(0,5),dd=today().slice(0,7)===month?today():month+'-01';return`
  <input type="hidden" name="scope" value="${sc}">
  <label>${t('Lent to (name)')}<input name="person" required maxlength="80" list="people" autocomplete="off"></label>
  <div class="two"><label>${t('Amount')} (${cur()})<input type="text" data-money name="amt" inputmode="decimal" required></label><label>${t('Date')}<input type="date" name="date" required value="${dd}"></label></div>
  <label>${t('Time')}<input type="time" name="time" value="${nowT}"></label>
  <label>${t('Taken from budget line')}<select name="line">${buyLines(sc)}</select></label>
  <label>${t('Note (optional)')}<input name="note" maxlength="120"></label>
  <p class="mut">${t('The money goes out now and is listed under “Owed to us” until it is paid back.')}</p>`},
  save:async f=>{const amt=+f.get('amt');if(!(amt>0))throw new Error(t('Enter the amount.'));const name=f.get('person').trim(),line=f.get('line'),l=D.items[line],personal=l?l.scope==='personal':f.get('scope')==='personal';
   const sp={id:uid(),by:actId,for:actId,ts:Date.now(),dir:'out',date:f.get('date'),time:f.get('time')||'',what:t('Lent to')+' '+name,amt,line:line||'',cat:l?l.cat:'Money lent to others',catOther:'',personal,followed:!!l,reason:l?'':t('Money lent'),note:f.get('note').trim(),forOther:{name,refund:true,lend:true},priv:l?!!l.priv:(personal&&privFor(actId)),status:'ok'};
   if(!isAdmin()&&!sp.priv&&(!l||amt>lineLeft(l)))sp.status='pending';await put('spend',sp.id,sp);
   await addDebt({dir:'in',kind:'lent',creditor:name,amt,date:sp.date,what:sp.note,personal,for:actId,priv:sp.priv,spend:sp.id});if(sp.status==='pending')toast(t('Sent to the heads for approval.'))}},
 paydebt:{t:()=>t('Repay a debt'),h:id=>{const sc=scopeFor('budget'),who=sc==='personal'?pwho():null;const ds=debtsFor(sc,who).filter(d=>debtLeft(d)>0);const d0=D.debts[id]||ds[0];
   if(!d0)return noDebts();const nowT=new Date().toTimeString().slice(0,5),dd=today().slice(0,7)===month?today():month+'-01';
   return`<label>${t('Debt')}<select name="debt" data-act-change="debtpick">${ds.map(d=>opt(d.id,d.creditor+' · '+t('left')+' '+money(debtLeft(d))+(d.what?' · '+d.what:''),d.id===d0.id)).join('')}</select></label>
  <div class="two"><label>${t('Amount paid now')} (${cur()})<input type="text" data-money name="amt" min="0" step="any" inputmode="decimal" required value="${debtLeft(d0)}"></label><label>${t('Date')}<input type="date" name="date" required value="${dd}"></label></div>
  <label>${t('Time')}<input type="time" name="time" value="${nowT}"></label>
  <label>${t('Budget line')}<select name="line" id="payLine">${payLines(d0,sc)}</select></label>
  <p class="mut">${t('If this does not clear the debt, the rest stays under Debts until it is fully paid.')}</p>`},
  save:async f=>{const d=D.debts[f.get('debt')];if(!d)throw new Error(t('Choose a debt.'));const amt=+f.get('amt'),left=debtLeft(d);if(!(amt>0))throw new Error(t('Enter the amount.'));if(amt>left+1e-6)throw new Error(t('That is more than what is left')+': '+money(left));
   const line=f.get('line'),l=D.items[line],personal=d.scope==='personal';
   if(d.kind==='internal'){if(!l)throw new Error(t('Choose the budget item the money is returned from.'));
     const back=D.items[d.fromLine],to=back&&back.month!==month?(items('budget').find(x=>x.month===month&&st(x)==='approved'&&lineKey(x)===lineKey(back))||back):back;
     const mv={kind:'move',id:uid(),by:actId,ts:Date.now(),month,from:l.id,to:to?.id||d.fromLine,amt,type:'repay',debt:d.id,note:'',scope:d.scope||'family',owner:d.owner||'',aud:'all',priv:!!d.priv,status:'approved'};
     await put('items',mv.id,mv);await put('debts',d.id,{...d,payments:[...(d.payments||[]),{id:mv.id,amt,date:f.get('date')}]});
     toast(left-amt<=0?t('Fully returned.'):t('Returned. Still to return')+': '+money(left-amt));return}
   const sp={id:uid(),by:actId,for:isAdmin()?(d.for||actId):actId,ts:Date.now(),dir:'out',date:f.get('date'),time:f.get('time')||'',what:t('Debt payment')+' · '+d.creditor,amt,line:line||'',cat:l?l.cat:'Debt repayment',catOther:'',personal,followed:!!l,reason:l?'':t('Debt repayment'),note:d.what||'',debt:d.id,priv:!!d.priv,status:'ok'};
   if(!isAdmin()&&!sp.priv&&(!l||amt>lineLeft(l)))sp.status='pending';
   await put('spend',sp.id,sp);await put('debts',d.id,{...d,payments:[...(d.payments||[]),{id:sp.id,amt,date:sp.date}]});
   toast(sp.status==='pending'?t('Sent to the heads for approval.'):left-amt<=0?t('The debt is fully paid.'):t('Paid. Still owed')+': '+money(left-amt))}},
 move:{t:()=>t('Move money between budget items'),h:()=>{const sc=scopeFor('budget'),ls=moveLines(sc),src=ls.filter(l=>lineLeft(l)>0);
   if(ls.length<2)return`<p class="mut">${t('You need at least two approved budget items this month to move money between them.')}</p>`;
   return`<input type="hidden" name="scope" value="${sc}">
  <label>${t('How')}<select name="type">${opt('transfer',t('Transfer — the money now belongs to the other item'))}${opt('borrow',t('Borrow — it must be returned later (listed under Debts)'))}</select></label>
  <label>${t('From item (money left)')}<select name="from">${src.map(l=>opt(l.id,itemTitle(l)+' · '+t('left')+' '+money(lineLeft(l)))).join('')||opt('',t('No item has money left'))}</select></label>
  <label>${t('To item')}<select name="to">${ls.map(l=>opt(l.id,itemTitle(l)+' · '+t('left')+' '+money(lineLeft(l)),l===ls.find(x=>x!==src[0]))).join('')}</select></label>
  <label>${t('Amount')} (${cur()})<input type="text" data-money name="amt" inputmode="decimal" required></label>
  <label>${t('Reason (optional)')}<input name="note" maxlength="120"></label>
  <p class="mut">${t('Example: move money from Savings to School fees, or borrow from School fees to pay Utilities and return it later. Moves in the family budget by members wait for the household head’s approval.')}</p>`},
  save:async f=>{const fr=D.items[f.get('from')],to=D.items[f.get('to')],amt=+f.get('amt');if(!fr||!to)throw new Error(t('Choose both items.'));if(fr.id===to.id)throw new Error(t('Choose two different items.'));
   if(!(amt>0))throw new Error(t('Enter the amount.'));if(amt>lineLeft(fr)+1e-6)throw new Error(t('That is more than what is left')+': '+money(lineLeft(fr)));
   const personal=fr.scope==='personal',pv=!!fr.priv;
   const o={kind:'move',id:uid(),by:actId,ts:Date.now(),month,from:fr.id,to:to.id,amt,type:f.get('type')==='borrow'?'borrow':'transfer',note:f.get('note').trim(),scope:personal?'personal':'family',owner:personal?fr.owner:'',aud:'all',priv:pv,status:pv||isAdmin()||personal?'approved':'pending'};
   await put('items',o.id,o);if(o.status==='approved')await borrowDebt(o);
   toast(o.status==='pending'?t('Sent to the household head for approval.'):o.type==='borrow'?t('Borrowed. It is listed under Debts until it is returned.'):t('Money moved.'))}},
 pdf:{t:k=>k==='family'?t('Full family report (PDF)'):k==='me'?t('My own report (PDF)'):t('Download this report (PDF)'),h:k=>{const fam_=k==='family';return`
  <p class="mut">${fam_?t('A complete report for the family review: money in and out, where the money goes, leaks, highest spending, debts, goals and suggestions — with suggestions for each member at the end.'):k==='me'?t('Your own report: your personal money, where it goes, leaks and suggestions, and your tasks.'):t('The report with the filters you chose on the screen.')}</p>
  ${k!=='view'?`<label>${t('Period')}<select name="p">${[['month',monLabel(month)],['last',t('Last month')],['quarter',t('This quarter')],['ytd',t('This year so far')],['year',t('Whole year')+' '+month.slice(0,4)]].map(([x,l])=>opt(x,l,x===(ui.ins.p==='custom'?'month':ui.ins.p))).join('')}</select></label>`:''}
  ${fam_?`<label>${t('Notes from the household head (optional)')}<textarea name="headNote" maxlength="2000"></textarea></label>
  <label>${t('Your suggestions for each member (optional — the app adds its own too)')}</label>${members().map(m=>`<label>${esc(m.name)}<textarea name="mn_${m.id}" maxlength="600" rows="2"></textarea></label>`).join('')}`:''}`},
  save:async(f,k)=>{let F;
   if(k==='view')F=insF();else F={R:presetRange(f.get('p'),month),whose:k==='me'?'me':'family',type:'all',cat:'all',unplanned:false};
   const A=analyze(F),opts={title:k==='family'?(fam?.name?fam.name+' — ':'')+t('Family money report'):k==='me'?nm(actId)+' — '+t('Personal report'):t('Money report')+' — '+(F.whose==='family'?t('The family'):F.whose==='me'?nm(actId):nm(F.whose)),byMember:F.whose==='family'};
   if(k==='view'){const fl=[];if(F.type!=='all')fl.push(t(F.type));if(F.cat!=='all')fl.push(F.cat);if(F.unplanned)fl.push(t('Only unplanned'));opts.filters=fl.join(', ')}
   const gl=items('goal').filter(g=>st(g)==='approved'&&inter(gRange(g),F.R)&&(F.whose==='family'?g.scope!=='personal':g.scope==='personal'&&g.owner===actId));
   opts.goals=gl.map(g=>[g.title,fmtD(g.end,{day:'numeric',month:'short',year:'numeric'}),Math.round(goalProgress(g)*100)+'%'+(g.score?' · '+t('review')+' '+g.score.pct+'%':'')]);
   if(k==='family'){opts.headNote=String(f.get('headNote')||'').trim();opts.members=members().map(m=>({...memberInsights(m.id,F.R),note:String(f.get('mn_'+m.id)||'').trim()}));
     opts.discuss=[...A.leaks.slice(0,4).map(l=>l.title+' ('+money(l.amt)+')'),...A.over.slice(0,3).map(x=>t('Over budget')+': '+itemTitle(x.l)),A.tOwe?t('How to pay the debts')+' ('+money(A.tOwe)+')':'',A.tRecv?t('Follow up money owed to us')+' ('+money(A.tRecv)+')':'',t('Savings target for next month'),t('Next month’s plan and who does what')].filter(Boolean)}
   const blob=await makePdf(A,opts);const name=('uchumika-'+(k==='family'?'family':k==='me'?'my':'money')+'-report-'+F.R[0]+'_'+F.R[1]+'.pdf');await saveBlob(name,blob,'application/pdf');toast(t('Report ready')+': '+name)}},
 rulestext:{t:()=>t('Security rules'),noSave:true,h:()=>`<p class="mut">${t('Select all the text below, copy it, and paste it in Firebase › Firestore Database › Rules, then press Publish.')}</p><textarea readonly rows="14" style="font:12px monospace" onfocus="this.select()">${esc(RULES)}</textarea>`},
 menu:{t:()=>t('Actions'),noSave:true,h:k=>`<div class="menu">${MENUS[k]||''}</div>`},
 confirm:{t:a=>a.t,h:a=>`<p>${esc(a.msg)}</p>`,save:async(f,a)=>a.run(),ok:a=>a.ok||t('Confirm')}
};
/* bought meals: what each person (and each guest) costs */
const guestRow=(g={})=>`<div class="indrow g2"><input name="g_name" maxlength="60" list="people" autocomplete="off" placeholder="${t('Guest name')}" value="${esc(g.name)}"><input name="g_amt" type="text" data-money min="0" step="any" inputmode="decimal" placeholder="${t('Amount')}" value="${esc(g.amt)}"></div>`;
function mealBuyFields(b,scope,owner,label){b=b||{};const ms=scope==='personal'?[D.members[owner||actId]].filter(Boolean):activeMembers();
  return`<p class="mut" style="margin:6px 0 2px">${label} (${cur()})</p><div class="mrows">${ms.map(m=>`<label class="mrow"><span>${esc(m.name)}</span><input type="text" data-money name="mb_${m.id}" min="0" step="any" inputmode="decimal" value="${b.per?.[m.id]??''}"></label>`).join('')}</div>
  <label>${t('Guests (not family members) paid for')}</label><div id="guests">${(b.guests?.length?b.guests:[{}]).map(guestRow).join('')}</div><button type="button" class="sm" data-act="addguest">+ ${t('Add a guest')}</button>
  ${scope==='personal'?'<input type="hidden" name="from" value="own">':`<label>${t('Paid from')}<select name="from">${opt('family',t('The family budget'),b.from!=='own')}${perSp('budget')?opt('own',t('My own money (personal budget)'),b.from==='own'):''}</select></label>`}`}
function readMealBuy(f){const per={};for(const[k,v]of f.entries())if(k.startsWith('mb_')&&+v>0)per[k.slice(3)]=+v;
  const ns=f.getAll('g_name'),as=f.getAll('g_amt');const guests=ns.map((n,k)=>({name:String(n).trim(),amt:+as[k]||0})).filter(g=>g.name&&g.amt>0);return{per,guests,from:f.get('from')||'family'}}
const mealBuySum=b=>sum(Object.values(b?.per||{}),x=>x)+sum(b?.guests||[],g=>g.amt);
// a bought meal's budget line: family budget, or the personal budget of whoever pays
async function syncMealBudget(o){const old=Object.values(D.items).find(x=>x.kind==='budget'&&x.meal===o.id);if(old&&!isAdmin()&&old.by!==actId&&!old.priv)return;
  if(o.how!=='buy'||!o.buyTotal){if(old&&!lineSpent(old))await del('items',old.id);return}
  const personal=o.scope==='personal'||o.buy.from==='own',owner=o.scope==='personal'?o.owner:actId,pv=personal&&privFor(owner);
  const l={...(old||{}),kind:'budget',id:old?.id||uid(),by:old?.by||actId,ts:old?.ts||Date.now(),group:'general',dir:'out',month:range(o.per,o.key)[0].slice(0,7),cat:'Food & groceries',catOther:'',pri:'Need',desc:t('Bought meal')+': '+o.dish,amt:o.buyTotal,meal:o.id,scope:personal?'personal':'family',owner:personal?owner:'',payer:'',earner:'',member:'',aud:'all',priv:pv,status:pv||o.status==='approved'?'approved':'pending'};
  await put('items',l.id,l)}
// an activity's budget: one line per month of the activity, until December
async function syncActBudget(a){const lines=Object.values(D.items).filter(x=>x.kind==='budget'&&x.act===a.id);
  const end=minS(a.end.slice(0,7),a.start.slice(0,4)+'-12');const want=[];if(a.budget)for(let m=a.start.slice(0,7);m<=end;m=keyOf('month',shiftPeriod('month',m+'-01',1)))want.push(m);
  for(const l of lines)if(!want.includes(l.month)&&phase(l.month)==='planning'&&!lineSpent(l)&&(isAdmin()||l.by===actId||l.priv))await del('items',l.id);
  for(const m of want){if(phase(m)!=='planning')continue;const old=lines.find(l=>l.month===m);if(old&&!isAdmin()&&old.by!==actId&&!old.priv)continue;
    const l={...(old||{}),kind:'budget',id:old?.id||uid(),by:old?.by||actId,ts:old?.ts||Date.now(),group:'general',dir:'out',month:m,cat:a.budget.cat,catOther:'',pri:PRI[a.budget.cat]==='Want'?'Want':'Need',desc:t('Activity')+': '+a.title,amt:a.budget.amt,act:a.id,scope:a.scope||'family',owner:a.owner||'',payer:'',earner:'',member:'',aud:'all',priv:!!a.priv,status:a.priv||a.status==='approved'?'approved':'pending'};
    await put('items',l.id,l)}}
const noDebts=(dir='out')=>`<p class="mut">${dir==='in'?t('Nobody owes you money right now.'):t('No open debts.')}</p><button type="button" class="sm" data-act="debtadd" data-dir="${dir}">+ ${dir==='in'?t('Add money owed to us'):t('Add a debt')}</button>`;
const recLines=(d,sc)=>{const ls=items('budget').filter(l=>l.month===month&&st(l)==='approved'&&l.dir==='in'&&(sc==='personal'?l.scope==='personal'&&l.owner===(d.owner||actId):l.scope!=='personal'));
  const pick=ls.find(l=>l.rec===d.id)||ls.find(l=>l.cat==='Repayment from others');return ls.map(l=>opt(l.id,itemTitle(l),l===pick)).join('')+opt('',t('Not in the plan'),!pick)};
const payLines=(d,sc)=>{const ls=items('budget').filter(l=>l.month===month&&st(l)==='approved'&&l.dir!=='in'&&(l.group||'general')==='general'&&(sc==='personal'?l.scope==='personal'&&l.owner===(d.owner||actId):l.scope!=='personal'));
  const pick=ls.find(l=>l.debt===d.id)||ls.find(l=>l.id===d.line)||ls.find(l=>l.cat===D.items[d.line]?.cat)||ls.find(l=>l.cat==='Debt repayment');
  return ls.map(l=>opt(l.id,itemTitle(l)+' · '+t('left')+' '+money(lineLeft(l)),l===pick)).join('')+opt('',t('Not in the plan'),!pick)};
const indRow=(x,k)=>`<div class="indrow"><input type="hidden" name="ind_id" value="${esc(x.id||'')}"><input name="ind_name" maxlength="80" placeholder="${t('Indicator, e.g. Money saved')}" value="${esc(x.name)}"><select name="ind_type">${opt('number',t('Number'),x.type==='number'||!x.type)}${opt('text',t('Statement'),x.type==='text')}${opt('tick',t('Tick'),x.type==='tick')}</select><input name="ind_target" type="number" step="any" placeholder="${t('Target')}" value="${esc(x.target)}"><input name="ind_unit" maxlength="20" placeholder="${t('Unit')}" value="${esc(x.unit)}"></div>`;
const useRow=food=>`<div class="indrow"><select name="u_item">${opt('',t('Item'))}${food.map(s=>opt(s.id,s.name+' ('+fmtQ(s.qty,unitOf(s))+')')).join('')}</select><input name="u_qty" type="number" min="0" step="any" placeholder="${t('Amount')}">${unitSel('u_unit','g')}</div>`;
const logInput=a=>a.type==='number'?`<label>${t('Amount')}${a.unit?' ('+esc(a.unit)+')':''}<input type="number" name="val" step="any" required></label>`:a.type==='text'?`<label>${t('Statement')}<textarea name="text" maxlength="500"></textarea></label>`:`<label>${t('Done?')}<select name="done">${opt('1',t('Yes, done'))}${opt('0',t('No, not done'))}</select></label>`;
// budget lines a payment for an activity can go to (the activity's own budget line first)
const helpLines=a=>{const ls=items('budget').filter(l=>l.month===month&&st(l)==='approved'&&l.dir!=='in'&&(l.group||'general')==='general'&&(l.scope!=='personal'?famSp('budget'):l.owner===actId));const own=ls.find(l=>l.act===a?.id);
  return(own?opt(own.id,itemTitle(own)+' · '+t('left')+' '+money(lineLeft(own)),true):'')+ls.filter(l=>l!==own).map(l=>opt(l.id,itemTitle(l)+(l.scope==='personal'?' · '+t('personal'):'')+' · '+t('left')+' '+money(lineLeft(l)))).join('')+opt('',t('Not in the budget'),!own)};
async function addDebt(x){const o={id:uid(),by:actId,for:x.for||actId,ts:Date.now(),dir:x.dir==='in'?'in':'out',kind:x.kind,creditor:x.creditor,amt:+x.amt||0,date:x.date||today(),what:x.what||'',line:x.line||'',scope:x.personal?'personal':'family',owner:x.personal?(x.for||actId):'',payments:[],spend:x.spend||'',note:x.note||'',priv:!!x.priv};await put('debts',o.id,o);return o}
const buyLines=(sc='family',pick)=>opt('',t('Not in the plan'),!pick)+items('budget').filter(l=>l.month===month&&st(l)==='approved'&&l.dir!=='in'&&(l.group||'general')==='general'&&(sc==='personal'?l.scope==='personal'&&l.owner===actId:l.scope!=='personal')).map(l=>opt(l.id,itemTitle(l)+' · '+t('left')+' '+money(lineLeft(l)),l.id===pick)).join('');
const SOURCES=[['found','Already at home'],['gift','Gift'],['bought','Bought — record the cost'],['paidby','Paid by someone outside the family'],['insurance','Insurance']];
const srcOpts=(cat,def)=>SOURCES.filter(([k])=>k!=='insurance'||cat==='medicine').map(([k,l])=>opt(k,t(l),k===def)).join('');
const srcFields=(cat,def,sc)=>`<label>${t('How did it come?')}<select name="src">${srcOpts(cat,def)}</select></label>
  <div class="srcbox" data-src="bought"><label>${t('Cost')} (${cur()})<input type="text" data-money name="cost" min="0" step="any"></label><label>${t('Budget line')}<select name="line">${buyLines(sc)}</select></label></div>
  <div class="srcbox" data-src="gift"><label>${t('Given by (optional)')}<input name="giver" maxlength="80"></label></div>
  <div class="srcbox" data-src="paidby"><label>${t('Who paid (name)')}<input name="payer" maxlength="80"></label><label>${t('Value, for the record (optional)')} (${cur()})<input type="text" data-money name="pval" min="0" step="any"></label></div>
  <div class="srcbox" data-src="insurance"><label>${t('Insurance (name)')}<input name="insurer" maxlength="80" placeholder="${t('e.g. NHIF, Jubilee')}"></label><label>${t('Co-payment paid by the family (if any)')} (${cur()})<input type="text" data-money name="copay" min="0" step="any"></label><label>${t('Budget line for the co-payment')}<select name="coline">${buyLines(sc)}</select></label></div>`;
async function addFromSource(id,q,unit,f,name){const src=f.get('src')||'found';
  if(src==='bought')return buy(id,q,unit,+f.get('cost')||0,f.get('line'),name);
  if(src==='paidby'){const who=String(f.get('payer')||'').trim();if(!who)throw new Error(t('Write the name of the person who paid.'));const v=+f.get('pval')||0;return moveStock(id,q,unit,'paidby',who+(v?' · '+money(v):''))}
  if(src==='insurance'){const ins=String(f.get('insurer')||'').trim(),cp=+f.get('copay')||0;if(cp>0)return buy(id,q,unit,cp,f.get('coline'),name+' · '+t('Insurance')+(ins?' ('+ins+')':''),'insurance',ins);return moveStock(id,q,unit,'insurance',ins)}
  if(src==='gift')return moveStock(id,q,unit,'gift',String(f.get('giver')||'').trim());
  return moveStock(id,q,unit,'found','')}
async function buy(itemId,q,unit,cost,line,name,reason='bought',rnote){
  const l=D.items[line],it=D.stock[itemId]||{},ps=it.scope==='personal';const s={id:uid(),by:actId,for:actId,ts:Date.now(),dir:'out',date:today(),amt:cost,line:line||'',cat:l?l.cat:'Household items & repairs',catOther:'',personal:ps,followed:!!l,reason:l?'':t('Stock purchase'),note:name,stock:{item:itemId,qty:q,unit,reason,note:rnote||name},status:'ok',priv:l?!!l.priv:!!it.priv};
  if(!isAdmin()&&!s.priv&&cost>0&&(!l||cost>lineLeft(l))){s.status='pending';await put('spend',s.id,s);toast(t('The purchase is above the budget, so it waits for the heads’ approval. Stock will be added when approved.'));return}
  if(cost>0)await put('spend',s.id,s);await moveStock(itemId,q,unit,reason,rnote??name)}
function openForm(kind,arg,extra={}){
  const F=FORMS[kind];const it=['budget','goal','activity','meal'].includes(kind)&&arg?D.items[arg]:kind==='stockitem'&&arg?D.stock[arg]:arg;
  curForm={kind,arg};
  $('#dlg').innerHTML=`<h2 id="dlgT">${esc(F.t(it,extra))}</h2><form id="dlgF" novalidate>${F.h(it,extra)}${peopleList()}<div class="err" id="dlgE"></div><div class="foot"><button type="button" data-act="close">${F.noSave?t('Close'):t('Cancel')}</button>${F.noSave?'':`<button class="pri" type="submit">${esc(F.ok?F.ok(it):t('Save'))}</button>`}</div></form>`;
  $('#ov').hidden=false;setTimeout(()=>$('#dlgF')?.querySelector('input:not([type=hidden]):not([readonly]),select,textarea')?.focus(),30);
  syncSrc();addHints($('#dlg'),kind);$('#dlgF').querySelectorAll('[data-money]').forEach(x=>{if(x.value)x.value=fmtMoneyIn(x.value)});
  $('#dlgF').onsubmit=async e=>{e.preventDefault();const fm=e.target;
    if(!fm.checkValidity()){fm.reportValidity();return}
    const mons=[...fm.querySelectorAll('[data-money]')],keep=mons.map(x=>x.value);mons.forEach(x=>x.value=x.value.replace(/,/g,''));const fd=new FormData(fm);mons.forEach((x,k)=>x.value=keep[k]);const err=F.check?.(fd);if(err){$('#dlgE').textContent=err;return}
    const b=fm.querySelector('[type=submit]');b.disabled=true;b.textContent=t('Saving…');
    try{toasted=false;await F.save(fd,it);closeForm();if(!toasted)toast(t('Saved'));sched()}catch(x){if(x?.code==='permission-denied'&&(['olddebt','paydebt','plandebt','receive','lend'].includes(curForm?.kind)||rulesOld)){rulesOld=true;sched()}$('#dlgE').textContent=authErr(x)+(rulesOld&&x?.code==='permission-denied'?' '+(isAdmin()?t('The security rules in Firebase need updating — close this form and follow the steps on the Home page.'):t('The household head must update the security rules in Firebase.')):'');b.disabled=false;b.textContent=t('Save')}};
}
function syncSrc(){const s=$('#dlgF [name=src]');document.querySelectorAll('#dlgF .srcbox').forEach(b=>b.hidden=!s||b.dataset.src!==s.value)}
function closeForm(){$('#ov').hidden=true;$('#dlg').innerHTML='';curForm=null}
$('#ov').addEventListener('click',e=>{if(e.target.id==='ov')closeForm()});
addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#ov').hidden)closeForm()});
// money boxes show thousands separators while typing (100,000); the commas are removed when saving
const fmtMoneyIn=v=>{v=String(v??'').replace(/[^0-9.]/g,'');const k=v.indexOf('.');let i=k<0?v:v.slice(0,k),dd=k<0?'':'.'+v.slice(k+1).replace(/\./g,'');i=i.replace(/^0+(?=\d)/,'');return i.replace(/\B(?=(\d{3})+(?!\d))/g,',')+dd};
function moneyInput(el){const pos=el.selectionStart??el.value.length,before=el.value.slice(0,pos).replace(/[^0-9.]/g,'').length;el.value=fmtMoneyIn(el.value);
  let n=0,p=0;while(p<el.value.length&&n<before){if(/[0-9.]/.test(el.value[p]))n++;p++}try{el.setSelectionRange(p,p)}catch(e){}}
document.addEventListener('input',e=>{if(e.target.matches?.('[data-money]'))moneyInput(e.target)});
let tT,toasted=false;function toast(m){toasted=true;const x=$('#toast');x.textContent=m;x.hidden=false;clearTimeout(tT);tT=setTimeout(()=>x.hidden=true,3600)}
const confirmDo=(ti,msg,run,ok)=>openForm('confirm',{t:ti,msg,run,ok});

const linkedLines=id=>Object.values(D.items).filter(x=>x.kind==='budget'&&(x.act===id||x.meal===id));
async function unpayDebt(sp){const d=(sp?.debt||sp?.rec)&&D.debts[sp.debt||sp.rec];if(d)await put('debts',d.id,{...d,payments:(d.payments||[]).filter(x=>x.id!==sp.id)})}
const formScope=f=>f?.querySelector('[name=scope]')?.value||(f?.querySelector('[name=personal]')?.value==='1'?'personal':'')||ui.scope||'family';
async function listChange(k,name,op,scope){const personal=k!=='pos'&&scope==='personal'&&perSp(tab==='giving'?'giving':tab==='meals'?'meals':tab==='stock'?'stock':'budget');
  const o={kind:'list',id:uid(),list:k,name,op,by:actId,ts:Date.now(),scope:personal?'personal':'family',owner:personal?actId:'',aud:'all',priv:personal&&privFor(actId),status:personal||isAdmin()?'approved':'pending'};
  await put('items',o.id,o);return o}
/* ================= actions ================= */
document.addEventListener('click',async e=>{
  const hp=$('#hintpop');if(hp&&!hp.hidden&&!e.target.closest('.hint'))hp.hidden=true;
  const b=e.target.closest('[data-act]');if(!b)return;const a=b.dataset.act,id=b.dataset.id;
  if(a==='hint'){e.preventDefault();e.stopPropagation();showHint(b);return}
  if(b.tagName==='A'&&a==='close'){closeForm();return}
  if(b.closest('#dlg .menu'))closeForm();
  try{switch(a){
  case'close':closeForm();break;
  case'more':openForm('menu',b.dataset.k);break;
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
  case'form':openForm(b.dataset.f,b.dataset.f==='cook'?(b.dataset.d||null):id||null,{g:b.dataset.g,dir:b.dataset.dir,sv:b.dataset.sv,parent:b.dataset.parent,goal:b.dataset.goal,cat:b.dataset.cat});break;
  case'edit':openForm(D.items[id].kind,id);break;
  case'approve':{const i={...D.items[id],status:'approved',hnote:''};await put('items',id,i);D.items[id]=i;if(i.series)for(const x of Object.values(D.items).filter(x=>x.series===i.series&&x.id!==id&&x.status==='pending'))await put('items',x.id,{...x,status:'approved',hnote:''});
    for(const x of linkedLines(id).filter(x=>x.status==='pending'))await put('items',x.id,{...x,status:'approved',hnote:''});if(i.kind==='move')await borrowDebt(i);toast(t('Approved'));break}
  case'delseries':{const i=D.items[id];confirmDo(t('Delete this and the later months?'),monLabel(i.month)+' – '+monLabel(laterMonths(i.month).at(-1)||i.month),async()=>{for(const x of Object.values(D.items).filter(x=>x.series===i.series&&x.month>=i.month))await del('items',x.id).catch(()=>{})},t('Delete'));break}
  case'reject':openForm('reject',id);break;
  case'aud':openForm('aud',id);break;
  case'spendok':{const s={...D.spend[id],status:'ok',approvedBy:actId};await put('spend',id,s);if(s.stock)await moveStock(s.stock.item,s.stock.qty,s.stock.unit,s.stock.reason||'bought',s.stock.note??s.note);toast(t('Approved'));break}
  case'spendno':await put('spend',id,{...D.spend[id],status:'rejected'});await unpayDebt(D.spend[id]);break;
  case'reqbought':await put('requests',id,{...D.requests[id],status:'bought'});break;
  case'reqdecline':await put('requests',id,{...D.requests[id],status:'declined'});break;
  case'traccept':await put('transfers',id,{...D.transfers[id],status:'accepted'});toast(t('You are now covering this task.'));break;
  case'trdecline':await put('transfers',id,{...D.transfers[id],status:'declined'});break;
  case'invite':{b.disabled=true;const r=await invite(D.members[id]);if(r!=='existing')toast(t('Invitation sent to')+' '+D.members[id].email);break}
  case'delitem':confirmDo(t('Delete this item?'),D.items[id]?.priv?t('This cannot be undone.'):t('It will be removed for everyone.'),async()=>{const it=D.items[id];await del('items',id);for(const x of linkedLines(id).filter(x=>!lineSpent(x)))await del('items',x.id).catch(()=>{});
    if(it?.kind==='move'){const d=debtOfMove(it);if(d)await del('debts',d.id).catch(()=>{});if(it.type==='repay'&&it.debt&&D.debts[it.debt]){const dd=D.debts[it.debt];await put('debts',dd.id,{...dd,payments:(dd.payments||[]).filter(p=>p.id!==it.id)})}}},t('Delete'));break;
  case'delrec':confirmDo(t('Delete this entry?'),t('This cannot be undone.'),async()=>{const r=D[b.dataset.c][id];await del(b.dataset.c,id);if(b.dataset.c==='spend'&&r)await unpayDebt(r)},t('Delete'));break;
  case'debtadd':{const dir=b.dataset.dir;closeForm();openForm('olddebt',null,{dir});break}
  case'deldebt':confirmDo(t('Delete this debt?'),t('Payments already recorded stay in the money records.'),()=>del('debts',id),t('Delete'));break;
  case'listadd':{const box=$(`#dlgF .laddbox[data-for="${b.dataset.n}"]`);if(box){box.hidden=!box.hidden;if(!box.hidden)box.querySelector('input').focus()}break}
  case'listaddok':{const f=$('#dlgF'),box=b.closest('.laddbox'),inp=box.querySelector('input'),name=inp.value.trim(),sel=f.querySelector(`[name="${b.dataset.n}"]`);if(!name)break;
    if([...sel.options].some(o=>o.value.toLowerCase()===name.toLowerCase()||o.textContent.toLowerCase()===name.toLowerCase())){toast(t('That item is already in the list.'));break}
    const r=await listChange(b.dataset.l,name,'add',formScope(f));const o=document.createElement('option');o.value=name;o.textContent=name;const oth=[...sel.options].find(x=>isOther(x.value));sel.insertBefore(o,oth||null);sel.value=name;sel.dispatchEvent(new Event('change',{bubbles:true}));
    inp.value='';box.hidden=true;toast(r.status==='approved'?t('Added to the list.'):t('Added for you now. The household head must approve it for the family list.'));break}
  case'listrm':{const f=$('#dlgF'),sel=f.querySelector(`[name="${b.dataset.n}"]`),v=sel?.value;if(!v)break;if(isOther(v)){toast(t('“Other” always stays in the list.'));break}
    const r=await listChange(b.dataset.l,v,'remove',formScope(f));if(r.status==='approved'){sel.querySelector(`option[value="${CSS.escape(v)}"]`)?.remove();sel.dispatchEvent(new Event('change',{bubbles:true}));toast(t('Removed from the list.'))}else toast(t('Sent to the household head to approve the removal.'));break}
  case'delmember':confirmDo(t('Remove')+' '+nm(id)+'?',t('Their access ends immediately. Their past entries stay in the records.'),async()=>{needNet();const m=D.members[id];if(m?.uid){await hdel(doc(db,'users',m.uid,'fams',fid));await hdel(doc(db,'users',m.uid)).catch(()=>{})}if(m?.email)await hdel(doc(db,'invites',invId(fid,m.email))).catch(()=>{});if(fam.deputyMid===id&&headUser())await updateDoc(doc(db,'families',fid),{deputyMid:'',deputyUid:''});await del('members',id);delete D.members[id];await recomputeAll()},t('Remove'));break;
  case'execute':confirmDo(t('Start execution for')+' '+monLabel(month)+'?',t('Members can now record against the plan. Pending items stay pending until you approve them one by one.'),()=>setDoc(fref('phases',month),{state:'execution',at:Date.now()}),t('Start'));break;
  case'reopen':confirmDo(t('Back to planning for')+' '+monLabel(month)+'?',t('Approved items stay approved.'),()=>setDoc(fref('phases',month),{state:'planning',at:Date.now()}),t('Confirm'));break;
  case'viewas':lsSet('uch-as',id);location.hash='home';render();break;
  case'unswitch':lsSet('uch-as',null);render();break;
  case'scope':ui.scope=b.dataset.k;render();break;
  case'bview':ui.bview=b.dataset.k;render();scrollTo(0,0);break;
  case'copyrules':try{await navigator.clipboard.writeText(RULES);toast(t('Rules copied. Paste them in Firebase › Firestore Database › Rules, then Publish.'))}catch(x){openForm('rulestext')}break;
  case'rulescheck':location.reload();break;
  case'gf':ui.gf=b.dataset.k;render();break;
  case'achper':ui.achPer=b.dataset.k;render();break;
  case'achnav':ui.achDate=+b.dataset.n?shiftPeriod(ui.achPer,ui.achDate,+b.dataset.n):today();render();break;
  case'reppart':ui.repPart=b.dataset.k;ui.repSet=1;render();break;
  case'stockcat':ui.stockCat=b.dataset.k;render();break;
  case'room':ui.room=b.dataset.k;render();break;
  case'emoji':{const i=$('#chatIn');if(i){i.value+=b.dataset.e;i.focus()}break}
  case'delmsg':await deleteDoc(fref('chats',id));break;
  case'mweek':{const R=range('month',month);const wk=ui.mealWeek||(inter([today(),today()],R)?isoWeek(today()):isoWeek(R[0]));ui.mealWeek=isoWeek(addDays(weekStart(wk),7*+b.dataset.n));render();break}
  case'addind':$('#inds').insertAdjacentHTML('beforeend',indRow({},0));break;
  case'adduse':$('#useRows').insertAdjacentHTML('beforeend',useRow(stockVisible($('#dlgF [name=scope]')?.value||'family').filter(s=>s.cat==='food')));break;
  case'addguest':$('#guests').insertAdjacentHTML('beforeend',guestRow());break;
  }}catch(x){b.disabled=false;toast(authErr(x))}
});
document.addEventListener('change',e=>{
  const el=e.target,f=el.closest('#dlgF');
  if(el.dataset.actChange==='achwho'){ui.achWho=el.value;el.blur();render();return}
  if(el.dataset.actChange==='repwho'){ui.repWho=el.value;el.blur();render();return}
  if(el.dataset.actChange==='pwho'){ui.pwho=el.value;el.blur();render();return}
  if(/^ins/.test(el.dataset.actChange||'')){const k=el.dataset.actChange,I=ui.ins;if(k==='insp')I.p=el.value;if(k==='inswho')I.whose=el.value;if(k==='instype')I.type=el.value;if(k==='inscat')I.cat=el.value;if(k==='insunpl')I.unplanned=el.checked;if(k==='insfrom')I.from=el.value;if(k==='insto')I.to=el.value;el.blur();render();return}
  if(!f)return;
  if(el.name==='cat'&&f.querySelector('#bPri')){if(PRI[el.value])f.querySelector('#bPri').value=PRI[el.value];const ab=f.querySelector('.allowbox');if(ab)ab.hidden=el.value!==ALLOW}
  if(el.dataset.toggleLine){const u=f.querySelector('.unplanned');if(u)u.hidden=!!el.value}
  if(el.dataset.other){const box=f.querySelector(`.otherbox[data-for="${el.name}"]`);if(box)box.hidden=!isOther(el.value)}
  if(el.name==='unit'||el.name==='cat'){const box=f.querySelector(`.otherbox[data-for="${el.name}"]`);if(box&&!el.dataset.other)box.hidden=!(el.value==='Other'||el.value==='other')}
  if(el.name==='pos'){const ac=defAccess(el.value),sp=defSpaces(el.value);f.querySelectorAll('[name=access]').forEach(c=>c.checked=!!ac[c.value]);SPACE_TABS.forEach(k=>{const x=f.querySelector('[name=sp_'+k+']');if(x)x.value=sp[k]})}
  if(el.dataset.toggle==='ownerbox'){const b=f.querySelector('.ownerbox');if(b)b.hidden=el.value!=='personal'||b.querySelectorAll('option').length<2;f.querySelectorAll('.famonly').forEach(x=>x.hidden=el.value==='personal');f.querySelectorAll('.peronly').forEach(x=>x.hidden=el.value!=='personal')}
  if(el.dataset.perbox){const b=f.querySelector('.pfrombox');if(b)b.hidden=el.value!=='1'}
  if(el.dataset.tog)f.querySelectorAll('.'+el.dataset.tog).forEach(x=>x.hidden=!el.checked);
  if(el.dataset.showsel)f.querySelectorAll('.'+el.dataset.showsel).forEach(x=>x.hidden=!x.dataset.v.split(' ').includes(el.value));
  if(el.dataset.actChange==='paysrc'){const v=el.value;f.querySelector('[name=personal]').value=v==='fam'?'0':'1';f.querySelector('[name=pfrom]').value=v.startsWith('fl:')?v.slice(3):''}
  if(el.dataset.actChange==='recpick'){const d=D.debts[el.value];if(d){f.querySelector('[name=amt]').value=fmtMoneyIn(String(debtLeft(d)));f.querySelector('#recLine').innerHTML=recLines(d,d.scope==='personal'?'personal':'family')}}
  if(el.dataset.actChange==='debtpick'){const d=D.debts[el.value];if(d){f.querySelector('[name=amt]').value=fmtMoneyIn(debtLeft(d));f.querySelector('#payLine').innerHTML=payLines(d,d.scope==='personal'?'personal':'family')}}
  if(el.dataset.toggleInactive){f.querySelector('.actbox').hidden=el.value==='1'}
  if(el.dataset.toggleCat){f.querySelectorAll('.catbox').forEach(b=>b.hidden=!b.dataset.cats.split(' ').includes(el.value));const sr=f.querySelector('[name=src]');if(sr){const v=sr.value;sr.innerHTML=srcOpts(el.value,v==='insurance'&&el.value!=='medicine'?'found':v);syncSrc()}}
  if(el.name==='src')syncSrc();
  if(el.id==='repBox'){f.querySelectorAll('.repbox').forEach(b=>b.hidden=!el.checked);f.querySelectorAll('.oncebox').forEach(b=>b.hidden=el.checked)}
  if(el.id==='aFreq'){f.querySelectorAll('.fbox').forEach(b=>b.hidden=!b.dataset.f.split(' ').includes(el.value))}
  if(el.id==='rFreq'){f.querySelectorAll('.rbox').forEach(b=>b.hidden=!b.dataset.f.split(' ').includes(el.value))}
  if(el.id==='gLevel'||el.id==='gStart'){const lv=f.querySelector('#gLevel').value,s=f.querySelector('#gStart').value;if(s)f.querySelector('#gEnd').value=periodEnd(lv,s)}
  if(el.id==='aGoal'){const g=D.items[el.value];const ind=f.querySelector('[name=ind]');if(g&&ind)ind.innerHTML=opt('',t('None'))+(g.indicators||[]).filter(x=>x.name).map(x=>opt(x.id,x.name)).join('');if(g){f.querySelector('[name=end]').value=g.end;if(f.querySelector('[name=start]').value<g.start)f.querySelector('[name=start]').value=g.start}}
  if(el.dataset.actChange==='logact'){const a=D.items[el.value];if(a){f.querySelector('#logInput').innerHTML=logInput(a);const hl=f.querySelector('#hLine');if(hl)hl.innerHTML=helpLines(a)}}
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
