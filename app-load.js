// يفتح البرنامج كامل على الموبايل. كود البرنامج نفسه محفوظ في سيرفرك وبينزل بعد كود الربط بس.
const CLOUD = { url: "https://wpssgkdrukctwfxukogv.supabase.co", key: "sb_publishable_kxfeFBMDO7ite7agT1G9zw_CNQiPJVx", email: "team@mutabaa.invalid", site: new URL(".", location.href).href };
const SESSION = "mutabaa-sync-v1", STORE = "mutabaa-app", CODE = new URL("app-code", location.href).href;
const root = document.getElementById("root");
const json = async (path, options = {}) => {
  const r = await fetch(CLOUD.url + path, { ...options, headers: { apikey: CLOUD.key, "Content-Type": "application/json", ...options.headers } });
  if (!r.ok) { const e = new Error("server " + r.status); e.status = r.status; throw e; }
  return r.json();
};
const session = () => { try { return JSON.parse(localStorage.getItem(SESSION)) || {}; } catch { return {}; } };
const saved = async () => { try { const r = await (await caches.open(STORE)).match(CODE); return r ? await r.json() : null; } catch { return null; } };
const keep = async (code) => { try { await (await caches.open(STORE)).put(CODE, new Response(JSON.stringify(code), { headers: { "Content-Type": "application/json" } })); } catch {} };

async function signIn(grant, body) {
  const j = await json("/auth/v1/token?grant_type=" + grant, { method: "POST", body: JSON.stringify(body) });
  localStorage.setItem(SESSION, JSON.stringify({ ...session(), url: CLOUD.url, refresh: j.refresh_token }));
  return j.access_token;
}
async function download(token) {
  const rows = await json("/rest/v1/pages?select=body&code=eq.W:app", { headers: { Authorization: "Bearer " + token } });
  if (!rows.length) throw new Error("not ready");
  const code = JSON.parse(rows[0].body);
  await keep(code);
  return code;
}
function run(code) {
  window.MUTABAA_CLOUD = CLOUD;
  document.getElementById("boot-css").remove();
  for (const text of code.css) { const s = document.createElement("style"); s.textContent = text; document.head.append(s); }
  root.replaceChildren();
  const s = document.createElement("script");
  s.src = URL.createObjectURL(new Blob([code.js], { type: "text/javascript" }));
  document.body.append(s);
}
const why = (x) => x.status === 400 ? "كود الربط غير صحيح." : x.status === 429 ? "محاولات كتير. استنى شوية وجرّب تاني." : x.message === "not ready" ? "البرنامج لسه بيترفع. افتح النسخة الجديدة على الكمبيوتر دقيقة وجرّب تاني." : "تعذر الاتصال. اتأكد من النت وجرّب تاني.";
function askCode(message) {
  const box = document.querySelector(".boot"), form = document.createElement("form"), input = document.createElement("input"), button = document.createElement("button"), bad = document.createElement("p");
  document.getElementById("boot-text").textContent = "اكتب كود الربط مرة واحدة على الموبايل ده.";
  input.type = "password"; input.dir = "ltr"; input.autocomplete = "off"; input.autocapitalize = "characters"; input.setAttribute("aria-label", "كود الربط"); input.placeholder = "كود الربط";
  button.textContent = "دخول"; bad.className = "bad"; bad.setAttribute("role", "alert"); bad.textContent = message || "";
  form.append(input, button, bad); box.querySelector("form")?.remove(); box.append(form);
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (!input.value.trim()) return;
    button.disabled = true; button.textContent = "بيحمّل البرنامج…"; bad.textContent = "";
    try { run(await download(await signIn("password", { email: CLOUD.email, password: input.value.trim().toUpperCase() }))); return; }
    catch (x) { bad.textContent = why(x); }
    button.disabled = false; button.textContent = "دخول";
  };
}
async function start() {
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("app-sw.js", { scope: "app" }).catch(() => {});
  let code = await saved();
  const linked = !!session().refresh;
  if (!linked) return askCode();
  const newest = await Promise.race([json("/rest/v1/rpc/guest_app?k=look").then((x) => Number(x.app) || 0).catch(() => 0), new Promise((r) => setTimeout(r, 3500, 0))]);
  if (!code || newest > code.v) {
    try { code = await download(await signIn("refresh_token", { refresh_token: session().refresh })); }
    catch (x) { if (!code) return askCode(x.status === 400 ? "اكتب كود الربط تاني." : why(x)); }
  }
  run(code);
}
start();
