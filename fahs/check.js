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

// كود مكتوب، أو محتوى الكيو آر اللي على الكارت.
function readCode(text) {
  let t = String(text).trim().replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d));
  const link = /#c--([A-Za-z0-9]+)$/.exec(t);
  if (link) t = link[1];
  t = t.replace(/[\s-]/g, "").toUpperCase();
  return /^[A-Z][0-9]{5}$/.test(t) ? t : "";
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
  const code = readCode(text), mine = ++turn;
  if (!code) return note("الكود ده مش كود طالب. الكود حرف وبعده ٥ أرقام، زي A01001.", true);
  $("code").value = code;
  $("code").blur();
  note("بيجيب بيانات الطالب…");
  try {
    const [r, look] = await Promise.all([call("check_page", { p_hash: hash, p_code: code }), page || call("check_app", {})]);
    if (mine !== turn) return;
    if (r.locked) return note(LOCKED, true);
    if (!r.ok) return lock("الرقم السري اتغيّر من برنامج المتابعة. اكتب الرقم الجديد.");
    if (!r.card || !r.rows) return note("مفيش طالب بالكود " + code + ". راجع الكود وجرّب تاني.", true);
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
// العلامة المائية بتترسم من نفس الفيديو اللي فوق
const ink = $("mark").getContext("2d");
let drawn = 0, drawing = false;
function mark(t) {
  if ($("intro").paused) { drawing = false; return; }
  if (t - drawn > 45) { drawn = t; ink.drawImage($("intro"), 0, 0, 640, 360); }
  requestAnimationFrame(mark);
}
const startMark = () => { if (!drawing) { drawing = true; requestAnimationFrame(mark); } };
$("intro").onplaying = startMark;
// الفيديو ممكن يكون اشتغل قبل السطر ده، أو الموبايل يكون مانعه لحد أول لمسة: ساعتها الصورة الثابتة بتبان مكانه
if (!$("intro").paused) startMark();
const still = new Image();
still.onload = () => { if (!drawing || !drawn) ink.drawImage(still, 0, 0, 640, 360); };
still.src = "intro.jpg";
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
