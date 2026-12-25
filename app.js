// يفتح صفحة الطالب: الشكل والكود بييجوا من سيرفر البرنامج، والبيانات بعد الرقم السري بس.
const API = "https://wpssgkdrukctwfxukogv.supabase.co/rest/v1/rpc/guest_app?k=";
const KEY = "sb_publishable_kxfeFBMDO7ite7agT1G9zw_CNQiPJVx";
const say = (text) => { document.getElementById("root").innerHTML = ""; const p = document.createElement("p"); p.className = "wait"; p.textContent = text; document.getElementById("root").append(p); };
const get = async (k) => { const r = await fetch(API + k, { headers: { apikey: KEY } }); if (!r.ok) throw new Error(r.status); return r.json(); };

async function start() {
  const now = await get("look");
  let code = null;
  try { code = JSON.parse(localStorage.getItem("student-page-code")); } catch {}
  if (!code || code.v !== now.v) {
    code = await get("code");
    try { localStorage.setItem("student-page-code", JSON.stringify(code)); } catch {}
  }
  if (!code.js) return say("الصفحة بتتجهز. افتح البرنامج على الكمبيوتر دقيقة وجرّب تاني.");
  window.MUTABAA_LOOK = now.look || "towers";
  const css = document.createElement("style");
  css.textContent = code.css;
  const js = document.createElement("script");
  js.src = URL.createObjectURL(new Blob([code.js], { type: "text/javascript" }));
  document.head.append(css);
  document.body.append(js);
}
start().catch(() => say("تعذر الاتصال. اتأكد من النت وحدّث الصفحة."));
