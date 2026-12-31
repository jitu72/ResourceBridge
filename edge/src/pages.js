// Page templates for ResourceBridge Edge.
// Original vanilla HTML/CSS/JS. No frameworks, no CDN assets.
// The Worker serves CSS/JS from /assets/* so a strict CSP (script-src 'self') works.

export const STYLES_CSS = `
:root{
  --bg:#f7f9fb; --card:#ffffff; --ink:#12212e; --muted:#44586a; --brand:#0b5e4b; --brand2:#0b4f8a;
  --line:#c9d6e2; --warn:#8a5a00; --danger:#9b1c1c; --focus:#ffbf47; --radius:12px;
}
*{box-sizing:border-box}
html{scroll-behavior:smooth}
body{margin:0;font-family:system-ui,-apple-system,"Segoe UI",Roboto,"Noto Sans Bengali",Arial,sans-serif;background:var(--bg);color:var(--ink);line-height:1.55}
a{color:var(--brand2)}
a:focus-visible,button:focus-visible,input:focus-visible,select:focus-visible,textarea:focus-visible{outline:3px solid var(--focus);outline-offset:2px}
.skip{position:absolute;left:-9999px;top:0;background:#000;color:#fff;padding:.6rem 1rem;z-index:20}
.skip:focus{left:.5rem;top:.5rem}
header.site{background:var(--brand);color:#fff}
header.site .bar,footer.site .bar,main{max-width:1100px;margin:0 auto;padding:0 1rem}
header.site .bar{display:flex;flex-wrap:wrap;gap:.75rem;align-items:center;justify-content:space-between;padding-top:.7rem;padding-bottom:.7rem}
.logo{font-weight:800;font-size:1.25rem;color:#fff;text-decoration:none}
nav.main{display:flex;flex-wrap:wrap;gap:.5rem;align-items:center}
nav.main a{color:#fff;text-decoration:none;padding:.35rem .6rem;border-radius:8px}
nav.main a:hover{background:rgba(255,255,255,.18);text-decoration:underline}
button,.btn{background:var(--brand2);color:#fff;border:0;border-radius:8px;padding:.55rem .95rem;font:inherit;cursor:pointer;text-decoration:none;display:inline-block}
button.secondary,.btn.secondary{background:#fff;color:var(--brand2);border:2px solid var(--brand2)}
button.danger{background:var(--danger)}
button:hover,.btn:hover{filter:brightness(1.12)}
button:disabled{opacity:.55;cursor:not-allowed}
.hero{padding:2.2rem 0 1rem}
.hero h1{font-size:2rem;line-height:1.2;margin:.2rem 0 .6rem}
.lede{font-size:1.1rem;color:var(--muted);max-width:46rem}
.card{background:var(--card);border:1px solid var(--line);border-radius:var(--radius);padding:1rem;margin:1rem 0}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:1rem}
.grid>article{background:var(--card);border:1px solid var(--line);border-radius:var(--radius);padding:1rem}
.tag{display:inline-block;background:#e3f0ea;color:#074431;border-radius:999px;padding:.1rem .55rem;font-size:.82rem;margin:.1rem}
.meta{color:var(--muted);font-size:.92rem}
.explorer-layout{display:grid;grid-template-columns:minmax(260px,.85fr) minmax(320px,1.15fr);gap:1rem}.map-shell{min-height:420px;background:linear-gradient(145deg,#dcebd7,#c6e0ed);border:1px solid var(--line);border-radius:10px;position:relative;overflow:hidden}.map-canvas{position:absolute;inset:0;background-image:linear-gradient(rgba(44,95,71,.16) 1px,transparent 1px),linear-gradient(90deg,rgba(44,95,71,.16) 1px,transparent 1px);background-size:32px 32px}.map-fallback{position:absolute;left:.6rem;bottom:2rem;max-width:16rem;padding:.35rem .5rem;background:rgba(255,255,255,.9);border-radius:6px;font-size:.78rem;color:var(--muted);z-index:1}.map-marker{position:absolute;z-index:2;width:18px;height:18px;border-radius:50%;background:#b42318;border:2px solid #fff;box-shadow:0 1px 4px #333;cursor:pointer}.map-attribution{position:absolute;bottom:0;right:0;background:#fff;padding:.15rem .35rem;font-size:.72rem;z-index:3}.map-controls{position:absolute;top:.5rem;right:.5rem;z-index:4;display:flex;gap:.25rem}.map-empty{padding:2rem;text-align:center}.explorer-list{max-height:420px;overflow:auto}.explorer-list article{margin:.5rem 0}@media(max-width:760px){.explorer-layout{grid-template-columns:1fr}.map-shell{min-height:300px}}
.map-canvas.maplibregl-map{position:absolute;inset:0;width:auto;height:auto}
.booking-stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:.5rem}.booking-stat{border:1px solid var(--line);border-left:5px solid var(--brand2);border-radius:8px;padding:.55rem;background:#fff}.booking-stat strong{display:block;font-size:1.35rem}.booking-stat.pending{border-left-color:#b7791f}.booking-stat.approved{border-left-color:#25855a}.booking-stat.rejected{border-left-color:#b42318}.booking-stat.cancelled{border-left-color:#718096}.booking-stat.completed{border-left-color:#2b6cb0}
form{display:grid;gap:.6rem;max-width:640px}
form.inline{grid-template-columns:repeat(auto-fit,minmax(170px,1fr));max-width:none;align-items:end}
label{font-weight:600;display:grid;gap:.2rem}
input,select,textarea{font:inherit;padding:.5rem;border:1px solid var(--line);border-radius:8px;background:#fff;color:var(--ink);width:100%}
fieldset{border:1px solid var(--line);border-radius:var(--radius);padding:1rem;margin:1rem 0}
legend{font-weight:700}
table{border-collapse:collapse;width:100%;background:#fff}
th,td{border:1px solid var(--line);padding:.45rem .6rem;text-align:left;vertical-align:top}
th{background:#eaf1f7}
.status{border-radius:8px;padding:.7rem 1rem;margin:1rem 0;background:#eaf4ff;border:1px solid var(--brand2)}
.status.error{background:#fdecec;border-color:var(--danger);color:#5f0d0d}
.scorebar{height:10px;background:#e5edf3;border-radius:999px;overflow:hidden}
.scorebar>i{display:block;height:100%;width:0;background:var(--brand)}
.scorebar>i.w0{width:0}.scorebar>i.w10{width:10%}.scorebar>i.w20{width:20%}.scorebar>i.w30{width:30%}.scorebar>i.w40{width:40%}.scorebar>i.w50{width:50%}.scorebar>i.w60{width:60%}.scorebar>i.w70{width:70%}.scorebar>i.w80{width:80%}.scorebar>i.w90{width:90%}.scorebar>i.w100{width:100%}
footer.site a{color:#fff}
.table-wrap{overflow-x:auto;max-width:100%;min-width:0;-webkit-overflow-scrolling:touch}
td,th{overflow-wrap:break-word}
main{min-width:0}
@media (max-width:640px){
  .hero h1{font-size:1.55rem}
  .grid{grid-template-columns:minmax(0,1fr)}
  .table-wrap>table{min-width:30rem}
  th,td{padding:.4rem .45rem}
}
footer.site{background:#102a3a;color:#dbe9f3;margin-top:2rem}
footer.site .bar{padding-top:1rem;padding-bottom:1rem}
code{background:#eef2f6;padding:.05rem .3rem;border-radius:5px;color:#12212e}
pre{background:#102a3a;color:#eaf4ff;padding:1rem;border-radius:10px;overflow:auto}
pre code{background:transparent;color:inherit}
.small{font-size:.9rem;color:var(--muted)}
[hidden]{display:none !important}
.roles{display:flex;gap:.5rem;flex-wrap:wrap}
html:focus-within{scroll-behavior:smooth}
@media (prefers-reduced-motion: reduce){ html{scroll-behavior:auto} *{transition:none !important;animation:none !important} }
.caption-note{font-size:.9rem;color:var(--muted)}
.kpis{display:flex;gap:.5rem;flex-wrap:wrap}
.kpis>article{flex:1 1 160px}
`;

export const APP_JS = `
(function(){
"use strict";
var I18N={
en:{skip:"Skip to main content",browse:"Browse resources",app:"Open workspace",docs:"Documentation",login:"Log in",logout:"Log out",lang:"বাংলা",
heroTitle:"Share Resources. Build Partnerships.",heroSub:"ResourceBridge helps universities, polytechnics, NGOs, businesses, schools and community groups in Bangladesh share labs, equipment, venues and training — with checked bookings, no double-booking, and clear reasons for every match.",
searchPh:"Search: projector, hall, coding mentor…",searchBtn:"Search",howTitle:"How it works",step1:"Find it",step1b:"Browse the public directory or describe a need and get explainable matches.",step2:"Book it",step2b:"Requesters book dates. Providers approve. Overlapping requests beyond capacity are rejected automatically.",step3:"Track it",step3b:"Dashboards show your bookings, listings and proposals. Moderators keep the directory safe.",
dirTitle:"Directory",free:"Free only",book:"Book",priceFree:"Free",perDay:"/day (BDT)",loginTitle:"Log in to your workspace",email:"Email",password:"Password",registerTitle:"Create an account (requester or provider)",name:"Full name",role:"I am a",requester:"Requester (I need resources)",provider:"Provider (I offer resources)",register:"Register and log in",demoNote:"Demo accounts need no registration — see Documentation (/docs) for credentials.",dashTitle:"Your dashboard",matchTitle:"Matching: describe a need",need:"What do you need? (keywords)",category:"Category",location:"Location",start:"Starts",end:"Ends",quantity:"Quantity",findMatches:"Find matches",myBookings:"Bookings",createResource:"Offer a resource (providers)",title:"Title",description:"Description",tags:"Tags (comma separated)",availFrom:"Available from",availTo:"Available to",price:"Price per day in BDT poisha (0 = free; 100 poisha = BDT 1)",create:"Submit for moderation",bookTitle:"Request a booking",purpose:"Purpose",requestBooking:"Request booking",propTitle:"Make a proposal",propMsg:"Message",providerId:"Provider ID (optional)",resourceOpt:"Resource (optional)",neededBy:"Needed by",budget:"Budget in BDT poisha (0 = none; 100 poisha = BDT 1)",sendProp:"Send proposal",myResources:"My resources",proposals:"Proposals",moderation:"Moderation queue",adminUsers:"Users (admin)",status:"Status",actions:"Actions",approve:"Approve",reject:"Reject",cancel:"Cancel",accept:"Accept",withdraw:"Withdraw",pause:"Pause",resume:"Resume",suspend:"Suspend",activate:"Activate",resources:"Resources",openProp:"Open proposals",welcome:"Welcome",noResults:"No results. Try different search terms.",score:"Match score",reasons:"Why this match",orgTitle:"Organizations (Bangladesh institutions & groups)",orgName:"Organization name",orgType:"Organization type",district:"District",objectives:"Shared objectives (keywords)",orgBudget:"Budget in BDT poisha (100 poisha = BDT 1; 0 = none)",createOrg:"Create organization profile",organizations:"Organizations",owner:"Owner",calendarTitle:"Availability calendar",calendarHint:"Remaining units per day = total minus peak concurrently approved bookings (UTC days). Demo seed bookings are in Jan-Feb 2027.",to:"To",loadCalendar:"Show calendar",remaining:"Actually available",peakBooked:"Peak booked",day:"Day",utilizationTitle:"Utilization & estimated BDT savings",utilHint:"Estimated savings compare listed BDT prices with typical market rates (demo benchmarks in seed data). Estimates only — not billing.",loadUtil:"Show utilization",estSavings:"Estimated savings (BDT)",estCost:"Estimated cost (BDT)",maxBudget:"Budget cap in BDT poisha (0 = none)",matchOrg:"Organization profile (optional)",noOrg:"No organization",pendingBookingsN:"Pending bookings",actionOk:"Done",utilPercent:"Utilization",marketRate:"Typical market rate",school:"School",college:"College",university:"University",ngo:"NGO",community_centre:"Community centre",youth_club:"Youth club",clinic:"Clinic",library:"Library",polytechnic:"Polytechnic",business:"Business",other:"Other",quickTitle:"Quick sign-in for judges",quickNote:"Pre-created demo accounts: one click signs you in through the real log-in endpoint for that role. The manual email and password log-in below works as before.",quickAdmin:"Sign in as Admin (demo)",quickModerator:"Sign in as Moderator (demo)",quickProvider:"Sign in as Provider (demo)",quickProvider2:"Sign in as Provider 2 (demo)",quickRequester:"Sign in as Requester (demo)",quickRequester2:"Sign in as Requester 2 (demo)",signedInAs:"Signed in as"},
bn:{skip:"মূল কনটেন্টে যান",browse:"সম্পদ দেখুন",app:"ওয়ার্কস্পেস খুলুন",docs:"ডকুমেন্টেশন",login:"লগ ইন",logout:"লগ আউট",lang:"English",
heroTitle:"সম্পদ ভাগ করুন। অংশীদারিত্ব গড়ুন।",heroSub:"ResourceBridge বাংলাদেশে বিশ্ববিদ্যালয়, পলিটেকনিক, এনজিও, ব্যবসা প্রতিষ্ঠান, স্কুল ও কমিউনিটি গ্রুপকে ল্যাব, সরঞ্জাম, স্থান ও প্রশিক্ষণ ভাগ করতে সাহায্য করে — যাচাই করা বুকিং, ডাবল-বুকিং প্রতিরোধ, এবং প্রতিটি ম্যাচের স্পষ্ট ব্যাখ্যা সহ।",
searchPh:"খুঁজুন: প্রজেক্টর, হল, কোডিং মেন্টর…",searchBtn:"খুঁজুন",howTitle:"কীভাবে কাজ করে",step1:"খুঁজুন",step1b:"পাবলিক ডিরেক্টরি দেখুন অথবা প্রয়োজন লিখুন এবং ব্যাখ্যাসহ ম্যাচ পান।",step2:"বুক করুন",step2b:"অনুরোধকারীরা তারিখ বুক করেন। প্রদানকারীরা অনুমোদন দেন। ক্ষমতার বেশি ওভারল্যাপিং অনুরোধ স্বয়ংক্রিয়ভাবে বাতিল হয়।",step3:"ট্র্যাক করুন",step3b:"ড্যাশবোর্ডে আপনার বুকিং, তালিকা ও প্রস্তাব দেখুন। মডারেটররা ডিরেক্টরি নিরাপদ রাখেন।",
dirTitle:"ডিরেক্টরি",free:"শুধু ফ্রি",book:"বুক করুন",priceFree:"ফ্রি",perDay:"/দিন (৳)",loginTitle:"আপনার ওয়ার্কস্পেসে লগ ইন করুন",email:"ইমেইল",password:"পাসওয়ার্ড",registerTitle:"অ্যাকাউন্ট তৈরি করুন (অনুরোধকারী বা প্রদানকারী)",name:"পুরো নাম",role:"আমি একজন",requester:"অনুরোধকারী (আমার সম্পদ দরকার)",provider:"প্রদানকারী (আমি সম্পদ দিই)",register:"রেজিস্টার করে লগ ইন করুন",demoNote:"ডেমো অ্যাকাউন্টে রেজিস্ট্রেশন লাগে না — ক্রেডেনশিয়ালের জন্য ডকুমেন্টেশন (/docs) দেখুন।",dashTitle:"আপনার ড্যাশবোর্ড",matchTitle:"ম্যাচিং: প্রয়োজন বর্ণনা করুন",need:"আপনার কী দরকার? (মূলশব্দ)",category:"বিভাগ",location:"অবস্থান",start:"শুরু",end:"শেষ",quantity:"পরিমাণ",findMatches:"ম্যাচ খুঁজুন",myBookings:"বুকিং",createResource:"একটি সম্পদ অফার করুন (প্রদানকারী)",title:"শিরোনাম",description:"বিবরণ",tags:"ট্যাগ (কমা দিয়ে আলাদা করুন)",availFrom:"উপলব্ধ শুরু",availTo:"উপলব্ধ শেষ",price:"দৈনিক মূল্য BDT পয়সায় (০ = ফ্রি; ১০০ পয়সা = ১ টাকা)",create:"মডারেশনের জন্য পাঠান",bookTitle:"বুকিং অনুরোধ করুন",purpose:"উদ্দেশ্য",requestBooking:"বুকিং অনুরোধ করুন",propTitle:"প্রস্তাব পাঠান",propMsg:"বার্তা",providerId:"প্রদানকারী আইডি (ঐচ্ছিক)",resourceOpt:"সম্পদ (ঐচ্ছিক)",neededBy:"লাগবে কবে",budget:"বাজেট BDT পয়সায় (০ = নেই; ১০০ পয়সা = ১ টাকা)",sendProp:"প্রস্তাব পাঠান",myResources:"আমার সম্পদ",proposals:"প্রস্তাবসমূহ",moderation:"মডারেশন সারি",adminUsers:"ব্যবহারকারী (অ্যাডমিন)",status:"অবস্থা",actions:"কার্যক্রম",approve:"অনুমোদন",reject:"প্রত্যাখ্যান",cancel:"বাতিল",accept:"গ্রহণ",withdraw:"প্রত্যাহার",pause:"বিরতি",resume:"আবার চালু",suspend:"স্থগিত",activate:"সক্রিয় করুন",resources:"সম্পদসমূহ",openProp:"খোলা প্রস্তাব",welcome:"স্বাগতম",noResults:"কোনো ফলাফল নেই। অন্য শব্দ দিয়ে চেষ্টা করুন।",score:"ম্যাচ স্কোর",reasons:"কেন এই ম্যাচ",orgTitle:"সংস্থা (বাংলাদেশের প্রতিষ্ঠান ও গ্রুপ)",orgName:"সংস্থার নাম",orgType:"সংস্থার ধরন",district:"জেলা",objectives:"ভাগ করা উদ্দেশ্য (মূলশব্দ)",orgBudget:"বাজেট BDT পয়সায় (১০০ পয়সা = ১ টাকা; ০ = নেই)",createOrg:"সংস্থার প্রোফাইল তৈরি করুন",organizations:"সংস্থাসমূহ",owner:"মালিক",calendarTitle:"উপলব্ধতা ক্যালেন্ডার",calendarHint:"প্রতিদিন আসলে খালি = মোট থেকে ঐ দিনের সর্বোচ্চ একযোগে অনুমোদিত বুকিং বিয়োগ (UTC দিন)। ডেমো বুকিং জানুয়ারি-ফেব্রুয়ারি ২০২৭-এ।",to:"শেষ",loadCalendar:"ক্যালেন্ডার দেখুন",remaining:"আসলে খালি",peakBooked:"সর্বোচ্চ বুকড",day:"দিন",utilizationTitle:"ব্যবহারের হার ও আনুমানিক BDT সাশ্রয়",utilHint:"আনুমানিক সাশ্রয় বলতে তালিকার BDT মূল্যের সঙ্গে সাধারণ বাজারদরের তুলনা (সিড ডেটার ডেমো মান)। এটি শুধু অনুমান — বিল নয়।",loadUtil:"ব্যবহার দেখুন",estSavings:"আনুমানিক সাশ্রয় (BDT)",estCost:"আনুমানিক খরচ (BDT)",maxBudget:"বাজেট সীমা BDT পয়সায় (০ = নেই)",matchOrg:"সংস্থার প্রোফাইল (ঐচ্ছিক)",noOrg:"কোনো সংস্থা নেই",pendingBookingsN:"অপেক্ষমাণ বুকিং",actionOk:"সম্পন্ন",utilPercent:"ব্যবহারের হার",marketRate:"সাধারণ বাজারদর",school:"স্কুল",college:"কলেজ",university:"বিশ্ববিদ্যালয়",ngo:"এনজিও",community_centre:"কমিউনিটি সেন্টার",youth_club:"যুব ক্লাব",clinic:"ক্লিনিক",library:"লাইব্রেরি",polytechnic:"পলিটেকনিক",business:"ব্যবসা প্রতিষ্ঠান",other:"অন্যান্য",quickTitle:"বিচারকদের জন্য দ্রুত সাইন-ইন",quickNote:"আগে থেকে তৈরি ডেমো অ্যাকাউন্ট: এক ক্লিকে ঐ ভূমিকার জন্য আসল লগ-ইন এন্ডপয়েন্ট দিয়ে সাইন-ইন করুন। নিচের ম্যানুয়াল ইমেইল ও পাসওয়ার্ড লগ-ইন আগের মতোই কাজ করে।",quickAdmin:"অ্যাডমিন হিসাবে সাইন-ইন (ডেমো)",quickModerator:"মডারেটর হিসাবে সাইন-ইন (ডেমো)",quickProvider:"প্রদানকারী হিসাবে সাইন-ইন (ডেমো)",quickProvider2:"প্রদানকারী ২ হিসাবে সাইন-ইন (ডেমো)",quickRequester:"অনুরোধকারী হিসাবে সাইন-ইন (ডেমো)",quickRequester2:"অনুরোধকারী ২ হিসাবে সাইন-ইন (ডেমো)",signedInAs:"সাইন-ইন করেছেন"}
};
var lang="en"; var user=null;
var DEMO_QUICK={admin:{email:"admin@resourcebridge.demo",password:"AdminDemo!2026"},moderator:{email:"moderator@resourcebridge.demo",password:"ModeratorDemo!2026"},provider:{email:"provider@resourcebridge.demo",password:"ProviderDemo!2026"},provider2:{email:"provider2@resourcebridge.demo",password:"Provider2Demo!2026"},requester:{email:"requester@resourcebridge.demo",password:"RequesterDemo!2026"},requester2:{email:"requester2@resourcebridge.demo",password:"Requester2Demo!2026"} };
try{ var saved=localStorage.getItem("rb_lang"); if(saved==="bn"||saved==="en"){lang=saved;} }catch(e){}
function t(k){ return (I18N[lang]&&I18N[lang][k])||I18N.en[k]||k; }
function applyUserLocale(){
  if(user&&user.locale==="bn") lang="bn";
  else if(user&&user.locale==="en") lang="en";
  applyLang();
}
function applyLang(){
  document.documentElement.setAttribute("lang", lang==="bn"?"bn":"en");
  var els=document.querySelectorAll("[data-i18n]");
  for(var i=0;i<els.length;i++){ var k=els[i].getAttribute("data-i18n"); els[i].textContent=t(k); }
  var ar=document.querySelectorAll("[data-i18n-aria]");
  for(var a=0;a<ar.length;a++){ ar[a].setAttribute("aria-label", t(ar[a].getAttribute("data-i18n-aria"))); }
  var ph=document.querySelectorAll("[data-i18n-ph]");
  for(var j=0;j<ph.length;j++){ ph[j].setAttribute("placeholder", t(ph[j].getAttribute("data-i18n-ph"))); }
  var btn=document.getElementById("langToggle"); if(btn){ btn.textContent=t("lang"); btn.setAttribute("aria-label", t("lang")); }
  try{ localStorage.setItem("rb_lang",lang); }catch(e){}
}
function esc(s){ return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;"); }
function setStatus(msg,isErr){
  var el=document.getElementById("status"); if(!el) return;
  el.hidden=!msg; el.textContent=msg||""; el.className="status"+(isErr?" error":"");
}
function api(path,opts){
  opts=opts||{}; var method=(opts.method||"GET").toUpperCase();
  var headers={"Accept":"application/json"};
  if(method!=="GET"){ headers["X-ResourceBridge-Action"]="1"; }
  var init={method:method,credentials:"same-origin",headers:headers};
  if(opts.body!==undefined){ headers["Content-Type"]="application/json"; init.body=JSON.stringify(opts.body); }
  return fetch(path,init).then(function(r){
    return r.json().catch(function(){return {};}).then(function(data){
      if(!r.ok){ var m=(data&&data.error&&data.error.message)||("HTTP "+r.status); var err=new Error(m); err.status=r.status; throw err; }
      return data;
    });
  });
}
function money(poisha){ if(!poisha) return t("priceFree"); var amt=(Number(poisha)/100).toFixed(2); return (lang==="bn"?"\u09f3":"BDT ")+amt+t("perDay"); }
function resourceCard(r){
  var tags=String(r.tags||"").split(",").filter(Boolean).map(function(x){return '<span class="tag">'+esc(x.trim())+'</span>';}).join("");
  var canBook=(!user||user.role==="requester");
  var mkt=(r.market_rate_per_day_bdt_poisha||r.market_rate_per_day_poisha)?('<p class="meta">'+esc(t("marketRate"))+': '+esc(money(r.market_rate_per_day_bdt_poisha||r.market_rate_per_day_poisha))+' · '+esc(t("estSavings"))+': '+esc(money(Math.max(0,(Number(r.market_rate_per_day_bdt_poisha||r.market_rate_per_day_poisha||0)-Number(r.price_per_day_bdt_poisha||r.price_per_day_poisha||0)))))+'/'+esc(t("day"))+'</p>'):"";
  return '<article><h3>'+esc(r.title)+'</h3><p class="meta">'+esc(r.category||"")+' · '+esc(r.location||"")+' · '+esc(money(r.price_per_day_bdt_poisha!==undefined?r.price_per_day_bdt_poisha:r.price_per_day_poisha))+'</p><p>'+esc(r.description||"")+'</p><p>'+tags+'</p><p class="meta">'+t("status")+': '+esc(r.status)+' · '+t("quantity")+': '+esc(r.quantity)+'</p>'+mkt+(canBook?('<button type="button" data-book="'+esc(r.id)+'">'+esc(t("book"))+'</button>'):"")+'</article>';
}
function fillResourceSelect(resources){
  var sel=document.getElementById("bookingResource"); var sel2=document.getElementById("propResource"); var sel3=document.getElementById("calendarResource");
  if(sel){ var h='<option value="">—</option>'; resources.forEach(function(r){ h+='<option value="'+esc(r.id)+'">'+esc(r.title)+' (#'+esc(r.id)+')</option>'; }); sel.innerHTML=h; }
  if(sel2){ var h2='<option value="">—</option>'; resources.forEach(function(r){ h2+='<option value="'+esc(r.id)+'">'+esc(r.title)+' (#'+esc(r.id)+')</option>'; }); sel2.innerHTML=h2; }
  if(sel3){ var h3='<option value="">—</option>'; resources.forEach(function(r){ h3+='<option value="'+esc(r.id)+'">'+esc(r.title)+' (#'+esc(r.id)+')</option>'; }); sel3.innerHTML=h3; }
}
function loadHomeDirectory(params){
  var el=document.getElementById("homeResults"); if(!el) return;
  api("/api/resources?"+params).then(function(d){
    var list=d.resources||[];
    el.innerHTML=list.length?('<div class="grid">'+list.map(resourceCard).join("")+'</div>'):'<p>'+esc(t("noResults"))+'</p>';
    bindBookButtons(el);
  }).catch(function(e){ el.innerHTML='<p>'+esc(e.message)+'</p>'; });
}
function bindBookButtons(root){
  var btns=(root||document).querySelectorAll("[data-book]");
  for(var i=0;i<btns.length;i++){ btns[i].addEventListener("click",function(ev){
    var id=ev.currentTarget.getAttribute("data-book");
    var sel=document.getElementById("bookingResource"); if(sel){ sel.value=id; }
    window.location.hash="bookTitle";
    var start=document.getElementById("bkStart"); if(start){ start.focus(); }
    setStatus("Resource #"+id+" selected. "+t("bookTitle")+".");
  }); }
}
function loadDirectory(params){
  var el=document.getElementById("dirResults"); if(!el) return;
  api("/api/resources"+(params?"?"+params:"")).then(function(d){
    var list=d.resources||[];
    el.innerHTML=list.length?('<div class="grid">'+list.map(resourceCard).join("")+'</div>'):'<p>'+esc(t("noResults"))+'</p>';
    bindBookButtons(el); fillResourceSelect(list);
  }).catch(function(e){ el.innerHTML='<p>'+esc(e.message)+'</p>'; });
}
function refreshAll(){
  if(!user) return;
  api("/api/dashboard").then(function(d){
    var el=document.getElementById("dashboardCards"); if(!el) return;
    var c=d.counts||{};
    var b=c.bookings||{}; var total=0; ["pending","approved","rejected","cancelled","completed"].forEach(function(k){ total+=Number(b[k]||0); });
    var statLabels={pending:"Pending",approved:"Approved",rejected:"Rejected",cancelled:"Cancelled",completed:"Completed"};
    var stats='<div class="booking-stats"><div class="booking-stat"><span>Total bookings</span><strong>'+esc(total)+'</strong></div>';
    ["pending","approved","rejected","cancelled","completed"].forEach(function(k){if(k!=="completed"||b[k]!==undefined)stats+='<div class="booking-stat '+k+'"><span>'+statLabels[k]+'</span><strong>'+esc(Number(b[k]||0))+'</strong></div>';}); stats+='</div>';
    el.innerHTML='<div class="grid">'
      +'<article><h3>'+esc(t("myBookings"))+'</h3><p>'+esc(d.role)+'</p>'+stats+'</article>'
      +'<article><h3>'+esc(t("estSavings"))+'</h3><p>'+esc(money(d.estimatedSavingsBdtPoisha||0))+'</p><p class="small">'+esc(t("utilHint"))+'</p></article>'
      +'<article><h3>'+esc(t("resources"))+'</h3><p>'+esc(c.resources==null?"—":c.resources)+'</p></article>'
      +'<article><h3>'+esc(t("openProp"))+'</h3><p>'+esc(c.openProposals==null?"—":c.openProposals)+'</p></article>'
      +'<article><h3>'+esc(t("moderation"))+'</h3><p>'+esc(c.pendingResources==null?"—":c.pendingResources)+' pending</p></article></div>';
  }).catch(function(e){ setStatus(e.message,true); });
  api("/api/bookings").then(function(d){
    var el=document.getElementById("bookingList"); if(!el) return;
    var rows=d.bookings||[];
    if(!rows.length){ el.innerHTML='<p>'+esc(t("noResults"))+'</p>'; return; }
    var h='<div class="table-wrap"><table aria-label="'+esc(t("myBookings"))+'"><caption class="caption-note">'+esc(t("myBookings"))+'</caption><thead><tr><th scope="col">#</th><th scope="col">'+esc(t("resources"))+'</th><th scope="col">'+esc(t("start"))+'</th><th scope="col">'+esc(t("end"))+'</th><th scope="col">'+esc(t("quantity"))+'</th><th scope="col">'+esc(t("status"))+'</th><th scope="col">'+esc(t("actions"))+'</th></tr></thead><tbody>';
    rows.forEach(function(b){
      h+='<tr><td>'+esc(b.id)+'</td><td>#'+esc(b.resource_id)+'</td><td>'+esc(b.start_at)+'</td><td>'+esc(b.ends_at)+'</td><td>'+esc(b.quantity)+'</td><td>'+esc(b.status)+'</td><td>';
      var isModUser=(user.role==="admin"||user.role==="moderator");
      var isBookingProviderOwner=(user.role==="provider"&&Number(b.provider_id)===Number(user.id));
      var canApproveRejectBooking=(b.status==="pending"&&isBookingProviderOwner);
      var canCancelBooking=((b.status==="pending"||b.status==="approved")&&(Number(b.requester_id)===Number(user.id)||isBookingProviderOwner||isModUser));
      if(canApproveRejectBooking){ h+='<button type="button" data-bkact="approve" data-id="'+esc(b.id)+'">'+esc(t("approve"))+'</button> <button type="button" class="danger" data-bkact="reject" data-id="'+esc(b.id)+'">'+esc(t("reject"))+'</button> '; }
      if(canCancelBooking){ h+='<button type="button" class="secondary" data-bkact="cancel" data-id="'+esc(b.id)+'">'+esc(t("cancel"))+'</button>'; }
      h+='</td></tr>';
    });
    h+='</tbody></table></div>'; el.innerHTML=h;
    var btns=el.querySelectorAll("[data-bkact]");
    for(var i=0;i<btns.length;i++){ btns[i].addEventListener("click",function(ev){
      var act=ev.currentTarget.getAttribute("data-bkact"); var id=ev.currentTarget.getAttribute("data-id");
      api("/api/bookings/"+id,{method:"PATCH",body:{action:act}}).then(function(){ setStatus(t("actionOk")+": "+act+" #"+id); refreshAll(); loadDirectory("limit=50"); }).catch(function(e){ setStatus(e.message,true); });
    }); }
  }).catch(function(e){ setStatus(e.message,true); });
  api("/api/proposals").then(function(d){
    var el=document.getElementById("proposalList"); if(!el) return;
    var rows=d.proposals||[];
    if(!rows.length){ el.innerHTML='<p>'+esc(t("noResults"))+'</p>'; return; }
    var h='<div class="table-wrap"><table aria-label="'+esc(t("proposals"))+'"><caption class="caption-note">'+esc(t("proposals"))+'</caption><thead><tr><th scope="col">#</th><th scope="col">'+esc(t("title"))+'</th><th scope="col">'+esc(t("status"))+'</th><th scope="col">'+esc(t("actions"))+'</th></tr></thead><tbody>';
    rows.forEach(function(p){
      h+='<tr><td>'+esc(p.id)+'</td><td>'+esc(p.title)+'<br><span class="meta">'+esc(p.message||"")+'</span></td><td>'+esc(p.status)+'</td><td>';
      var isModUserP=(user.role==="admin"||user.role==="moderator");
      var isTargetProvider=(user.role==="provider"&&p.provider_id!=null&&Number(p.provider_id)===Number(user.id));
      var canAcceptProposal=(p.status==="open"&&isTargetProvider);
      var canRejectProposal=(p.status==="open"&&(isTargetProvider||isModUserP));
      var canWithdrawProposal=((p.status==="open"||p.status==="accepted")&&(Number(p.requester_id)===Number(user.id)||isModUserP));
      if(canAcceptProposal){ h+='<button type="button" data-pact="accept" data-id="'+esc(p.id)+'">'+esc(t("accept"))+'</button> '; }
      if(canRejectProposal){ h+='<button type="button" class="danger" data-pact="reject" data-id="'+esc(p.id)+'">'+esc(t("reject"))+'</button> '; }
      if(canWithdrawProposal){ h+='<button type="button" class="secondary" data-pact="withdraw" data-id="'+esc(p.id)+'">'+esc(t("withdraw"))+'</button>'; }
      h+='</td></tr>';
    });
    h+='</tbody></table></div>'; el.innerHTML=h;
    var btns=el.querySelectorAll("[data-pact]");
    for(var i=0;i<btns.length;i++){ btns[i].addEventListener("click",function(ev){
      var act=ev.currentTarget.getAttribute("data-pact"); var id=ev.currentTarget.getAttribute("data-id");
      api("/api/proposals/"+id,{method:"PATCH",body:{action:act}}).then(function(){ setStatus(t("actionOk")+": "+act+" #"+id); refreshAll(); }).catch(function(e){ setStatus(e.message,true); });
    }); }
  }).catch(function(e){ setStatus(e.message,true); });
  if(user.role==="provider"||user.role==="admin"){
    api("/api/resources?mine=1&limit=100").then(function(d){
      var el=document.getElementById("myResources"); if(!el) return;
      var rows=d.resources||[];
      if(!rows.length){ el.innerHTML='<p>'+esc(t("noResults"))+'</p>'; return; }
      var h='<div class="table-wrap"><table aria-label="'+esc(t("myResources"))+'"><caption class="caption-note">'+esc(t("myResources"))+'</caption><thead><tr><th scope="col">#</th><th scope="col">'+esc(t("title"))+'</th><th scope="col">'+esc(t("status"))+'</th><th scope="col">'+esc(t("actions"))+'</th></tr></thead><tbody>';
      rows.forEach(function(r){
        h+='<tr><td>'+esc(r.id)+'</td><td>'+esc(r.title)+'</td><td>'+esc(r.status)+'</td><td>';
        var canPauseResume=((user.role==="provider"&&Number(r.provider_id)===Number(user.id))||user.role==="admin"||user.role==="moderator");
        if(r.status==="active"&&canPauseResume){ h+='<button type="button" class="secondary" data-ract="paused" data-id="'+esc(r.id)+'">'+esc(t("pause"))+'</button>'; }
        if(r.status==="paused"&&canPauseResume){ h+='<button type="button" data-ract="active" data-id="'+esc(r.id)+'">'+esc(t("resume"))+'</button>'; }
        h+='</td></tr>';
      });
      h+='</tbody></table></div>'; el.innerHTML=h;
      var btns=el.querySelectorAll("[data-ract]");
      for(var i=0;i<btns.length;i++){ btns[i].addEventListener("click",function(ev){
        var st=ev.currentTarget.getAttribute("data-ract"); var id=ev.currentTarget.getAttribute("data-id");
        api("/api/resources/"+id,{method:"PATCH",body:{status:st}}).then(function(){ setStatus(t("actionOk")); refreshAll(); loadDirectory("limit=50"); }).catch(function(e){ setStatus(e.message,true); });
      }); }
    }).catch(function(e){ setStatus(e.message,true); });
  }
  if(user.role==="admin"||user.role==="moderator"){
    api("/api/admin/moderation").then(function(d){
      var el=document.getElementById("moderationList"); if(!el) return;
      var rows=d.pendingResources||[];
      var h="";
      if(d.pendingBookings&&d.pendingBookings.length){ h+='<h3>'+esc(t("pendingBookingsN"))+': '+esc(d.pendingBookings.length)+'</h3>'; }
      if(!rows.length){ el.innerHTML=h+'<p>'+esc(t("noResults"))+'</p>'; return; }
      h+='<div class="table-wrap"><table aria-label="'+esc(t("moderation"))+'"><caption class="caption-note">'+esc(t("moderation"))+'</caption><thead><tr><th scope="col">#</th><th scope="col">'+esc(t("title"))+'</th><th scope="col">'+esc(t("status"))+'</th><th scope="col">'+esc(t("actions"))+'</th></tr></thead><tbody>';
      rows.forEach(function(r){
        h+='<tr><td>'+esc(r.id)+'</td><td>'+esc(r.title)+'</td><td>'+esc(r.status)+'</td><td><button type="button" data-mact="active" data-id="'+esc(r.id)+'">'+esc(t("activate"))+'</button> <button type="button" class="danger" data-mact="suspended" data-id="'+esc(r.id)+'">'+esc(t("suspend"))+'</button></td></tr>';
      });
      h+='</tbody></table></div>'; el.innerHTML=h;
      var btns=el.querySelectorAll("[data-mact]");
      for(var i=0;i<btns.length;i++){ btns[i].addEventListener("click",function(ev){
        var st=ev.currentTarget.getAttribute("data-mact"); var id=ev.currentTarget.getAttribute("data-id");
        api("/api/resources/"+id,{method:"PATCH",body:{status:st}}).then(function(){ setStatus(t("actionOk")); refreshAll(); loadDirectory("limit=50"); }).catch(function(e){ setStatus(e.message,true); });
      }); }
    }).catch(function(e){ setStatus(e.message,true); });
  }
  if(user.role==="admin"){
    api("/api/admin/users").then(function(d){
      var el=document.getElementById("userList"); if(!el) return;
      var rows=d.users||[];
      var h='<div class="table-wrap"><table aria-label="'+esc(t("adminUsers"))+'"><caption class="caption-note">'+esc(t("adminUsers"))+'</caption><thead><tr><th scope="col">#</th><th scope="col">'+esc(t("email"))+'</th><th scope="col">'+esc(t("role"))+'</th><th scope="col">'+esc(t("status"))+'</th></tr></thead><tbody>';
      rows.forEach(function(u){ h+='<tr><td>'+esc(u.id)+'</td><td>'+esc(u.email)+'</td><td>'+esc(u.role)+'</td><td>'+esc(u.status)+'</td></tr>'; });
      h+='</tbody></table></div>'; el.innerHTML=h;
    }).catch(function(e){ setStatus(e.message,true); });
  }
}
function loadOrganizations(){
  var listEl=document.getElementById("orgList"); var sel=document.getElementById("matchOrg");
  api("/api/organizations").then(function(d){
    var rows=d.organizations||[];
    if(sel){ var h='<option value="">'+esc(t("noOrg"))+'</option>'; rows.forEach(function(o){ h+='<option value="'+esc(o.id)+'">'+esc(o.name)+' — '+esc(o.district||"")+'</option>'; }); sel.innerHTML=h; }
    if(!listEl) return;
    if(!rows.length){ listEl.innerHTML='<p>'+esc(t("noResults"))+'</p>'; return; }
    listEl.innerHTML='<div class="grid">'+rows.map(function(o){ return '<article><h3>'+esc(o.name)+'</h3><p class="meta">'+esc(t(o.org_type)||o.org_type)+' · '+esc(o.district||"")+'</p><p>'+esc(o.description||"")+'</p><p class="meta">'+esc(t("objectives"))+': '+esc(o.shared_objectives||"")+'</p><p class="meta">'+esc(t("orgBudget"))+': '+esc(money(o.budget_bdt_poisha||o.budget_poisha||0))+' · '+esc(t("owner"))+': '+esc(o.owner_name||o.owner_id)+'</p></article>'; }).join("")+'</div>';
  }).catch(function(e){ if(listEl) listEl.innerHTML='<p>'+esc(e.message)+'</p>'; });
}
function loadCalendar(){
  var el=document.getElementById("calendarResults"); if(!el) return;
  var id=val("calendarResource"); if(!id){ setStatus(t("calendarTitle")+": "+t("noResults"),true); return; }
  var p=new URLSearchParams(); if(val("calFrom"))p.set("from",val("calFrom")); if(val("calTo"))p.set("to",val("calTo"));
  api("/api/resources/"+encodeURIComponent(id)+"/availability?"+p.toString()).then(function(d){
    var days=d.days||[];
    var h='<p class="meta">'+esc(d.resource_title)+' · '+esc(t("quantity"))+': '+esc(d.totalQuantity)+'</p><p class="caption-note">'+esc(t("calendarHint"))+'</p>';
    h+='<div class="table-wrap"><table aria-label="'+esc(t("calendarTitle"))+'"><caption class="caption-note">'+esc(t("calendarTitle"))+'</caption><thead><tr><th scope="col">'+esc(t("day"))+'</th><th scope="col">'+esc(t("remaining"))+'</th><th scope="col">'+esc(t("peakBooked"))+'</th></tr></thead><tbody>';
    days.forEach(function(x){ h+='<tr><td>'+esc(x.date)+'</td><td>'+esc(x.remainingQuantity)+' / '+esc(d.totalQuantity)+'</td><td>'+esc(x.peakBookedQuantity)+'</td></tr>'; });
    h+='</tbody></table></div>'; el.innerHTML=h;
  }).catch(function(e){ setStatus(e.message,true); el.innerHTML='<p>'+esc(e.message)+'</p>'; });
}
function loadUtilization(){
  var el=document.getElementById("utilResults"); if(!el) return;
  var p=new URLSearchParams(); if(val("utilFrom"))p.set("from",val("utilFrom")); if(val("utilTo"))p.set("to",val("utilTo"));
  api("/api/stats/utilization?"+p.toString()).then(function(d){
    var rows=d.resources||[]; var tot=d.totals||{};
    var h='<div class="grid"><article><h3>'+esc(t("estSavings"))+'</h3><p>'+esc(money(d.estimatedSavingsBdtPoisha||0))+'</p><p class="small">'+esc(t("utilHint"))+'</p></article><article><h3>'+esc(t("utilPercent"))+'</h3><p>'+esc(tot.utilizationPercent||0)+'%</p><p class="meta">'+esc(tot.bookedUnitDays||0)+' / '+esc(tot.capacityUnitDays||0)+' '+esc(t("quantity"))+'</p></article></div>';
    if(rows.length){
      h+='<div class="table-wrap"><table aria-label="'+esc(t("utilizationTitle"))+'"><caption class="caption-note">'+esc(t("utilizationTitle"))+'</caption><thead><tr><th scope="col">#</th><th scope="col">'+esc(t("title"))+'</th><th scope="col">'+esc(t("utilPercent"))+'</th><th scope="col">'+esc(t("estSavings"))+'</th></tr></thead><tbody>';
      rows.forEach(function(r){ h+='<tr><td>'+esc(r.resource_id)+'</td><td>'+esc(r.title)+'<br><span class="meta">'+esc(r.location||"")+'</span></td><td>'+esc(r.utilizationPercent)+'%</td><td>'+esc(money(r.estimatedSavingsBdtPoisha||0))+'</td></tr>'; });
      h+='</tbody></table></div>';
    }
    el.innerHTML=h;
  }).catch(function(e){ setStatus(e.message,true); el.innerHTML='<p>'+esc(e.message)+'</p>'; });
}
function showWorkspace(){
  var auth=document.getElementById("authPanel"); if(auth) auth.hidden=!!user;
  var ws=document.getElementById("workspace"); if(ws) ws.hidden=!user;
  var chip=document.getElementById("userChip"); if(chip){ chip.textContent=user?(t("welcome")+", "+user.name+" ("+user.role+")"):""; }
  var lo=document.getElementById("logoutBtn"); if(lo){ lo.hidden=!user; }
  if(!user) return;
  var prov=document.getElementById("providerPanel"); if(prov){ prov.hidden=!(user.role==="provider"||user.role==="admin"); }
  var bkf=document.getElementById("bookingForm"); if(bkf){ bkf.hidden=user.role!=="requester"; }
  var prf=document.getElementById("proposalForm"); if(prf){ prf.hidden=user.role!=="requester"; }
  var mod=document.getElementById("moderationPanel"); if(mod){ mod.hidden=!(user.role==="admin"||user.role==="moderator"); }
  var adm=document.getElementById("adminPanel"); if(adm){ adm.hidden=!(user.role==="admin"); }
  loadDirectory("limit=50"); refreshAll(); loadOrganizations();
}
function val(id){ var el=document.getElementById(id); return el?el.value.trim():""; }
function initExplorer(){
  var form=document.getElementById("explorerForm"); if(!form) return;
  var state={zoom:7,lat:23.8,lon:90.4,matches:[]}; var mlMap=null; var mlMarkers=[];
  if(window.maplibregl){
    mlMap=new window.maplibregl.Map({container:'mapCanvas',style:'https://tiles.openfreemap.org/styles/liberty',center:[90.4,23.8],zoom:6,attributionControl:false});
    mlMap.addControl(new window.maplibregl.NavigationControl(),'top-right');
    mlMap.addControl(new window.maplibregl.AttributionControl({compact:true}),'bottom-right');
    mlMap.on('error',function(){setStatus('The street map provider is unavailable. Resource results remain usable.',true);});
  }
  function project(lat,lon){var x=(lon+180)/360*256*Math.pow(2,state.zoom), y=(1-Math.log(Math.tan(lat*Math.PI/180)+1/Math.cos(lat*Math.PI/180))/Math.PI)/2*256*Math.pow(2,state.zoom);return [x,y];}
  function render(data){
    state.matches=data.matches||[]; var list=document.getElementById("explorerResults"), canvas=document.getElementById("mapCanvas");
    if(!state.matches.length){list.innerHTML='<p>No resources match the verified filters. The list remains available if map tiles fail.</p>';canvas.innerHTML='<p class="map-empty">No mappable results.</p>';return;}
    list.innerHTML=state.matches.map(function(m){var r=m.resource||{};return '<article class="card"><h3>'+esc(r.title)+'</h3><p class="meta">'+esc(r.institution_name||'Synthetic institution')+' · '+esc(r.category||'')+' · '+esc(r.location||'')+'</p><p>'+esc(m.distanceKm==null?'Enter coordinates for straight-line distance':m.distanceKm+' km straight-line')+' · '+esc(money(r.price_per_day_bdt_poisha||0))+' · score '+esc(m.score)+'</p><a class="btn secondary" href="/app?resource='+encodeURIComponent(r.id)+'">View details</a></article>';}).join('');
    if(mlMap){
      mlMarkers.forEach(function(x){x.remove();}); mlMarkers=[]; var bounds=new window.maplibregl.LngLatBounds();
      state.matches.forEach(function(m,i){var r=m.resource||{};if(r.latitude===null||r.latitude===undefined||r.longitude===null||r.longitude===undefined||!Number.isFinite(Number(r.latitude))||!Number.isFinite(Number(r.longitude)))return;var popup=new window.maplibregl.Popup({offset:18}).setHTML('<strong>'+esc(r.title)+'</strong><br>'+esc(r.institution_name||'Institution')+'<br>'+esc(r.category||'')+' · '+esc(m.distanceKm==null?'Distance requires a selected location':m.distanceKm+' km straight-line')+'<br><a href="/app?resource='+encodeURIComponent(r.id)+'">View details</a>');var marker=new window.maplibregl.Marker({color:'#b42318'}).setLngLat([Number(r.longitude),Number(r.latitude)]).setPopup(popup).addTo(mlMap);mlMarkers.push(marker);bounds.extend([Number(r.longitude),Number(r.latitude)]);});
      if(!bounds.isEmpty())mlMap.fitBounds(bounds,{padding:45,maxZoom:10}); setTimeout(function(){mlMap.resize();},50); return;
    }
    canvas.innerHTML=''; var center=project(state.lat,state.lon); var tileZoom=Math.min(state.zoom,6); var tileScale=256*Math.pow(2,tileZoom); var tileCenter=[(state.lon+180)/360*tileScale,(1-Math.log(Math.tan(state.lat*Math.PI/180)+1/Math.cos(state.lat*Math.PI/180))/Math.PI)/2*tileScale]; var tx=Math.floor(tileCenter[0]/256),ty=Math.floor(tileCenter[1]/256); for(var dx=-1;dx<=1;dx++)for(var dy=-1;dy<=1;dy++){var im=document.createElement('img');im.alt='OpenFreeMap geographic basemap';im.loading='lazy';im.src='https://tiles.openfreemap.org/natural_earth/ne2sr/'+tileZoom+'/'+(tx+dx)+'/'+(ty+dy)+'.png';im.style.position='absolute';im.style.width='256px';im.style.height='256px';im.style.left=(dx*256+canvas.clientWidth/2-128)+'px';im.style.top=(dy*256+canvas.clientHeight/2-128)+'px';im.onerror=function(){this.remove();};canvas.appendChild(im);} state.matches.forEach(function(m){var r=m.resource||{};if(!Number.isFinite(Number(r.latitude)))return;var p=project(Number(r.latitude),Number(r.longitude)), el=document.createElement('button');el.className='map-marker';el.type='button';el.style.left=(p[0]-center[0]+canvas.clientWidth/2-9)+'px';el.style.top=(p[1]-center[1]+canvas.clientHeight/2-9)+'px';el.title=r.title+' ('+(m.distanceKm==null?'distance unavailable':m.distanceKm+' km')+')';el.addEventListener('click',function(){list.querySelector('article:nth-child('+(state.matches.indexOf(m)+1)+')').scrollIntoView({block:'nearest'});});canvas.appendChild(el);});
  }
  function search(){var p=new URLSearchParams();if(val('exploreQ'))p.set('q',val('exploreQ'));if(val('exploreCategory'))p.set('category',val('exploreCategory'));if(val('exploreLat')&&val('exploreLon')){p.set('lat',val('exploreLat'));p.set('lon',val('exploreLon'));p.set('radius_km',val('exploreRadius'));state.lat=Number(val('exploreLat'));state.lon=Number(val('exploreLon'));}if(val('exploreBudget'))p.set('max_budget_bdt_poisha',String(Number(val('exploreBudget'))*100));fetch('/api/explore?'+p.toString()).then(function(r){return r.json().then(function(d){if(!r.ok)throw new Error(d.error&&d.error.message||'Search failed');return d;});}).then(render).catch(function(e){document.getElementById('explorerResults').textContent=e.message;});}
  form.addEventListener('submit',function(e){e.preventDefault();search();}); var use=document.getElementById('useLocation');if(use)use.addEventListener('click',function(){if(!navigator.geolocation){setStatus('Location is unavailable in this browser.',true);return;}navigator.geolocation.getCurrentPosition(function(pos){document.getElementById('exploreLat').value=pos.coords.latitude.toFixed(6);document.getElementById('exploreLon').value=pos.coords.longitude.toFixed(6);search();},function(){setStatus('Location permission was denied. You can enter coordinates manually.',true);});});
  ['mapZoomIn','mapZoomOut'].forEach(function(id){var b=document.getElementById(id);if(b)b.addEventListener('click',function(){state.zoom=Math.max(3,Math.min(12,state.zoom+(id==='mapZoomIn'?1:-1)));if(state.matches.length)render({matches:state.matches});});});
  search();
}
function init(){
  applyLang();
  initExplorer();
  var tog=document.getElementById("langToggle");
  if(tog){ tog.addEventListener("click",function(){ lang=(lang==="en"?"bn":"en"); applyLang(); loadOrganizations(); if(document.getElementById("calendarResource")&&val("calendarResource")) loadCalendar(); if(document.getElementById("utilResults")) loadUtilization(); if(user){refreshAll(); loadDirectory("limit=50");} loadHomeDirectory(new URLSearchParams(location.search).toString()); }); }
  var hs=document.getElementById("homeSearch");
  if(hs){ hs.addEventListener("submit",function(e){ e.preventDefault(); var p=new URLSearchParams(); if(val("homeQ"))p.set("q",val("homeQ")); if(val("homeLoc"))p.set("location",val("homeLoc")); if(val("homeCat"))p.set("category",val("homeCat")); window.location.href="/app?"+p.toString(); }); }
  loadHomeDirectory(new URLSearchParams(location.search).toString());
  var params=new URLSearchParams(location.search);
  if(document.getElementById("dirQ")){
    if(params.get("q")) document.getElementById("dirQ").value=params.get("q");
    if(params.get("location")) document.getElementById("dirLoc").value=params.get("location");
    if(params.get("category")) document.getElementById("dirCat").value=params.get("category");
  }
  var lf=document.getElementById("loginForm");
  if(lf){ lf.addEventListener("submit",function(e){ e.preventDefault();
    api("/api/auth/login",{method:"POST",body:{email:val("loginEmail"),password:val("loginPassword")}}).then(function(d){ user=d.user; applyUserLocale(); setStatus(t("welcome")+", "+user.name); showWorkspace(); }).catch(function(err){ setStatus(err.message,true); });
  }); }
  var quickBtns=document.querySelectorAll("[data-quick-login]");
  for(var qb=0;qb<quickBtns.length;qb++){ quickBtns[qb].addEventListener("click",function(ev){
    var cred=DEMO_QUICK[ev.currentTarget.getAttribute("data-quick-login")]; if(!cred) return;
    api("/api/auth/login",{method:"POST",body:{email:cred.email,password:cred.password}}).then(function(d){ user=d.user; applyUserLocale(); setStatus(t("signedInAs")+": "+user.name+" ("+user.role+")"); showWorkspace(); }).catch(function(err){ setStatus(err.message,true); });
  }); }
  var rf=document.getElementById("registerForm");
  if(rf){ rf.addEventListener("submit",function(e){ e.preventDefault();
    api("/api/auth/register",{method:"POST",body:{name:val("regName"),email:val("regEmail"),password:val("regPassword"),role:val("regRole"),locale:lang}}).then(function(d){ user=d.user; setStatus(t("welcome")+", "+user.name); showWorkspace(); }).catch(function(err){ setStatus(err.message,true); });
  }); }
  var lo=document.getElementById("logoutBtn");
  if(lo){ lo.addEventListener("click",function(){ api("/api/auth/logout",{method:"POST",body:{}}).then(function(){ user=null; showWorkspace(); setStatus(""); }).catch(function(err){ setStatus(err.message,true); }); }); }
  var ds=document.getElementById("dirSearch");
  if(ds){ ds.addEventListener("submit",function(e){ e.preventDefault(); var p=new URLSearchParams(); if(val("dirQ"))p.set("q",val("dirQ")); if(val("dirCat"))p.set("category",val("dirCat")); if(val("dirLoc"))p.set("location",val("dirLoc")); var f=document.getElementById("dirFree"); if(f&&f.checked)p.set("free","1"); p.set("limit","50"); loadDirectory(p.toString()); }); }
  var mf=document.getElementById("matchForm");
  if(mf){ mf.addEventListener("submit",function(e){ e.preventDefault();
    var p=new URLSearchParams(); if(val("matchQ"))p.set("q",val("matchQ")); if(val("matchCat"))p.set("category",val("matchCat")); if(val("matchLoc"))p.set("location",val("matchLoc")); if(val("matchStart"))p.set("start_at",new Date(val("matchStart")).toISOString()); if(val("matchEnd"))p.set("ends_at",new Date(val("matchEnd")).toISOString()); if(val("matchQty"))p.set("quantity",val("matchQty")); if(val("matchOrg"))p.set("organization_id",val("matchOrg")); if(val("matchObjectives"))p.set("objectives",val("matchObjectives")); if(val("matchBudget"))p.set("max_budget_bdt_poisha",val("matchBudget"));
    api("/api/matches?"+p.toString()).then(function(d){
      var el=document.getElementById("matchResults"); var list=d.matches||[];
      if(!list.length){ el.innerHTML='<p>'+esc(t("noResults"))+'</p>'; return; }
      var h='<div class="grid">'+list.map(function(m){
        var reasons=(m.reasons||[]).map(function(r){ return '<li>'+esc(lang==="bn"?(r.bn||r.en):(r.en||r.bn))+'</li>'; }).join("");
        var pct=Math.round(100*m.score/(m.maxScore||120));
        var bucket=Math.max(0,Math.min(100,Math.round(pct/10)*10));
        var canBookMatch=(!user||user.role==="requester");
        return '<article><h3>'+esc(m.resource.title)+'</h3><p class="meta">'+esc(t("score"))+': '+esc(m.score)+' / '+esc(m.maxScore)+' · '+esc(t("remaining"))+': '+esc(m.availableQuantity)+' / '+esc(m.totalQuantity)+' · '+esc(t("estCost"))+': '+esc(money(m.estimatedCostBdtPoisha||0))+(m.estimatedSavingsBdtPoisha>0?(' · '+esc(t("estSavings"))+': '+esc(money(m.estimatedSavingsBdtPoisha))+' ('+esc(t("utilHint").split(".")[0])+'.)'):"")+'</p><div class="scorebar" role="img" aria-label="'+esc(t("score"))+' '+esc(pct)+'%"><i class="w'+esc(bucket)+'"></i></div><p class="meta">'+esc(t("reasons"))+':</p><ul>'+reasons+'</ul>'+(canBookMatch?('<button type="button" data-book="'+esc(m.resource.id)+'">'+esc(t("book"))+'</button>'):"")+'</article>';
      }).join("")+'</div>';
      el.innerHTML=h; bindBookButtons(el);
    }).catch(function(err){ setStatus(err.message,true); });
  }); }
  var bf=document.getElementById("bookingForm");
  if(bf){ bf.addEventListener("submit",function(e){ e.preventDefault();
    var body={resource_id:Number(val("bookingResource")),start_at:new Date(val("bkStart")).toISOString(),ends_at:new Date(val("bkEnd")).toISOString(),quantity:Number(val("bkQty")||1),purpose:val("bkPurpose")};
    api("/api/bookings",{method:"POST",body:body}).then(function(){ setStatus(t("bookTitle")+": "+t("actionOk")); refreshAll(); }).catch(function(err){ setStatus(err.message,true); });
  }); }
  var resf=document.getElementById("resourceForm");
  if(resf){ resf.addEventListener("submit",function(e){ e.preventDefault();
    var body={title:val("resTitle"),category:val("resCat")||"general",description:val("resDesc"),location:val("resLoc"),tags:val("resTags"),quantity:Number(val("resQty")||1),price_per_day_bdt_poisha:Number(val("resPrice")||0),available_from:val("resFrom")?new Date(val("resFrom")).toISOString():null,available_to:val("resTo")?new Date(val("resTo")).toISOString():null};
    api("/api/resources",{method:"POST",body:body}).then(function(){ setStatus(t("createResource")+": "+t("actionOk")); refreshAll(); }).catch(function(err){ setStatus(err.message,true); });
  }); }
  var pf=document.getElementById("proposalForm");
  if(pf){ pf.addEventListener("submit",function(e){ e.preventDefault();
    var body={title:val("propTitle"),message:val("propMsg"),provider_id:val("propProviderId")?Number(val("propProviderId")):null,resource_id:val("propResource")?Number(val("propResource")):null,needed_by:val("propNeeded")?new Date(val("propNeeded")).toISOString():null,budget_bdt_poisha:Number(val("propBudget")||0)};
    api("/api/proposals",{method:"POST",body:body}).then(function(){ setStatus(t("sendProp")+": "+t("actionOk")); refreshAll(); }).catch(function(err){ setStatus(err.message,true); });
  }); }
  var of=document.getElementById("orgForm");
  if(of){ of.addEventListener("submit",function(e){ e.preventDefault();
    var body={name:val("orgName"),org_type:val("orgType"),district:val("orgDistrict"),description:val("orgDesc"),shared_objectives:val("orgObjectives"),budget_bdt_poisha:Number(val("orgBudget")||0)};
    api("/api/organizations",{method:"POST",body:body}).then(function(){ setStatus(t("orgTitle")+": "+t("actionOk")); loadOrganizations(); }).catch(function(err){ setStatus(err.message,true); });
  }); }
  var cf=document.getElementById("calendarForm");
  if(cf){ cf.addEventListener("submit",function(e){ e.preventDefault(); loadCalendar(); }); }
  var uf=document.getElementById("utilForm");
  if(uf){ uf.addEventListener("submit",function(e){ e.preventDefault(); loadUtilization(); }); }
  loadOrganizations();
  api("/api/auth/me").then(function(d){ user=d.user; showWorkspace(); }).catch(function(){ user=null; showWorkspace(); loadHomeDirectory("limit=6"); });
}
if(document.readyState==="loading"){ document.addEventListener("DOMContentLoaded",init); } else { init(); }
})();
`;

function pageShell(title, mainHtml, extraHead) {
  return '<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n'
    + '<title>' + title + ' — ResourceBridge</title>\n<meta name="description" content="ResourceBridge: community sharing of equipment, venues and skills with checked bookings and explainable matching.">\n'
    + '<link rel="stylesheet" href="/assets/styles.css?v=20261231-5">\n<link rel="stylesheet" href="/assets/maplibre-gl.css">\n<script type="module" src="/assets/maplibre-loader.js"></script>\n<script src="/assets/app.js?v=20261231-6" defer></script>\n' + (extraHead || '')
    + '</head>\n<body>\n<a class="skip" href="#main" data-i18n="skip">Skip to main content</a>\n'
    + '<header class="site"><div class="bar"><a class="logo" href="/">ResourceBridge</a>'
    + '<nav class="main" aria-label="Main"><a href="/#directory" data-i18n="browse">Browse resources</a><a href="/app" data-i18n="app">Open workspace</a><a href="/docs" data-i18n="docs">Documentation</a>'
    + '<span id="userChip" aria-live="polite"></span><button type="button" id="logoutBtn" class="secondary" data-i18n="logout" hidden>Log out</button>'
    + '<button type="button" id="langToggle" aria-label="Switch language">বাংলা</button></nav></div></header>\n'
    + '<main id="main">\n' + mainHtml + '\n</main>\n'
    + '<footer class="site"><div class="bar"><p>ResourceBridge — Share Resources. Build Partnerships. · Edge MVP · Synthetic demo data only — no real-world lending is implied. · <a href="/docs" class="footer-link">Documentation &amp; disclosures</a></p></div></footer>\n'
    + '</body>\n</html>\n';
}

const HOME_MAIN = `
<section class="hero">
<h1 data-i18n="heroTitle">Share Resources. Build Partnerships.</h1>
<p class="lede" data-i18n="heroSub">ResourceBridge helps universities, polytechnics, NGOs, businesses, schools and community groups in Bangladesh share labs, equipment, venues and training — with checked bookings, no double-booking, and clear reasons for every match.</p>
<form id="homeSearch" class="inline" aria-label="Search resources">
<label><span data-i18n="need">What do you need? (keywords)</span><input id="homeQ" name="q" type="search" data-i18n-ph="searchPh" placeholder="Search: projector, hall, coding mentor…"></label>
<label><span data-i18n="category">Category</span><select id="homeCat" name="category"><option value="">—</option><option>venue</option><option>equipment</option><option>mentorship</option><option>general</option></select></label>
<label><span data-i18n="location">Location</span><input id="homeLoc" name="location" type="text"></label>
<button type="submit" data-i18n="searchBtn">Search</button>
</form>
<p><a class="btn" href="/app" data-i18n="app">Open workspace</a> <a class="btn secondary" href="/docs">Demo accounts &amp; docs</a></p>
</section>
<section id="directory" aria-labelledby="dirH">
<h2 id="dirH" data-i18n="dirTitle">Directory</h2>
<div id="homeResults" aria-live="polite"><p>Loading…</p></div>
<noscript><p>JavaScript is disabled. API at <a href="/api/resources">/api/resources</a> still returns JSON.</p></noscript>
</section>
<section class="card" id="resourceExplorer" aria-labelledby="explorerTitle">
<h2 id="explorerTitle">Resource Explorer &amp; Map</h2>
<p class="small">Search verified listings by location. Distances are straight-line estimates. The map uses OpenFreeMap tiles with OpenStreetMap data attribution.</p>
<form id="explorerForm" class="inline"><label>Need<input id="exploreQ" type="search" placeholder="electronics laboratory near Dhaka"></label><label>Category<select id="exploreCategory"><option value="">Any</option><option>venue</option><option>equipment</option><option>mentorship</option></select></label><label>Latitude<input id="exploreLat" type="number" step="any" placeholder="23.8103"></label><label>Longitude<input id="exploreLon" type="number" step="any" placeholder="90.4125"></label><label>Radius<select id="exploreRadius"><option>5</option><option>10</option><option selected>25</option><option>50</option><option>100</option></select></label><label>Budget (BDT)<input id="exploreBudget" type="number" min="0" step="1"></label><button type="submit">Search map</button><button type="button" class="secondary" id="useLocation">Use my location</button></form>
<div class="explorer-layout"><div id="explorerResults" class="explorer-list" aria-live="polite"><p>Enter a need or location to explore resources.</p></div><div class="map-shell" id="resourceMap" aria-label="Resource map"><div class="map-canvas" id="mapCanvas"><p class="map-empty">Map markers appear after a search.</p></div><div class="map-controls"><button type="button" id="mapZoomIn" aria-label="Zoom in">+</button><button type="button" id="mapZoomOut" aria-label="Zoom out">−</button></div><div class="map-attribution">© <a href="https://openfreemap.org/" target="_blank" rel="noreferrer">OpenFreeMap</a> · © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors</div></div></div>
</section>
<section aria-labelledby="howH">
<h2 id="howH" data-i18n="howTitle">How it works</h2>
<div class="grid">
<article><h3 data-i18n="step1">Find it</h3><p data-i18n="step1b">Browse the public directory or describe a need and get explainable matches.</p></article>
<article><h3 data-i18n="step2">Book it</h3><p data-i18n="step2b">Requesters book dates. Providers approve. Overlapping requests beyond capacity are rejected automatically.</p></article>
<article><h3 data-i18n="step3">Track it</h3><p data-i18n="step3b">Dashboards show your bookings, listings and proposals. Moderators keep the directory safe.</p></article>
</div>
</section>
<div id="status" class="status" role="status" aria-live="polite" hidden></div>
`;

const APP_MAIN = `
<div id="status" class="status" role="status" aria-live="polite" hidden></div>
<section class="card" id="resourceExplorer" aria-labelledby="explorerTitle"><h2 id="explorerTitle">Resource Explorer &amp; Map</h2><p class="small">Search verified listings by location. Distances are straight-line estimates. OpenFreeMap geographic tiles are loaded only after a search. OpenStreetMap data attribution is shown below the map.</p><form id="explorerForm" class="inline"><label>Need<input id="exploreQ" type="search" placeholder="electronics laboratory near Dhaka"></label><label>Category<select id="exploreCategory"><option value="">Any</option><option>venue</option><option>equipment</option><option>mentorship</option></select></label><label>Latitude<input id="exploreLat" type="number" step="any"></label><label>Longitude<input id="exploreLon" type="number" step="any"></label><label>Radius<select id="exploreRadius"><option>5</option><option>10</option><option selected>25</option><option>50</option><option>100</option></select></label><label>Budget (BDT)<input id="exploreBudget" type="number" min="0"></label><button type="submit">Search map</button><button type="button" class="secondary" id="useLocation">Use my location</button></form><div class="explorer-layout"><div id="explorerResults" class="explorer-list" aria-live="polite"><p>Enter a need or location to explore resources.</p></div><div class="map-shell" id="resourceMap" aria-label="Resource map"><div class="map-canvas" id="mapCanvas"><p class="map-empty">Map markers appear after a search.</p></div><div class="map-controls"><button type="button" id="mapZoomIn" aria-label="Zoom in">+</button><button type="button" id="mapZoomOut" aria-label="Zoom out">−</button></div><div class="map-attribution">© <a href="https://openfreemap.org/" target="_blank" rel="noreferrer">OpenFreeMap</a> · © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors</div></div></div></section>
<section id="authPanel" class="card" aria-labelledby="loginH">
<h1 id="loginH" data-i18n="loginTitle">Log in to your workspace</h1>
<div id="quickLogin">
<h2 data-i18n="quickTitle">Quick sign-in for judges</h2>
<p class="small" data-i18n="quickNote">Pre-created demo accounts: one click signs you in through the real log-in endpoint for that role. The manual email and password log-in below works as before.</p>
<div class="roles">
<button type="button" class="secondary" data-quick-login="admin" data-i18n="quickAdmin">Sign in as Admin (demo)</button>
<button type="button" class="secondary" data-quick-login="moderator" data-i18n="quickModerator">Sign in as Moderator (demo)</button>
<button type="button" class="secondary" data-quick-login="provider" data-i18n="quickProvider">Sign in as Provider (demo)</button>
<button type="button" class="secondary" data-quick-login="provider2" data-i18n="quickProvider2">Sign in as Provider 2 (demo)</button>
<button type="button" class="secondary" data-quick-login="requester" data-i18n="quickRequester">Sign in as Requester (demo)</button>
<button type="button" class="secondary" data-quick-login="requester2" data-i18n="quickRequester2">Sign in as Requester 2 (demo)</button>
</div>
</div>
<form id="loginForm">
<label><span data-i18n="email">Email</span><input id="loginEmail" name="email" type="email" autocomplete="username" required></label>
<label><span data-i18n="password">Password</span><input id="loginPassword" name="password" type="password" autocomplete="current-password" required></label>
<button type="submit" data-i18n="login">Log in</button>
</form>
<p class="small" data-i18n="demoNote">Demo accounts need no registration — see Documentation (/docs) for credentials.</p>
<details><summary data-i18n="registerTitle">Create an account (requester or provider)</summary>
<form id="registerForm">
<label><span data-i18n="name">Full name</span><input id="regName" name="name" type="text" autocomplete="name" required></label>
<label><span data-i18n="email">Email</span><input id="regEmail" name="email" type="email" autocomplete="email" required></label>
<label><span data-i18n="password">Password</span><input id="regPassword" name="password" type="password" autocomplete="new-password" minlength="10" required></label>
<label><span data-i18n="role">I am a</span><select id="regRole" name="role"><option value="requester" data-i18n="requester">Requester (I need resources)</option><option value="provider" data-i18n="provider">Provider (I offer resources)</option></select></label>
<button type="submit" data-i18n="register">Register and log in</button>
</form></details>
</section>

<section id="workspace" hidden>
<h1 data-i18n="dashTitle">Your dashboard</h1>
<div id="dashboardCards" aria-live="polite"></div>

<fieldset><legend data-i18n="orgTitle">Organizations (Bangladesh institutions &amp; groups)</legend>
<p class="small" data-i18n="orgBudget">Budget in BDT poisha (100 poisha = BDT 1; 0 = none)</p>
<form id="orgForm">
<label><span data-i18n="orgName">Organization name</span><input id="orgName" type="text" required></label>
<label><span data-i18n="orgType">Organization type</span><select id="orgType"><option value="school" data-i18n="school">School</option><option value="college" data-i18n="college">College</option><option value="university" data-i18n="university">University</option><option value="polytechnic" data-i18n="polytechnic">Polytechnic</option><option value="ngo" data-i18n="ngo">NGO</option><option value="business" data-i18n="business">Business</option><option value="community_centre" data-i18n="community_centre">Community centre</option><option value="youth_club" data-i18n="youth_club">Youth club</option><option value="clinic" data-i18n="clinic">Clinic</option><option value="library" data-i18n="library">Library</option><option value="other" data-i18n="other">Other</option></select></label>
<label><span data-i18n="district">District</span><input id="orgDistrict" type="text"></label>
<label><span data-i18n="description">Description</span><textarea id="orgDesc" rows="2"></textarea></label>
<label><span data-i18n="objectives">Shared objectives (keywords)</span><textarea id="orgObjectives" rows="2"></textarea></label>
<label><span data-i18n="orgBudget">Budget in BDT poisha (100 poisha = BDT 1; 0 = none)</span><input id="orgBudget" type="number" min="0" value="0"></label>
<button type="submit" data-i18n="createOrg">Create organization profile</button>
</form>
<div id="orgList" aria-live="polite"></div>
</fieldset>

<fieldset><legend data-i18n="calendarTitle">Availability calendar</legend>
<p class="small" data-i18n="calendarHint">Remaining units per day = total minus peak concurrently approved bookings (UTC days). Demo seed bookings are in Jan-Feb 2027.</p>
<form id="calendarForm" class="inline">
<label><span data-i18n="resources">Resources</span><select id="calendarResource" required><option value="">—</option></select></label>
<label><span data-i18n="start">Starts</span><input id="calFrom" type="date" value="2027-01-01"></label>
<label><span data-i18n="to">To</span><input id="calTo" type="date" value="2027-01-14"></label>
<button type="submit" data-i18n="loadCalendar" data-i18n-aria="loadCalendar">Show calendar</button>
</form>
<div id="calendarResults" aria-live="polite"></div>
</fieldset>

<fieldset><legend data-i18n="utilizationTitle">Utilization &amp; estimated BDT savings</legend>
<p class="small" data-i18n="utilHint">Estimated savings compare listed BDT prices with typical market rates (demo benchmarks in seed data). Estimates only — not billing.</p>
<form id="utilForm" class="inline">
<label><span data-i18n="start">Starts</span><input id="utilFrom" type="date" value="2027-01-01"></label>
<label><span data-i18n="to">To</span><input id="utilTo" type="date" value="2027-02-01"></label>
<button type="submit" data-i18n="loadUtil" data-i18n-aria="loadUtil">Show utilization</button>
</form>
<div id="utilResults" aria-live="polite"></div>
</fieldset>

<fieldset><legend data-i18n="matchTitle">Matching: describe a need</legend>
<form id="matchForm" class="inline">
<label><span data-i18n="need">What do you need? (keywords)</span><input id="matchQ" type="search"></label>
<label><span data-i18n="category">Category</span><select id="matchCat"><option value="">—</option><option>venue</option><option>equipment</option><option>mentorship</option><option>general</option></select></label>
<label><span data-i18n="location">Location</span><input id="matchLoc" type="text"></label>
<label><span data-i18n="start">Starts</span><input id="matchStart" type="datetime-local"></label>
<label><span data-i18n="end">Ends</span><input id="matchEnd" type="datetime-local"></label>
<label><span data-i18n="quantity">Quantity</span><input id="matchQty" type="number" min="1" value="1"></label>
<label><span data-i18n="matchOrg">Organization profile (optional)</span><select id="matchOrg" data-i18n-aria="matchOrg"><option value="">No organization</option></select></label>
<label><span data-i18n="objectives">Shared objectives (keywords)</span><input id="matchObjectives" type="text"></label>
<label><span data-i18n="maxBudget">Budget cap in BDT poisha (0 = none)</span><input id="matchBudget" type="number" min="0" value="0"></label>
<button type="submit" data-i18n="findMatches">Find matches</button>
</form>
<div id="matchResults" aria-live="polite"></div>
</fieldset>

<fieldset><legend data-i18n="dirTitle">Directory</legend>
<form id="dirSearch" class="inline">
<label><span data-i18n="need">What do you need? (keywords)</span><input id="dirQ" type="search"></label>
<label><span data-i18n="category">Category</span><select id="dirCat"><option value="">—</option><option>venue</option><option>equipment</option><option>mentorship</option><option>general</option></select></label>
<label><span data-i18n="location">Location</span><input id="dirLoc" type="text"></label>
<label><input id="dirFree" type="checkbox"> <span data-i18n="free">Free only</span></label>
<button type="submit" data-i18n="searchBtn">Search</button>
</form>
<div id="dirResults" aria-live="polite"></div>
</fieldset>

<fieldset><legend id="bookTitle" data-i18n="bookTitle">Request a booking</legend>
<form id="bookingForm">
<label><span data-i18n="title">Title</span> — resource<select id="bookingResource" required><option value="">—</option></select></label>
<label><span data-i18n="start">Starts</span><input id="bkStart" type="datetime-local" required></label>
<label><span data-i18n="end">Ends</span><input id="bkEnd" type="datetime-local" required></label>
<label><span data-i18n="quantity">Quantity</span><input id="bkQty" type="number" min="1" value="1" required></label>
<label><span data-i18n="purpose">Purpose</span><input id="bkPurpose" type="text"></label>
<button type="submit" data-i18n="requestBooking">Request booking</button>
</form>
<h3 data-i18n="myBookings">Bookings</h3>
<div id="bookingList" aria-live="polite"></div>
</fieldset>

<section id="providerPanel" class="card" hidden>
<h2 data-i18n="createResource">Offer a resource (providers)</h2>
<form id="resourceForm">
<label><span data-i18n="title">Title</span><input id="resTitle" type="text" required></label>
<label><span data-i18n="category">Category</span><select id="resCat"><option>general</option><option>venue</option><option>equipment</option><option>mentorship</option></select></label>
<label><span data-i18n="description">Description</span><textarea id="resDesc" rows="3"></textarea></label>
<label><span data-i18n="location">Location</span><input id="resLoc" type="text"></label>
<label><span data-i18n="tags">Tags (comma separated)</span><input id="resTags" type="text"></label>
<label><span data-i18n="quantity">Quantity</span><input id="resQty" type="number" min="1" value="1"></label>
<label><span data-i18n="price">Price per day in poisha (0 = free)</span><input id="resPrice" type="number" min="0" value="0"></label>
<label><span data-i18n="availFrom">Available from</span><input id="resFrom" type="datetime-local"></label>
<label><span data-i18n="availTo">Available to</span><input id="resTo" type="datetime-local"></label>
<button type="submit" data-i18n="create">Submit for moderation</button>
</form>
<h3 data-i18n="myResources">My resources</h3>
<div id="myResources" aria-live="polite"></div>
</section>

<fieldset><legend data-i18n="propTitle">Make a proposal</legend>
<form id="proposalForm">
<label><span data-i18n="title">Title</span><input id="propTitle" type="text" required></label>
<label><span data-i18n="propMsg">Message</span><textarea id="propMsg" rows="3"></textarea></label>
<label><span data-i18n="providerId">Provider ID (optional)</span><input id="propProviderId" type="number" min="1"></label>
<label><span data-i18n="resourceOpt">Resource (optional)</span><select id="propResource"><option value="">—</option></select></label>
<label><span data-i18n="neededBy">Needed by</span><input id="propNeeded" type="datetime-local"></label>
<label><span data-i18n="budget">Budget in poisha (0 = none)</span><input id="propBudget" type="number" min="0" value="0"></label>
<button type="submit" data-i18n="sendProp">Send proposal</button>
</form>
<h3 data-i18n="proposals">Proposals</h3>
<div id="proposalList" aria-live="polite"></div>
</fieldset>

<section id="moderationPanel" class="card" hidden>
<h2 data-i18n="moderation">Moderation queue</h2>
<div id="moderationList" aria-live="polite"></div>
</section>

<section id="adminPanel" class="card" hidden>
<h2 data-i18n="adminUsers">Users (admin)</h2>
<div id="userList" aria-live="polite"></div>
</section>
</section>
`;

export const HOME_HTML = pageShell('Home', HOME_MAIN);
export const APP_HTML = pageShell('Workspace', APP_MAIN);

export const DOCS_HTML = pageShell('Documentation', `
<h1>ResourceBridge documentation / ডকুমেন্টেশন</h1>
<p><strong>Share Resources. Build Partnerships.</strong> — সম্পদ ভাগ করুন। অংশীদারিত্ব গড়ুন। ResourceBridge connects universities, polytechnics, NGOs, businesses, schools and community groups across Bangladesh so labs, equipment, venues and training can be shared with checked bookings and explainable matches.</p>
<p><strong>English</strong> · <a href="#bn">বাংলা সারসংক্ষেপ নিচে</a> · Live site: <a href="https://resourcebridge-edge.2023100000453.workers.dev/">https://resourcebridge-edge.2023100000453.workers.dev/</a> · Workspace: <a href="/app">/app</a> · Source: <a href="https://github.com/jitu72/ResourceBridge">github.com/jitu72/ResourceBridge</a> · Health: <a href="/api/health">/api/health</a> (verified <code>db: true</code>)</p>

<section class="card" aria-labelledby="ovH">
<h2 id="ovH">1. Overview — what this is</h2>
<p>ResourceBridge — <strong>Share Resources. Build Partnerships.</strong> (Domain C — SDG 17 “Partnerships for the Goals”, UN Target 17.17) is an original MVP built for this competition round for Bangladesh universities, polytechnics, NGOs, businesses, schools, community centres, youth clubs and libraries. Providers list labs, equipment, venues, training and mentor time; requesters search the directory, get <strong>explainable matches</strong>, and request bookings. Only the owning provider approves or rejects a booking; moderators/admins moderate listings and may cancel bookings or reject proposals for safety, but never approve/accept on a provider’s behalf. Server-side peak-capacity checks prevent approving more units than exist at any instant in a window.</p>
<p>Stack: a single <strong>Cloudflare Worker</strong> (vanilla JavaScript, zero runtime npm dependencies) backed by <strong>Cloudflare D1</strong> (SQLite). Pages are server-rendered strings with vanilla JS, accessible landmarks, labels, focus outlines and an English/বাংলা toggle stored locally.</p>
<h3>Roles actually implemented (server-side RBAC)</h3>
<ul>
<li><strong>requester</strong> — search, match, create bookings (own only), create/withdraw proposals, cancel own bookings.</li>
<li><strong>provider</strong> — create listings (start <em>pending</em> moderation), pause own active listing / resume own paused listing (resume only without edits), approve/reject/cancel bookings on own resources, accept/reject proposals addressed to them. Editing a live listing's content sends it back to <em>pending</em> for re-moderation.</li>
<li><strong>moderator</strong> — activate/suspend any listing (including re-activating after a provider edit), cancel any booking for safety, reject/close proposals, see the moderation queue. Cannot approve/reject a booking on a provider's behalf, cannot accept a proposal on a provider's behalf, and cannot manage user accounts.</li>
<li><strong>admin</strong> — everything moderators can do, plus list users and suspend/activate non-demo, non-admin accounts (seeded demo accounts are protected and cannot be suspended), hard-delete a non-seeded listing (admin only).</li>
</ul>
<p>Every API route re-checks the role on the server; the UI hiding panels is cosmetic only.</p>
</section>

<section class="card" aria-labelledby="credH">
<h2 id="credH">2. Demo credentials (pre-created, no sign-up needed)</h2>
<p>These synthetic judge accounts are seeded by <code>seed.sql</code>. <strong>How to log in:</strong> open <a href="/app">/app</a> → in the top “Log in to your workspace” form enter the role’s email and password → click <strong>Log in</strong> (your workspace panels appear) → use <strong>Log out</strong> in the header to switch accounts. Even quicker: use the “Quick sign-in for judges” buttons at the top of <code>/app</code> (Admin, Moderator, Provider, Provider 2, Requester, Requester 2) — each button signs in through the real <code>POST /api/auth/login</code> endpoint with that pre-created demo account and shows a signed-in status with your name and role; the manual email/password form works exactly as before. No registration, email verification or manual approval needed:</p>
<div class="table-wrap"><table>
<thead><tr><th>Role</th><th>Email</th><th>Password</th><th>Exercises</th></tr></thead>
<tbody>
<tr><td>Admin</td><td><code>admin@resourcebridge.demo</code></td><td><code>AdminDemo!2026</code></td><td>Moderation, user list/suspend, all bookings/listings</td></tr>
<tr><td>Moderator</td><td><code>moderator@resourcebridge.demo</code></td><td><code>ModeratorDemo!2026</code></td><td>Moderation queue, activate/suspend listings, cancel bookings (cannot approve for a provider)</td></tr>
<tr><td>Provider</td><td><code>provider@resourcebridge.demo</code></td><td><code>ProviderDemo!2026</code></td><td>Create listing → moderation, approve bookings, proposals</td></tr>
<tr><td>Provider 2</td><td><code>provider2@resourcebridge.demo</code></td><td><code>Provider2Demo!2026</code></td><td>Second provider data (isolation checks)</td></tr>
<tr><td>Requester</td><td><code>requester@resourcebridge.demo</code></td><td><code>RequesterDemo!2026</code></td><td>Search, matching, book, propose, cancel</td></tr>
<tr><td>Requester 2</td><td><code>requester2@resourcebridge.demo</code></td><td><code>Requester2Demo!2026</code></td><td>Second requester data (isolation checks)</td></tr>
</tbody></table></div>
<p class="small">Public self-registration (requester/provider only) also exists at <code>/app</code>; admin/moderator accounts can never be self-registered. The seeded demo accounts above are <strong>protected</strong>: an admin cannot suspend them, and the seeded demo resources cannot be hard-deleted, so judge logins keep working throughout evaluation.</p>
</section>

<section class="card" aria-labelledby="flowH">
<h2 id="flowH">3. Core flows</h2>
<h3>Search &amp; matching</h3>
<p><code>GET /api/resources?q=&amp;category=&amp;location=&amp;tag=&amp;free=1&amp;limit=&amp;offset=</code> is public and returns only <em>active</em> listings. <code>GET /api/matches?q=&amp;category=&amp;location=&amp;start_at=&amp;ends_at=&amp;quantity=&amp;organization_id=&amp;objectives=&amp;max_budget_bdt_poisha=</code> scores each active resource (base max 120: category 40 exact/20 partial, keywords ≤30 at 10 per hit, location 20, availability ≤15 — 5 when no dates are supplied — free-price bonus 5, capacity 10; shared-objectives ≤20 and budget-fit 10 are added only when supplied, raising maxScore to ≤150) and returns <code>breakdown</code> plus bilingual <code>reasons[]</code>. An organization profile (<code>GET /api/organizations</code>) supplies district, shared objectives and a BDT budget cap when explicit parameters are absent. Capacity uses <strong>actual remaining availability at peak concurrency</strong> in the window (<code>availableQuantity</code>, <code>peakBookedQuantity</code>): disjoint approved bookings never sum. Each match also returns <code>estimatedCostBdtPoisha</code> and <code>estimatedSavingsBdtPoisha</code> — savings are a <strong>labelled estimate</strong> versus the typical market rate stored on the listing (seeded demo benchmarks), never a billing figure. Resources outside the window, over the budget cap, or short at peak are excluded with the reason returned. Money is BDT poisha (100 poisha = BDT 1): DB columns are <code>*_poisha</code> (<code>price_per_day_poisha</code>, <code>market_rate_per_day_poisha</code>, <code>budget_poisha</code>); API/UI fields use <code>*_bdt_poisha</code> — both spellings are accepted on input. Organization profiles accept <code>org_type</code> values school, college, university, polytechnic, ngo, business, community_centre, youth_club, clinic, library and other. Organisations (create/list plus a match selector), the availability calendar and utilisation all have panels in the signed-in <code>/app</code> workspace — they are <strong>not API-only</strong>. <code>GET /api/resources/:id/availability?from=&amp;to=</code> returns a day-by-day (UTC) calendar of remaining units (total − peak booked; max 62 days), and <code>GET /api/stats/utilization?from=&amp;to=</code> returns per-resource utilization plus labelled estimated BDT savings (max 366 days).</p>
<h3>Bookings &amp; overlap prevention</h3>
<p>Creation and approval enforce capacity at <strong>peak concurrency</strong>, not by summing disjoint intervals: at every instant in the requested window, concurrently <em>approved</em> quantities + the candidate quantity must be ≤ the resource's current total quantity (half-open intervals; a booking ending exactly when another starts does not overlap it). The check runs <strong>inside a single atomic SQL statement</strong> on D1/SQLite — an <code>INSERT … SELECT … WHERE NOT EXISTS (over-capacity probe)</code> on creation and a conditional <code>UPDATE … WHERE status='pending' AND NOT EXISTS (…)</code> on approval — so there is no JS check-then-write window and two concurrent approvals of rival pending bookings cannot both succeed (the loser gets <code>409</code> and stays pending). Only the owning provider may approve/reject a booking; moderators/admins may cancel but not approve on a provider's behalf.</p>
<h3>Sessions</h3>
<p>Login sets an <code>HttpOnly</code> session cookie; only the SHA-256 hash of the token is stored (7-day expiry, revocable on logout). Passwords are PBKDF2-HMAC-SHA256 (100k iterations, per-user salt). State-changing cookie requests must send the custom header <code>X-ResourceBridge-Action: 1</code> (CSRF defence); Bearer-token API clients are exempt. Ten failed logins in 10 minutes for one email returns <code>429</code>.</p>
</section>

<section class="card" aria-labelledby="apiH">
<h2 id="apiH">4. API reference (summary)</h2>
<div class="table-wrap"><table>
<thead><tr><th>Method &amp; path</th><th>Auth</th><th>Notes</th></tr></thead>
<tbody>
<tr><td><code>GET /api/health</code></td><td>public</td><td>{ok, db}</td></tr>
<tr><td><code>POST /api/auth/register</code></td><td>public</td><td>requester/provider only, min 10-char password</td></tr>
<tr><td><code>POST /api/auth/login</code> · <code>POST /api/auth/logout</code> · <code>GET /api/auth/me</code></td><td>—</td><td>Cookie or Bearer session</td></tr>
<tr><td><code>GET /api/resources</code> · <code>GET /api/matches</code></td><td>public</td><td>Active listings only for public</td></tr>
<tr><td><code>POST /api/resources</code> · <code>PATCH /api/resources/:id</code> · <code>DELETE /api/resources/:id</code></td><td>provider/admin; admin delete</td><td>New = pending moderation</td></tr>
<tr><td><code>POST /api/bookings</code> · <code>GET /api/bookings</code> · <code>PATCH /api/bookings/:id</code></td><td>requester create; scoped lists</td><td>Actions: approve/reject/cancel</td></tr>
<tr><td><code>POST /api/proposals</code> · <code>GET /api/proposals</code> · <code>PATCH /api/proposals/:id</code></td><td>requester create; scoped lists</td><td>Actions: accept/reject/withdraw</td></tr>
<tr><td><code>GET /api/dashboard</code></td><td>any signed-in role</td><td>Role-scoped counts + recents + labelled estimated BDT savings</td></tr>
<tr><td><code>GET|POST /api/organizations</code> · <code>GET|PATCH /api/organizations/:id</code></td><td>public list/get; signed-in create; owner/admin patch</td><td>Organization profiles (district, shared objectives, BDT budget)</td></tr>
<tr><td><code>GET /api/resources/:id/availability?from=&amp;to=</code></td><td>public for active; owner/moderator otherwise</td><td>Day-bucket remaining units at peak concurrency (max 62 days)</td></tr>
<tr><td><code>GET /api/stats/utilization?from=&amp;to=</code></td><td>public aggregate</td><td>Per-resource utilization % + labelled estimated BDT savings</td></tr>
<tr><td><code>GET /api/admin/moderation</code> · <code>GET /api/admin/users</code></td><td>admin/moderator; admin</td><td>Moderation queue; user list</td></tr>
</tbody></table></div>
<p>Errors are JSON: <code>{ "error": { "code": "...", "message": "..." } }</code> with correct HTTP status (400 validation, 401 unauthenticated, 403 forbidden/CSRF, 404, 409 conflict/overlap, 429 rate-limited).</p>
</section>

<section class="card" aria-labelledby="setupH">
<h2 id="setupH">5. Setup &amp; deployment (Cloudflare free tier)</h2>
<p><strong>Already deployed and verified:</strong> live at <a href="https://resourcebridge-edge.2023100000453.workers.dev/">resourcebridge-edge.2023100000453.workers.dev</a> — Cloudflare D1 (<code>resourcebridge-edge-db</code>, APAC) seeded via Wrangler <strong>4.177.0</strong>, <code>/api/health</code> verified <code>db: true</code>. To redeploy/reproduce:</p>
<pre><code># 1. Create the D1 database (free tier: 5 GB, generous request limits)
npx wrangler d1 create resourcebridge-edge-db
#    → put the printed database_id into wrangler.toml (d1_databases)

# 2. Apply schema + synthetic demo seed
npx wrangler d1 execute resourcebridge-edge-db --file=edge/schema.sql
npx wrangler d1 execute resourcebridge-edge-db --file=edge/seed.sql

# 3. Deploy the Worker (entry: edge/src/index.js, binding: DB) — Wrangler 4.177.0 used live
npx wrangler deploy
# Local:  npx wrangler dev   ·   Tests (no Cloudflare needed):
cd edge && npm test</code></pre>
<p><strong>Upgrading an existing database (organization types):</strong> a fresh database from the current <code>schema.sql</code> already accepts <code>polytechnic</code> and <code>business</code> organization types. An existing database created from the older schema needs the separate non-destructive migration in <code>edge/migrations/0001_add_polytechnic_business_org_types.sql</code> (it rebuilds the organizations table, copies every row verbatim, and widens the CHECK — re-running <code>schema.sql</code> alone will not widen it). Run it before deploying the updated Worker; see <code>edge/migrations/README.md</code> for recovery notes:</p>
<pre><code># From the repository root (existing remote database; add --local for local dev):
npx wrangler d1 execute resourcebridge-edge-db --file=edge/migrations/0001_add_polytechnic_business_org_types.sql
# Verify the widened constraint and per-type counts, then deploy:
npx wrangler d1 execute resourcebridge-edge-db --command="SELECT sql FROM sqlite_master WHERE type='table' AND name='organizations';"
npx wrangler d1 execute resourcebridge-edge-db --command="SELECT org_type, COUNT(*) AS n FROM organizations GROUP BY org_type ORDER BY org_type;"
npx wrangler deploy
# Optional synthetic institutional supplement (after seed.sql on a fresh DB, or
# after the migration above on an existing DB; idempotent, uses no fixed ids):
npx wrangler d1 execute resourcebridge-edge-db --file=edge/seed-supplement.sql</code></pre>
<p>Free-tier fit: one Worker, one D1 database, no KV/Queues/R2, no external APIs, no build step — static pages are served by the Worker itself from <code>/assets/*</code> routes.</p>
<p><strong>D1/SQLite compatibility:</strong> the Worker uses only core SQLite through D1 prepared statements (parameter-bound queries, <code>INSERT … SELECT</code>, conditional <code>UPDATE</code> with <code>EXISTS</code>/<code>UNION</code>/<code>GROUP BY … HAVING</code> probe subqueries, <code>LIMIT/OFFSET</code>). Capacity safety does <strong>not</strong> rely on interactive multi-statement transactions (which D1 does not expose like a classic SQL client) or on <code>db.batch()</code>: each guarded write is one atomic statement. The Node test harness (<code>node:sqlite</code>) executes the exact same <code>schema.sql</code> statements, so SQL syntax/semantics are regression-tested locally without a Cloudflare account. All money columns are BDT <strong>poisha</strong> (100 poisha = BDT 1).</p>
<h3>Tests</h3>
<p><code>npm test</code> (<strong>46/46 pass</strong>, verified on Node <strong>v22.23.4</strong>; <code>npm run check</code> passes) runs <code>node --test tests/</code>: an in-memory <code>node:sqlite</code> database applies the exact <code>schema.sql</code> + <code>seed.sql</code>, then exercises login/RBAC, search, matching scores, booking overlap on create <em>and</em> approve, proposals, moderation, dashboards, organisations, calendar, utilisation, CSRF-header rejection, and the HTML pages — including regressions for the brand tagline/audiences, directory-first landing, authorized row buttons (no unusable cancel/withdraw), CSP-safe score bars and table wrapping, judge quick sign-in through the real login endpoint, polytechnic/business organization types on a fresh database, the <code>0001</code> D1 migration upgrade of an old-schema database, and the idempotent synthetic seed supplement. Fresh in-memory DB per test file ⇒ repeatable. Playwright E2E is 28/28 pass and live smoke is 66/66 pass on the deployed build.</p>
</section>

<section class="card" aria-labelledby="discH">
<h2 id="discH">6. Model &amp; dependency disclosures (truthful)</h2>
<ul>
<li><strong>Human team:</strong> supplied the team brief/requirements (the only specific human contribution documented here); the human Team Leader owns the portal submission. No other human-coding claim is made.</li>
<li><strong>Generative AI / orchestration:</strong> Codex GPT-6 — orchestration/deployment. OpenCode CLI <strong>2.4.1</strong> — <code>opencode/muse-ember-1.1-free</code> (<strong>Muse Ember 1.1 Free</strong>): shipped Worker, unit tests, documentation, demo script and smoke work; <code>opencode/flint-v1.1-free</code>: geographic module task; OpenCode free usage limit was reached before completion; <code>opencode/crux-alpha-free</code>: alternate Next.js draft explored and <strong>discarded unused — no contribution to the shipped app</strong>. All shipped structure, schema, API, matching rules, seed data and tests were written/generated for this project and verified by running the test suite (46/46). No code was copied from existing projects, templates or tutorials.</li>
<li><strong>Runtime dependencies:</strong> none. No npm packages are bundled or imported by the Worker. Pages use only project-authored vanilla HTML/CSS/JS served from <code>/assets/*</code>; no CDN, webfonts, images or third-party APIs/datasets are loaded.</li>
<li><strong>Tooling (not shipped):</strong> Wrangler CLI <strong>4.177.0</strong> (via <code>npx</code>, official Cloudflare tool) used for the live D1/Worker deployment; Node ≥22 built-ins (<code>node:sqlite</code>, <code>node:test</code>; verified v22.23.4) for tests. Neither is a runtime dependency of the deployed Worker.</li>
<li><strong>Data &amp; estimates:</strong> every user, listing, booking, proposal and organisation shown is synthetic demo data invented for this MVP (<code>seed.sql</code>), including invented market-rate benchmarks used only for the labelled estimated cost/savings figures (never billing). Nothing here represents a real lender, borrower or transaction.</li>
<li><strong>Platform:</strong> Cloudflare Workers + D1 provide hosting, TLS and the database only; all application code is project-authored as disclosed above.</li>
</ul>
</section>

<section class="card" aria-labelledby="limH">
<h2 id="limH">7. Known limitations — read before judging</h2>
<p><strong>BridgeAI and Resource Map:</strong> <code>POST /api/bridge-ai</code> is authenticated and optional. It sends only the query to the configured OpenRouter free model, validates the response, and falls back to deterministic search when disabled, rate-limited or unavailable. The model never scores, invents or books resources. <code>GET /api/explore</code> applies Haversine straight-line distance to synthetic coordinates. OpenFreeMap tile failure leaves list results usable.</p>
<ul>
<li><strong>Demo-grade auth hardening:</strong> PBKDF2 + hashed session tokens + login throttling are implemented, but there is no email verification, password reset, MFA, or leaked-password check. Password policy is length-only (≥10).</li>
<li><strong>Pending bookings do not reserve units:</strong> creation is atomically guarded against already-<em>approved</em> peak concurrency, but two pending requests for the last unit can both be created; whichever the provider approves first wins (the second approval atomically fails with 409). This is intentional provider arbitration, not double-booking of approved units.</li>
<li><strong>No payments, deposits, messaging, or identity verification.</strong> Resource Map uses synthetic coordinates and OpenFreeMap tiles; straight-line distance is not travel distance. Prices and budgets are informational BDT poisha amounts (planning caps, not escrow); the estimated-savings figure uses seeded/provider-declared typical market rates and is an estimate only. Delivery/handover is arranged outside the app. Organization profiles have a single owning account in this MVP — multi-member organization RBAC is not implemented.</li>
<li><strong>No notifications:</strong> status changes appear on next page load / <code>GET /api/auth/me</code> poll; there is no email/push/SSE.</li>
<li><strong>Moderation is human:</strong> new listings stay <em>pending</em> until a moderator/admin activates them; there is no automated content filter or image upload (text/tags only).</li>
<li><strong>Matching is a transparent heuristic</strong> (documented weights above), not ML. Resource Explorer can add up to 15 straight-line proximity points when coordinates are supplied. Ratings are not collected. Price contributes a small free-resource bonus; budget/objectives and estimated savings are explained per match but savings are not scored.</li>
<li><strong>Dates are UTC ISO-8601;</strong> the UI's <code>datetime-local</code> values are converted in the browser. Recurring bookings and iCal export are out of scope (a simple availability calendar and utilization views are included). API error messages are English-only; all form/table/button controls are bilingual (EN/বাংলা).</li>
<li><strong>Free-tier ceilings:</strong> Worker request/CPU and D1 storage limits apply; the login-attempt table is never auto-pruned in this MVP.</li>
<li><strong>Seed availability windows</strong> are fixed demo ranges in 2026–2027; after <code>2027-12-31</code> seeded resources stop matching dated searches until re-seeded.</li>
</ul>
</section>

<section class="card" id="bn" aria-labelledby="bnH">
<h2 id="bnH">বাংলা সারসংক্ষেপ</h2>
<p>ResourceBridge — সম্পদ ভাগ করুন। অংশীদারিত্ব গড়ুন। (Share Resources. Build Partnerships.) বাংলাদেশে বিশ্ববিদ্যালয়, পলিটেকনিক, এনজিও, ব্যবসা প্রতিষ্ঠান, স্কুল ও সম্প্রদায়ের ল্যাব, সরঞ্জাম, হল, প্রশিক্ষণ ও মেন্টর সময় ভাগাভাগির একটি MVP। Cloudflare Worker + D1 দিয়ে তৈরি, কোনো রানটাইম লাইব্রেরি নেই। ভূমিকা অনুযায়ী (requester, provider, moderator, admin) সার্ভার-সাইড অনুমতি যাচাই হয়। বুকিং তৈরির সময় এবং অনুমোদনের সময় ওভারল্যাপ যাচাই করা হয় — ক্ষমতার বেশি হলে 409 এরর। ম্যাচিং স্কোরের প্রতিটি পয়েন্টের ব্যাখ্যা (কারণ) ইংরেজি ও বাংলায় দেখানো হয়।</p>
<p>ডেমো অ্যাকাউন্ট (উপরে সারণি দেখুন): admin@resourcebridge.demo / AdminDemo!2026, moderator@resourcebridge.demo / ModeratorDemo!2026, provider@resourcebridge.demo / ProviderDemo!2026, provider2@resourcebridge.demo / Provider2Demo!2026, requester@resourcebridge.demo / RequesterDemo!2026, requester2@resourcebridge.demo / Requester2Demo!2026 — রেজিস্ট্রেশন ছাড়াই /app থেকে লগ ইন করা যাবে (শীর্ষের লগইন ফর্মে ইমেইল ও পাসওয়ার্ড দিয়ে “Log in”, অথবা “Quick sign-in for judges” বোতামে এক ক্লিকে আসল লগ-ইন দিয়ে; অ্যাকাউন্ট বদলাতে হেডারের “Log out”)। সকল ডেটা সিন্থেটিক ডেমো ডেটা। সীমাবদ্ধতা: ইমেইল যাচাই, পেমেন্ট, নোটিফিকেশন ও ম্যাপ নেই; নতুন তালিকা মডারেশন অনুমোদনের পর সক্রিয় হয়।</p>
<p>প্রকাশ: মানব দল কেবল টিম ব্রিফ/প্রয়োজন দিয়েছে এবং টিম লিডার পোর্টাল জমা দেন; Codex GPT-6 অর্কেস্ট্রেশন; OpenCode CLI 2.4.1-এর opencode/muse-ember-1.1-free (Muse Ember 1.1 Free) দিয়ে শিপ করা Worker, টেস্ট, ডকুমেন্টেশন ও ডেমো করা হয়েছে; opencode/flint-v1.1-free Playwright কাজে (চলমান, ফলাফল দাবি করা হয়নি); opencode/crux-alpha-free-এর Next খসড়া বাতিল — শিপ করা অ্যাপে এর কোনো অবদান নেই। কোনো বাইরের প্রজেক্টের কোড কপি করা হয়নি। রানটাইম নির্ভরতা: শূন্য।</p>
<p>নতুন সুবিধা: সংস্থা প্রোফাইল (জেলা, ভাগ করা উদ্দেশ্য, BDT বাজেট) ম্যাচিংয়ে ব্যবহৃত হয়; উপলব্ধতা ক্যালেন্ডারে প্রতিদিন আসলে খালি একক দেখায় (সর্বোচ্চ একযোগে ব্যবহার অনুযায়ী); ব্যবহারের হার ও আনুমানিক BDT সাশ্রয় স্পষ্টভাবে “অনুমান” হিসেবে চিহ্নিত (বাজারদর ডেমো মান)। ডেমো বিচারক অ্যাকাউন্ট ও সিড সম্পদ সংরক্ষিত — স্থগিত/মুছে ফেলা যায় না।</p>
</section>
`);
