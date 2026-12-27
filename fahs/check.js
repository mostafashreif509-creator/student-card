// برنامج الفحص: عرض فقط. البيانات كلها بتيجي من برنامج المتابعة، ومفيش هنا أي إضافة أو تعديل.
const API = "https://wpssgkdrukctwfxukogv.supabase.co/rest/v1/rpc/";
const KEY = "sb_publishable_kxfeFBMDO7ite7agT1G9zw_CNQiPJVx";
const IDLE = 15 * 60 * 1000;
const $ = (id) => document.getElementById(id);
const OFFLINE = "تعذر الاتصال. اتأكد من النت وجرّب تاني.";
const LOCKED = "الدخول مقفول مؤقتًا، بسبب ٥ محاولات غلط أو فتح ١٠٠ كارت في ساعة. جرّب بعد ساعة.";

let hash = "", page = null, turn = 0, idle = 0;

async function call(name, args) {
  const r = await fetch(API + name, { method: "POST", cache: "no-store", headers: { apikey: KEY, "Content-Type": "application/json" }, body: JSON.stringify(args) });
  if (!r.ok) throw new Error("server " + r.status);
  return r.json();
}
async function pinHash(pin, salt, rounds) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(pin), "PBKDF2", false, ["deriveBits"]);
  const bytes = Uint8Array.from(atob(salt.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: bytes, iterations: rounds }, key, 256);
  return Array.from(new Uint8Array(bits), (b) => b.toString(16).padStart(2, "0")).join("");
}

// كود مكتوب، أو محتوى الكيو آر اللي على الكارت. الرمز المشفّر بيتفك على السيرفر بعد الباسورد بس.
function readCode(text) {
  let t = String(text).trim().replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d));
  const link = /#c--([A-Za-z0-9]+)$/.exec(t);
  if (link) t = link[1];
  t = t.replace(/[\s-]/g, "").toUpperCase();
  return /^([A-Z][0-9]{5}|FHS[0-9A-F]{28})$/.test(t) ? t : "";
}

function show(id) {
  for (const x of ["login", "home", "view"]) $(x).hidden = x !== id;
  if (id !== "view") $("stage").replaceChildren();
  $("scene").hidden = id === "view";
  playScene(id !== "view");
}
function note(text, bad) {
  show("home");
  $("note").className = bad ? "note bad" : "note";
  $("note").textContent = text;
}
function lock(message) {
  turn++;
  hash = "";
  clearTimeout(idle);
  closeCamera();
  note("");
  $("code").value = "";
  show("login");
  $("login-msg").textContent = message || "";
  $("pin").focus();
}
function awake() {
  if (!hash) return;
  clearTimeout(idle);
  idle = setTimeout(() => lock("البرنامج اتقفل لأنه بقاله ربع ساعة من غير استخدام. اكتب الرقم السري تاني."), IDLE);
}

$("login-form").onsubmit = async (e) => {
  e.preventDefault();
  const pin = $("pin").value.trim(), button = e.target.querySelector("button");
  if (!pin) return;
  button.disabled = true;
  button.textContent = "لحظة…";
  $("login-msg").textContent = "";
  try {
    const salt = await call("guest_salt", {});
    if (!salt) $("login-msg").textContent = "الرقم السري لسه متضبطش من برنامج المتابعة.";
    else {
      const h = await pinHash(pin, salt.salt, salt.rounds || 150000);
      const r = await call("check_page", { p_hash: h, p_code: "" });
      if (r.locked) $("login-msg").textContent = LOCKED;
      else if (!r.ok) $("login-msg").textContent = "الباسورد غير صحيح.";
      else {
        hash = h;
        page = null;
        $("pin").value = "";
        $("peek").checked = false;
        $("pin").type = "password";
        note("");
        $("code").focus();
        awake();
      }
    }
  } catch { $("login-msg").textContent = OFFLINE; }
  button.disabled = false;
  button.textContent = "دخول";
};

async function open(text) {
  let code = readCode(text);
  const mine = ++turn, sealed = code.length > 6;
  if (!code) return note("الكود ده مش كود طالب. الكود حرف وبعده ٥ أرقام، زي A01001.", true);
  $("code").value = sealed ? "" : code;
  $("code").blur();
  note("بيجيب بيانات الطالب…");
  try {
    const [r, look] = await Promise.all([call("check_page", { p_hash: hash, p_code: code }), page || call("check_app", {})]);
    if (mine !== turn) return;
    if (r.locked) return note(LOCKED, true);
    if (!r.ok) return lock("الرقم السري اتغيّر من برنامج المتابعة. اكتب الرقم الجديد.");
    if (!r.card || !r.rows) return note(sealed ? "الكيو آر ده مش بتاع كارت طالب." : "مفيش طالب بالكود " + code + ". راجع الكود وجرّب تاني.", true);
    if (sealed) $("code").value = code = r.code;
    page = look;
    const frame = document.createElement("iframe");
    frame.title = "صفحة الطالب";
    frame.src = "student.html#c--" + code;
    window.CHECK = { page, result: r };
    note("");
    show("view");
    $("shown").textContent = code;
    $("stage").replaceChildren(frame);
  } catch { if (mine === turn) note(OFFLINE, true); }
}
window.checkFailed = () => note("صفحة الطالب ما فتحتش. جرّب تاني.", true);
window.checkAwake = awake;
$("peek").onchange = () => { $("pin").type = $("peek").checked ? "text" : "password"; };
$("search").onsubmit = (e) => { e.preventDefault(); if ($("code").value.trim()) open($("code").value); };
$("back").onclick = () => { note(""); $("code").value = ""; $("code").focus(); };
for (const b of document.querySelectorAll("[data-lock]")) b.onclick = () => lock();
const playScene = (on) => on ? $("intro").play().catch(() => {}) : $("intro").pause();
// الخلفية: ألوان الفيديو نفسه بتكمّل على باقي الشاشة من غير خط فاصل
function sceneBlend(host,get){let P=70,a=document.createElement("canvas"),k=document.createElement("canvas"),g=a.getContext("2d"),q=k.getContext("2d"),last=0,sp=[],still=matchMedia("(prefers-reduced-motion:reduce)").matches;a.className="bl-soft";k.className="bl-spark";host.append(a,k);
let frame=t=>{if(!host.isConnected)return;requestAnimationFrame(frame);if(document.hidden||t-last<45)return;let dt=Math.min(120,t-last);last=t;let o=get();if(!o)return;let W=innerWidth,H=host.clientHeight||innerHeight,s=o.src,sw=s.videoWidth||s.naturalWidth||s.width,sh=s.videoHeight||s.naturalHeight||s.height,b=o.box;if(!sw||!b.width||!b.height)return;
let cw=64,z=cw/(W+2*P),ch=Math.ceil((H+2*P)*z);if(a.width!==cw||a.height!==ch){a.width=cw;a.height=ch}
let r=Math.max(b.width/sw,b.height/sh),vw=b.width/r,vh=b.height/r,sx=(sw-vw)/2,sy=(sh-vh)/2,cut=Math.min(vh,sh*(o.cut||1)-sy),dw=b.width,dh=cut*r,L=b.left+P,T=b.top+P;
g.setTransform(1,0,0,1,0,0);g.fillStyle="#050b16";g.fillRect(0,0,cw,ch);
try{for(let i=-2;i<3;i++)for(let j=-2;j<4;j++){let x=L+i*dw,y=T+j*dh;if(x>W+2*P||x+dw<0||y>H+2*P||y+dh<0)continue;let fx=i%2?-1:1,fy=j%2?-1:1;g.setTransform(fx*z,0,0,fy*z,(fx<0?x+dw:x)*z,(fy<0?y+dh:y)*z);g.drawImage(s,sx,sy,vw,cut,0,0,dw,dh)}}catch{return}
g.setTransform(z,0,0,z,0,0);let dim=(x0,y0,x1,y1,x,y,w,h,e)=>{if(w<=0||h<=0)return;let c=g.createLinearGradient(x0,y0,x1,y1);c.addColorStop(0,`rgba(5,11,22,${e})`);c.addColorStop(.4,"rgba(5,11,22,.8)");c.addColorStop(1,"rgba(5,11,22,.9)");g.fillStyle=c;g.fillRect(x,y,w,h)},FW=W+2*P,FH=H+2*P,R=L+dw,B=T+dh,f=Math.max(220,H*.45);
dim(0,B,0,B+f,0,B,FW,FH-B,.42);dim(0,T,0,T-f,0,0,FW,T,.3);dim(R,0,R+f,0,R,0,FW-R,FH,.3);dim(L,0,L-f,0,0,0,L,FH,.3);
if(k.width!==W||k.height!==H){k.width=W;k.height=H}q.clearRect(0,0,W,H);if(still)return;let n=Math.min(46,Math.round(W*H/15e3));while(sp.length<n)sp.push({x:Math.random()*W,y:Math.random()*H,v:8+Math.random()*20,d:Math.random()*6.3,l:3+Math.random()*7,p:Math.random()*6.3});
q.lineCap="round";for(let e of sp){e.d+=(Math.random()-.5)*.12;e.x+=Math.cos(e.d)*e.v*.5*dt/1e3;e.y-=e.v*dt/1e3;e.p+=dt/700;if(e.y<-12){e.y=H+10;e.x=Math.random()*W}if(e.x<-12)e.x=W+10;if(e.x>W+12)e.x=-10;q.strokeStyle=`rgba(255,205,105,${(.38+.3*Math.sin(e.p)).toFixed(2)})`;q.lineWidth=1.4;q.beginPath();q.moveTo(e.x,e.y);q.lineTo(e.x-Math.cos(e.d)*e.l*.6,e.y+e.l);q.stroke()}};requestAnimationFrame(frame)}
const still = new Image();
still.src = "intro.jpg";
sceneBlend($("blend"), () => {
  if ($("scene").hidden) return null;
  const v = $("intro"), src = v.readyState >= 2 && !(v.paused && !v.currentTime) ? v : still.complete && still.naturalWidth ? still : null;
  return src && { src, box: v.getBoundingClientRect(), cut: 0.962 };
});
document.addEventListener("pointerdown", () => { if ($("intro").paused && !$("scene").hidden) playScene(true); });
playScene(true);
document.addEventListener("visibilitychange", () => { if (!document.hidden && !$("scene").hidden) playScene(true); });

// الكاميرا: الصورة بتتقري على الجهاز نفسه ومبتتبعتش لأي مكان.
let stream = null, scanning = 0;
function closeCamera() {
  scanning++;
  stream?.getTracks().forEach((t) => t.stop());
  stream = null;
  $("video").srcObject = null;
  $("camera").hidden = true;
}
async function openCamera() {
  const mine = ++scanning, video = $("video"), msg = $("cam-msg");
  msg.textContent = "وجّه الكاميرا على الكيو آر اللي على الكارت.";
  $("camera").hidden = false;
  $("cam-close").focus();
  try {
    if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error(), { name: "NotFoundError" });
    const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 } } });
    if (mine !== scanning) return s.getTracks().forEach((t) => t.stop());
    stream = s;
    video.srcObject = s;
    await video.play();
  } catch (x) {
    if (mine !== scanning) return;
    msg.textContent = x.name === "NotAllowedError" ? "الكاميرا مقفولة على البرنامج. اسمح بيها من إعدادات المتصفح، أو اكتب الكود." : "مفيش كاميرا شغالة على الجهاز ده. اكتب الكود بدلها.";
    return;
  }
  const canvas = document.createElement("canvas"), ctx = canvas.getContext("2d", { willReadFrequently: true });
  const look = () => {
    if (mine !== scanning) return;
    if (video.videoWidth) {
      const k = Math.min(1, 800 / Math.max(video.videoWidth, video.videoHeight));
      canvas.width = Math.round(video.videoWidth * k);
      canvas.height = Math.round(video.videoHeight * k);
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const shot = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const found = jsQR(shot.data, shot.width, shot.height, { inversionAttempts: "dontInvert" });
      if (found?.data) {
        const code = readCode(found.data);
        if (code) { closeCamera(); navigator.vibrate?.(60); return open(code); }
        msg.textContent = "الكيو آر ده مش بتاع كارت طالب.";
      }
    }
    setTimeout(look, 120);
  };
  look();
}
$("scan").onclick = openCamera;
$("cam-close").onclick = () => { closeCamera(); $("scan").focus(); };
addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("camera").hidden) closeCamera(); });
document.addEventListener("visibilitychange", () => { if (document.hidden) closeCamera(); });
for (const t of ["pointerdown", "keydown"]) addEventListener(t, awake);

// التثبيت: زرار على الكمبيوتر والأندرويد، وشرح على الآيفون.
let installer = null;
const installed = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); installer = e; $("install").hidden = installed; });
addEventListener("appinstalled", () => { installer = null; $("install").hidden = true; });
$("install").onclick = async () => {
  if (!installer) return;
  const ask = installer;
  installer = null;
  $("install").hidden = true;
  await ask.prompt();
};
navigator.serviceWorker?.register("sw.js").catch(() => {});

// كل ما البرنامج يتفتح أو يرجع للشاشة: لو فيه نسخة أحدث، شاشة الدخول بتتحدث لوحدها
async function freshen() {
  if (document.hidden || $("login").hidden || $("pin").value) return;
  try {
    const v = /data-v="(\d+)"/.exec(await (await fetch("./?t=" + Date.now(), { cache: "no-store" })).text())?.[1];
    if (!v || v === document.documentElement.dataset.v || sessionStorage.getItem("fresh") === v) return;
    if ($("login").hidden || $("pin").value) return;
    sessionStorage.setItem("fresh", v);
    location.reload();
  } catch {}
}
document.addEventListener("visibilitychange", freshen);
freshen();
