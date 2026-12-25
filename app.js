const API = "https://wpssgkdrukctwfxukogv.supabase.co/rest/v1/rpc/";
const KEY = "sb_publishable_kxfeFBMDO7ite7agT1G9zw_CNQiPJVx";
const page = document.getElementById("page");

function el(tag, props, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter((x) => x != null));
  return node;
}

async function call(name, args) {
  const answer = await fetch(API + name, {
    method: "POST",
    headers: { apikey: KEY, "Content-Type": "application/json" },
    body: JSON.stringify(args),
  });
  if (!answer.ok) throw new Error("server " + answer.status);
  return answer.json();
}

async function hashPin(pin, salt, rounds) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(pin), "PBKDF2", false, ["deriveBits"]);
  const saltBytes = Uint8Array.from(atob(salt), (c) => c.charCodeAt(0));
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: saltBytes, iterations: rounds }, key, 256);
  return Array.from(new Uint8Array(bits), (b) => b.toString(16).padStart(2, "0")).join("");
}

function row(label, detail, value) {
  const name = el("dt", {}, String(label));
  if (detail) name.append(el("small", {}, String(detail)));
  return el("div", { className: "row" }, name, el("dd", {}, value == null ? "—" : String(value)));
}

function section(title, rows, empty) {
  return [el("h2", {}, title), rows.length ? el("dl", {}, ...rows) : el("p", {}, empty || "لا يوجد.")];
}

const score = (n) => (n == null ? "—" : n + "٪");

function showCard(c, violations) {
  const h = c.health || {};
  document.title = c.name;
  page.replaceChildren(
    el("h1", {}, c.name),
    el("p", {}, [c.bat, c.unit, c.fasl].filter(Boolean).join(" · ")),
    el("dl", {},
      row("الكود", "", c.code),
      row("الرقم في السرية", "", c.s),
      c.secs ? row("القطاعات", "", c.secs) : null,
      c.sport ? row("الفريق الرياضي", "", c.sport) : null,
      c.law ? row("ترتيب القانون", c.law.rating, c.law.rank) : null),
    ...section("الحضور", [row("طوابير السرية", "", c.rows), row("غياب", "", c.missed.length), ...c.missed.map((m) => row(m[0], m[1], m[2]))]),
    ...section("المخالفات", violations.map((v) => row(v.kind, v.note, v.day)), "لا توجد مخالفات."),
    ...section("اللياقة", c.fit.map((f) => row(f[0], f[1], (f[2] ? f[2] + " · " : "") + score(f[3])))),
    ...section("تحديد المستوى", c.level.map((l) => row(l[0], l[1], score(l[2])))),
    ...section("المحاضرات", c.lec.map((l) => row(l[0], l[1], score(l[2])))),
    ...section("الامتحانات", c.exm.map((x) => row(x[0], x[1], score(x[2])))),
    ...section("الصحة", healthRows(h)),
  );
  scrollTo(0, 0);
}

function healthRows(h) {
  return [
    row("اللياقة الطبية", h.note, h.fit ? "لائق" : "متابعة طبية"),
    row("فصيلة الدم", "", h.blood),
    ...(h.visits || []).map((v) => row("زيارة مستشفى", v.reason, v.date)),
    h.restDays ? row("راحة طبية", h.restDate, h.restDays + " يوم") : null,
    h.surgery ? row("عملية", h.surgeryKind, h.surgeryDate) : null,
  ].filter(Boolean);
}

function showPin(code) {
  const input = el("input", { type: "password", inputMode: "text", autocomplete: "off", dir: "ltr" });
  input.setAttribute("aria-label", "الرقم السري");
  const button = el("button", { type: "submit" }, "فتح");
  const error = el("p", { className: "error" });
  error.setAttribute("role", "alert");
  const form = el("form", { className: "box" }, el("h1", {}, "صفحة الطالب"), el("p", {}, "اكتب الرقم السري علشان الصفحة تفتح."), input, button, error);
  form.onsubmit = async (event) => {
    event.preventDefault();
    const pin = input.value.trim();
    if (!pin) return;
    button.disabled = true;
    error.textContent = "";
    try {
      const salt = await call("guest_salt", {});
      if (!salt) { error.textContent = "الرقم السري لسه متضبطش من الأبلكيشن."; return; }
      const result = await call("guest_card", { p_hash: await hashPin(pin, salt.salt, salt.rounds || 150000), p_code: code });
      if (result.locked) error.textContent = "محاولات كتير غلط. جرّب بعد ساعة.";
      else if (!result.ok) error.textContent = "الرقم السري غير صحيح.";
      else if (!result.card) error.textContent = "الطالب ده مش موجود.";
      else showCard(result.card, result.violations || []);
    } catch {
      error.textContent = "تعذر الاتصال. اتأكد من النت وجرّب تاني.";
    } finally {
      button.disabled = false;
    }
  };
  page.replaceChildren(form);
  input.focus();
}

function start() {
  const match = /^#c--([A-Za-z0-9]{3,12})$/.exec(location.hash);
  if (match) showPin(match[1].toUpperCase());
  else page.replaceChildren(el("div", { className: "box" }, el("h1", {}, "امسح كود الطالب"), el("p", {}, "الصفحة دي بتفتح من كود الكيو آر الموجود على كارت الطالب.")));
}

addEventListener("hashchange", start);
start();
