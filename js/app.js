/*
 * KiranaVoice UI: rendering, command panels, store overlay, scroll effects, navigation.
 * Depends on KV.parser, KV.store and KV.voice (loaded before this file).
 */
(function () {
  "use strict";
  const { parser, store, voice } = window.KV;
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) =>
    String(s).replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );

  const ERRORS = {
    "no-amount": "No amount found. Include a number, like “Meena paid 100”.",
    "no-name": "Whose account is this? Add a customer name.",
    "no-item": "Which item? Try “Sold 3 sugar”.",
    unknown:
      "Not sure what to do with that. Try an udhaar, a payment, or a stock change.",
  };

  let state = store.load();
  let flash = null; // key of the row to highlight after an update

  /* ---------- rendering ---------- */
  function render() {
    const customers = Object.entries(state.cust).sort((a, b) => b[1] - a[1]);
    const stock = Object.entries(state.stock);
    const t = store.totals(state);
    $("#tot").textContent = store.inr(t.udhaar);
    $("#tx").textContent = state.tx;
    $("#lowc").textContent = t.low;

    $("#ledger").innerHTML = customers.length
      ? customers
          .map(([name, bal]) => {
            const cls = flash === "c:" + name ? " new" : "";
            return (
              '<div class="li' +
              cls +
              '"><span>' +
              esc(name) +
              "</span>" +
              '<span class="amt' +
              (bal ? "" : " z") +
              '">' +
              (bal ? store.inr(bal) : "Settled") +
              "</span></div>"
            );
          })
          .join("")
      : '<div class="empty">No customers yet. Say “Meena udhaar 50”.</div>';

    $("#stock").innerHTML = stock
      .map(([name, s]) => {
        const low = s.q <= s.min;
        const cls = flash === "s:" + name ? " new" : "";
        const n = esc(name);
        return (
          '<div class="li' +
          cls +
          '"><span>' +
          n +
          ' <span class="tag' +
          (low ? " low" : "") +
          '">' +
          (low ? "Low" : "OK") +
          "</span></span>" +
          '<span class="q"><button data-i="' +
          n +
          '" data-d="-1" aria-label="Remove one ' +
          n +
          '">−</button>' +
          "<b>" +
          s.q +
          "</b>" +
          '<button data-i="' +
          n +
          '" data-d="1" aria-label="Add one ' +
          n +
          '">+</button></span></div>'
        );
      })
      .join("");

    flash = null;
    store.save(state);
  }

  $("#stock").addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    store.nudge(state, b.dataset.i, Number(b.dataset.d));
    flash = "s:" + b.dataset.i;
    render();
  });

  /* ---------- command panels (landing demo + dashboard) ---------- */
  function wire(root) {
    const input = $("input", root);
    const out = $(".out", root);
    const status = $(".status", root);
    const card = root.classList.contains("vpanel")
      ? root
      : $(".mic-card", root);

    function show(html, isError) {
      out.innerHTML = html;
      out.className = "out show" + (isError ? " err" : "");
    }

    function submit(text) {
      text = (text || input.value).trim();
      if (!text) return;
      const intent = parser.parseCommand(text);
      if (!intent.ok) {
        show(esc(ERRORS[intent.error]), true);
      } else {
        const res = store.apply(state, intent);
        flash = res.key;
        render();
        show(
          "<b>" +
            esc(res.title) +
            "</b>" +
            res.lines.map((l) => "<br>" + esc(l)).join(""),
          false,
        );
      }
      input.value = "";
    }

    $(".go", root).onclick = () => submit();
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") submit();
    });
    root.querySelectorAll(".chips button").forEach((b) => {
      b.onclick = () => submit(b.textContent);
    });

    voice.attach({
      mic: $(".mic", root),
      card,
      status,
      bars: [...root.querySelectorAll(".wave i")],
      getLang: () => ($("#lang") || {}).value || "en-IN",
      onResult: (text) => {
        input.value = text;
        submit(text);
      },
    });
  }

  wire($("#demo"));
  wire($("#dash"));
  render();

  /* enter / leave store */
  const overlay = $("#store");
  function open(e) {
    const b = e && e.currentTarget.getBoundingClientRect();
    overlay.style.setProperty("--x", b ? b.left + b.width / 2 + "px" : "50%");
    overlay.style.setProperty("--y", b ? b.top + b.height / 2 + "px" : "50%");
    overlay.classList.add("open");
    overlay.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    overlay.scrollTop = 0;
    setTimeout(() => $("#dash input").focus({ preventScroll: true }), 950);
  }
  function shut() {
    overlay.classList.remove("open");
    overlay.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
  }
  document
    .querySelectorAll("[data-enter]")
    .forEach((b) => b.addEventListener("click", open));
  $("#close").onclick = shut;
  addEventListener("keydown", (e) => {
    if (e.key === "Escape") shut();
  });
  $("#reset").onclick = () => {
    state = store.seed();
    render();
  };

  /* scroll story: words fill as you scroll */
  const f = $("#fill"),
    txt = f.dataset.text;
  f.innerHTML = txt
    .split(" ")
    .map((w) =>
      w.startsWith("*")
        ? '<b class="v">' + w.slice(1) + "</b>"
        : "<b>" + w + "</b>",
    )
    .join(" ");
  const ws = [...f.children],
    sec = $("#story"),
    ht = $("#ht");
  function onScroll() {
    const r = sec.getBoundingClientRect(),
      p = Math.min(1, Math.max(0, -r.top / (r.height - innerHeight)));
    const k = Math.ceil(p * 1.15 * ws.length);
    ws.forEach((w, i) => w.classList.toggle("on", i < k));
    ht.style.transform =
      "translateY(" + Math.min(scrollY, innerHeight) * -0.12 + "px)";
  }
  const nav = $("#nav"),
    bg = $("#burger"),
    secs = ["story", "voice", "features", "start"].map((id) => $("#" + id));
  bg.onclick = () => {
    const o = nav.classList.toggle("menu");
    bg.setAttribute("aria-expanded", o);
  };
  nav.querySelectorAll(".links a").forEach((a) =>
    a.addEventListener("click", () => {
      nav.classList.remove("menu");
      bg.setAttribute("aria-expanded", "false");
    }),
  );
  function mark() {
    let cur = "";
    secs.forEach((s) => {
      if (s.getBoundingClientRect().top < innerHeight * 0.4) cur = s.id;
    });
    nav
      .querySelectorAll(".links a")
      .forEach((a) =>
        a.classList.toggle("act", a.getAttribute("href") === "#" + cur),
      );
  }
  addEventListener(
    "scroll",
    () => {
      onScroll();
      mark();
    },
    { passive: true },
  );
  onScroll();
  mark();
})();
