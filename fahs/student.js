// بيعرض صفحة الطالب زي ما هي في المتابعة، جوه برنامج الفحص بس.
(() => {
  const box = window.parent !== window && window.parent.CHECK;
  if (!box) { document.querySelector(".wait").textContent = "صفحة الطالب بتفتح من برنامج الفحص بس."; return; }
  window.parent.CHECK = null;

  // البيانات وصلت خلاص للبرنامج، فالصفحة بتاخدها منه بدل ما تطلبها من السيرفر تاني.
  window.fetch = async (url) => {
    const name = String(url).split("/").pop();
    const body = name === "guest_salt" ? { salt: "AAAA", rounds: 1 } : name === "guest_page" ? box.result : null;
    if (!body) throw new Error("blocked");
    return new Response(JSON.stringify(body), { headers: { "Content-Type": "application/json" } });
  };
  window.MUTABAA_LOOK = box.page.look || "ops";
  const css = document.createElement("style");
  css.textContent = box.page.css;
  document.head.append(css);
  const js = document.createElement("script");
  js.src = URL.createObjectURL(new Blob([box.page.js], { type: "text/javascript" }));
  document.body.append(js);

  const started = Date.now();
  let sent = false;
  const wait = setInterval(() => {
    const form = document.querySelector("form.srt-gate-card"), input = form?.querySelector("input");
    if (!sent && input) {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, "check");
      input.dispatchEvent(new Event("input", { bubbles: true }));
      sent = true;
      setTimeout(() => form.requestSubmit(), 0);
    } else if (sent && !document.querySelector(".srt-gate")) clearInterval(wait);
    else if (Date.now() - started > 12000) { clearInterval(wait); window.parent.checkFailed(); }
  }, 40);
  for (const t of ["pointerdown", "keydown"]) addEventListener(t, () => window.parent.checkAwake());
})();
