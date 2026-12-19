/* كليك — منطق صفحة المتجر */
(function () {
  var CFG = window.CLICK_CONFIG || {};
  var SEED = window.CLICK_SEED || [];
  var CATS = window.CLICK_CATS || ["الكل"];

  var products = [];
  var cart = {};
  var state = { cat: "الكل", q: "" };
  var db = null, fbOk = false;

  /* ---------- utils ---------- */
  function $(s) { return document.querySelector(s); }
  function el(tag, cls, txt) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt != null) e.textContent = txt;
    return e;
  }
  function money(n) { return Number(n || 0).toLocaleString("en-US") + " ج"; }
  function esc(s) { return String(s == null ? "" : s); }

  /* ---------- firebase ---------- */
  function initFirebase() {
    try {
      var c = CFG.firebase || {};
      if (!c.apiKey || c.apiKey === "FILL_ME" || typeof firebase === "undefined") return;
      firebase.initializeApp(c);
      db = firebase.firestore();
      fbOk = true;
    } catch (e) { fbOk = false; }
  }

  function loadProducts(done) {
    if (!fbOk) return done(SEED.slice());
    db.collection("products").get().then(function (snap) {
      var arr = [];
      snap.forEach(function (d) {
        var v = d.data() || {};
        if (v.active === false) return;
        arr.push({
          id: d.id, name: v.name || "", price: Number(v.price || 0),
          cat: v.cat || "منتجات", img: v.img || "", desc: v.desc || "",
          oldPrice: Number(v.oldPrice || 0),
          order: (v.order == null ? 999 : Number(v.order))
        });
      });
      arr.sort(function (a, b) { return a.order - b.order; });
      done(arr.length ? arr : SEED.slice());
    }).catch(function () { done(SEED.slice()); });
  }

  /* ---------- cart ---------- */
  function loadCart() {
    try { cart = JSON.parse(localStorage.getItem("click_cart") || "{}") || {}; } catch (e) { cart = {}; }
    Object.keys(cart).forEach(function (k) {
      if (!products.some(function (p) { return p.id === k; })) delete cart[k];
    });
  }
  function saveCart() { try { localStorage.setItem("click_cart", JSON.stringify(cart)); } catch (e) {} }
  function cartCount() { return Object.keys(cart).reduce(function (s, k) { return s + cart[k]; }, 0); }
  function cartTotal() {
    return Object.keys(cart).reduce(function (s, k) {
      var p = products.find(function (x) { return x.id === k; });
      return s + (p ? p.price * cart[k] : 0);
    }, 0);
  }
  function cartLines() {
    return Object.keys(cart).map(function (k) {
      var p = products.find(function (x) { return x.id === k; });
      if (!p) return null;
      return { name: p.name, qty: cart[k], price: p.price, sum: p.price * cart[k] };
    }).filter(Boolean);
  }
  function addToCart(id) {
    cart[id] = (cart[id] || 0) + 1;
    saveCart(); renderCart(); toast("اتضاف للسلة");
  }
  function setQty(id, q) {
    if (q <= 0) delete cart[id]; else cart[id] = q;
    saveCart(); renderCart();
  }

  /* ---------- render ---------- */
  function renderCats() {
    var box = $("#cats"); box.innerHTML = "";
    var list = CATS.slice();
    if (list.indexOf("عروض") < 0) list.splice(1, 0, "عروض");
    list.forEach(function (c) {
      var b = el("button", "chip" + (state.cat === c ? " on" : ""), c);
      b.onclick = function () { state.cat = c; renderCats(); renderGrid(); };
      box.appendChild(b);
    });
  }

  function filtered() {
    var q = state.q.trim().toLowerCase();
    return products.filter(function (p) {
      var okCat = state.cat === "الكل"
        || (state.cat === "عروض" ? hasDiscount(p) : p.cat === state.cat);
      var okQ = !q || (p.name + " " + (p.desc || "") + " " + p.cat).toLowerCase().indexOf(q) >= 0;
      return okCat && okQ;
    });
  }

  function payLine() {
    var dep = Number(CFG.deposit || 0);
    if (dep > 0) {
      return "<b>الدفع:</b> كاش عند الاستلام. عربون <b>" + dep + " ج</b> على فودافون كاش <b>" +
        CFG.vodafoneCash + "</b> قبل ما نجهّز الطلب، والباقي كاش لما توصلك.";
    }
    return "<b>الدفع:</b> كاش عند الاستلام لما الطلب يوصلك.";
  }

  function hasDiscount(p) { return p.oldPrice && Number(p.oldPrice) > Number(p.price); }
  function discPct(p) { return hasDiscount(p) ? Math.round((1 - p.price / p.oldPrice) * 100) : 0; }

  function renderGrid() {
    var grid = $("#grid"); grid.innerHTML = "";
    var list = filtered();
    $("#empty").hidden = list.length > 0;
    list.forEach(function (p) {
      var card = el("article", "card");
      var pic = el("div", "pic");
      var img = el("img"); img.loading = "lazy"; img.alt = p.name;
      img.src = p.img || "placeholder.svg";
      pic.appendChild(img);
      if (hasDiscount(p)) pic.appendChild(el("span", "badge", "خصم " + discPct(p) + "٪"));
      pic.onclick = function () { openProduct(p); };
      var body = el("div", "body");
      var h = el("h3", null, p.name); h.onclick = function () { openProduct(p); };
      body.appendChild(h);
      var pb = el("div", "price");
      if (hasDiscount(p)) pb.innerHTML = money(p.price) + " <s>" + money(p.oldPrice) + "</s>";
      else pb.textContent = money(p.price);
      body.appendChild(pb);
      var add = el("button", "add", "أضف للسلة");
      add.onclick = function () { addToCart(p.id); };
      body.appendChild(add);
      card.appendChild(pic); card.appendChild(body);
      grid.appendChild(card);
    });
  }

  function openProduct(p) {
    var v = $("#productView"); v.innerHTML = "";
    var img = el("img"); img.src = p.img || "placeholder.svg"; img.alt = p.name;
    v.appendChild(img);
    var pv = el("div", "p");
    if (hasDiscount(p)) pv.innerHTML = money(p.price) + '<span class="pv-old">' + money(p.oldPrice) + '</span><span class="pv-badge">وفّر ' + money(p.oldPrice - p.price) + '</span>';
    else pv.textContent = money(p.price);
    v.appendChild(pv);
    v.appendChild(el("div", "d", p.desc || ""));
    var note = el("div", "note");
    note.innerHTML = "<b>الطلب بيوصلك في ٢-٣ أيام.</b><br>" + payLine();
    v.appendChild(note);
    var b = el("button", "btn btn-primary", "أضف للسلة");
    b.onclick = function () { addToCart(p.id); closeModal("productModal"); };
    v.appendChild(b);
    openModal("productModal");
  }

  function renderCart() {
    $("#cartCount").textContent = cartCount();
    var box = $("#cartItems"); box.innerHTML = "";
    var lines = cartLines();
    if (!lines.length) {
      box.appendChild(el("p", "empty", "السلة فاضية. اختار حاجة من المنتجات."));
    }
    lines.forEach(function (l) {
      var id = Object.keys(cart).find(function (k) {
        var p = products.find(function (x) { return x.id === k; });
        return p && p.name === l.name;
      });
      var p = products.find(function (x) { return x.id === id; });
      var row = el("div", "ci");
      var im = el("img"); im.src = (p && p.img) || "placeholder.svg"; im.alt = l.name;
      row.appendChild(im);
      var info = el("div", "info");
      info.appendChild(el("div", "nm", l.name));
      info.appendChild(el("div", "pr", money(l.price) + " × " + l.qty + " = " + money(l.sum)));
      var q = el("div", "qty");
      var minus = el("button", null, "−"); minus.onclick = function () { setQty(id, cart[id] - 1); };
      var num = el("span", null, String(l.qty));
      var plus = el("button", null, "+"); plus.onclick = function () { setQty(id, cart[id] + 1); };
      q.appendChild(minus); q.appendChild(num); q.appendChild(plus);
      info.appendChild(q);
      row.appendChild(info);
      var del = el("button", "del", "حذف"); del.onclick = function () { setQty(id, 0); };
      row.appendChild(del);
      box.appendChild(row);
    });
    $("#cartTotal").textContent = money(cartTotal());
  }

  /* ---------- modals ---------- */
  function openModal(id) { $("#" + id).hidden = false; document.body.style.overflow = "hidden"; }
  function closeModal(id) { $("#" + id).hidden = true; document.body.style.overflow = ""; }
  function toast(msg) {
    var t = el("div", "toast", msg); document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, 1600);
  }

  /* ---------- order ---------- */
  function orderText(o) {
    var lines = ["طلب جديد من كليك", ""];
    lines.push("الاسم: " + o.name);
    lines.push("الموبايل: " + o.phone);
    lines.push("العنوان: " + o.addr);
    if (o.note) lines.push("ملاحظات: " + o.note);
    lines.push("");
    lines.push("المنتجات:");
    o.items.forEach(function (i) { lines.push("- " + i.name + " × " + i.qty + " = " + money(i.sum)); });
    lines.push("");
    lines.push("الإجمالي: " + money(o.total));
    lines.push("وقت الطلب: " + o.time);
    lines.push("رقم الطلب: " + o.code);
    return lines.join("\n");
  }

  function buildOrder() {
    var lines = cartLines();
    if (!lines.length) return null;
    var code = "CLK-" + Date.now().toString().slice(-6);
    var now = new Date();
    return {
      code: code,
      name: $("#cName").value.trim(),
      phone: $("#cPhone").value.trim(),
      addr: $("#cAddr").value.trim(),
      note: $("#cNote").value.trim(),
      items: lines,
      total: cartTotal(),
      time: now.toLocaleString("ar-EG", { dateStyle: "short", timeStyle: "short" })
    };
  }

  function validate(o) {
    if (!o.name || o.name.length < 2) return "اكتب اسمك.";
    if (!/^01[0-9]{9}$/.test(o.phone.replace(/\s|-/g, ""))) return "رقم الموبايل لازم يكون ١١ رقم ويبدأ بـ 01.";
    if (!o.addr || o.addr.length < 5) return "اكتب العنوان بالتفصيل عشان نوصّلك.";
    return "";
  }

  function postForm(url, data) {
    var ctl = null, timer = null;
    try { ctl = new AbortController(); } catch (e) {}
    var opts = {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify(data)
    };
    if (ctl) {
      opts.signal = ctl.signal;
      timer = setTimeout(function () { ctl.abort(); }, 7000);
    }
    return fetch(url, opts).then(function (r) {
      if (timer) clearTimeout(timer);
      return r.ok ? r.json().catch(function () { return {}; }) : Promise.reject(new Error("HTTP " + r.status));
    }, function (e) { if (timer) clearTimeout(timer); return Promise.reject(e); });
  }

  function sendEmail(o) {
    var txt = orderText(o);
    var common = {
      subject: "طلب جديد من كليك — " + o.code,
      "رقم الطلب": o.code,
      "الاسم": o.name,
      "الموبايل": o.phone,
      "العنوان": o.addr,
      "ملاحظات": o.note || "-",
      "المنتجات": o.items.map(function (i) { return i.name + " × " + i.qty + " = " + money(i.sum); }).join(" | "),
      "الإجمالي": money(o.total),
      "وقت الطلب": o.time,
      "التفاصيل": txt
    };
    var tries = [];
    if (CFG.web3formsKey) {
      var w = Object.assign({ access_key: CFG.web3formsKey, from_name: "متجر كليك", subject: common.subject }, common);
      tries.push(postForm("https://api.web3forms.com/submit", w));
    }
    var f = Object.assign({
      _subject: common.subject, _template: "table", _captcha: "false",
      name: o.name, phone: o.phone, address: o.addr, note: o.note || "-",
      items: common["المنتجات"], total: money(o.total), order: o.code, details: txt
    }, {});
    tries.push(postForm("https://formsubmit.co/ajax/" + CFG.email, f));

    var chain = Promise.reject(new Error("none"));
    tries.forEach(function (p) { chain = chain.catch(function () { return p; }); });
    return chain;
  }

  function saveOrder(o) {
    if (!fbOk) return Promise.resolve();
    return db.collection("orders").add({
      code: o.code, name: o.name, phone: o.phone, addr: o.addr, note: o.note || "",
      items: o.items, total: o.total, createdAt: firebase.firestore.FieldValue.serverTimestamp()
    }).catch(function () {});
  }

  function waLink(o) {
    var txt = orderText(o);
    return "https://wa.me/" + CFG.whatsapp + "?text=" + encodeURIComponent(txt);
  }

  function doSend() {
    var msg = $("#orderMsg"); msg.innerHTML = "";
    var o = buildOrder();
    if (!o) { msg.innerHTML = '<div class="err">السلة فاضية.</div>'; return; }
    var bad = validate(o);
    if (bad) { msg.innerHTML = '<div class="err">' + bad + "</div>"; return; }

    var btn = $("#sendOrder"); btn.disabled = true; btn.textContent = "بينبع...";
    $("#orderSummary").textContent = orderText(o);
    $("#sendWa").onclick = function () { window.open(waLink(o), "_blank"); };

    saveOrder(o);
    sendEmail(o).then(function () {
      msg.innerHTML = '<div class="ok">تم إرسال الطلب ✓ — رقم طلبك ' + o.code + '. هنكلمك على ' + o.phone + ' للتأكيد. لو عايز تسرّع، ابعته على واتساب كمان.</div>';
      cart = {}; saveCart(); renderCart();
      btn.disabled = false; btn.textContent = "إرسال الطلب";
    }).catch(function () {
      msg.innerHTML = '<div class="err">الإرسال من الموقع مظبطش دلوقتي. اضغط «إرسال على واتساب» وهنستلم طلبك على طول.</div>';
      btn.disabled = false; btn.textContent = "إرسال الطلب";
    });
  }

  /* ---------- عروض رأس السنة ---------- */
  function renderOffers() {
    var banner = $("#nyBanner"), sec = $("#offers"), row = $("#offersRow");
    if (!banner || !sec || !row) return;
    var end = new Date("2027-01-01T00:00:00");
    if (new Date() >= end) { banner.hidden = true; sec.hidden = true; return; }
    banner.hidden = false;
    var deals = products.filter(hasDiscount).slice().sort(function (a, b) { return discPct(b) - discPct(a); }).slice(0, 8);
    if (!deals.length) { sec.hidden = true; return; }
    sec.hidden = false; row.innerHTML = "";
    deals.forEach(function (p) {
      var card = el("article", "card");
      var pic = el("div", "pic");
      var img = el("img"); img.loading = "lazy"; img.alt = p.name; img.src = p.img || "placeholder.svg";
      pic.appendChild(img);
      pic.appendChild(el("span", "badge", "خصم " + discPct(p) + "٪"));
      pic.onclick = function () { openProduct(p); };
      card.appendChild(pic);
      var body = el("div", "body");
      var h = el("h3", null, p.name); h.onclick = function () { openProduct(p); };
      body.appendChild(h);
      var pb = el("div", "price");
      pb.innerHTML = money(p.price) + " <s>" + money(p.oldPrice) + "</s>";
      body.appendChild(pb);
      var add = el("button", "add", "أضف للسلة");
      add.onclick = function () { addToCart(p.id); };
      body.appendChild(add);
      card.appendChild(body);
      row.appendChild(card);
    });
  }

  /* ---------- settings from firestore ---------- */
  function loadSettings(done) {
    if (!fbOk) return done();
    db.collection("settings").doc("store").get().then(function (d) {
      var v = d.data() || {};
      if (v.whatsapp) CFG.whatsapp = String(v.whatsapp).replace(/[^0-9]/g, "");
      if (v.email) CFG.email = v.email;
      if (v.vodafoneCash) CFG.vodafoneCash = v.vodafoneCash;
      if (v.deposit != null) CFG.deposit = Number(v.deposit);
      if (v.shipNote) CFG.shipNote = v.shipNote;
      done();
    }).catch(function () { done(); });
  }

  function applySettings() {
    var wa = "https://wa.me/" + CFG.whatsapp;
    $("#waFoot").href = wa; $("#waFoot").textContent = "+" + CFG.whatsapp;
    $("#mailFoot").href = "mailto:" + CFG.email; $("#mailFoot").textContent = CFG.email;
    $("#payNote").innerHTML = "<b>الطلب بيوصلك في ٢-٣ أيام.</b><br>" + payLine();
    var badges = document.querySelector(".hero .badges");
    if (badges && !document.getElementById("deliveryBadge")) {
      var db = document.createElement("span");
      db.id = "deliveryBadge";
      db.textContent = "الطلب بيوصلك في ٢-٣ أيام";
      badges.insertBefore(db, badges.firstChild);
    }
  }

  /* ---------- boot ---------- */
  function boot() {
    $("#tagline").textContent = CFG.tagline || "";

    initFirebase();
    loadSettings(function () {
      applySettings();
      loadProducts(function (arr) {
        products = arr;
        loadCart();
        renderCats(); renderGrid(); renderCart(); renderOffers();
      });
    });

    $("#search").addEventListener("input", function (e) { state.q = e.target.value; renderGrid(); });
    $("#cartBtn").onclick = function () { openModal("drawer"); };
    $("#goOrder").onclick = function () {
      if (!cartCount()) { toast("السلة فاضية"); return; }
      var o = buildOrder();
      $("#orderSummary").textContent = o ? orderText(o) : "";
      $("#orderMsg").innerHTML = "";
      closeModal("drawer"); openModal("orderModal");
    };
    $("#sendOrder").onclick = doSend;
    document.querySelectorAll("[data-close]").forEach(function (b) {
      b.onclick = function () { closeModal(b.getAttribute("data-close")); };
    });
    $("#cName").addEventListener("input", function () {
      var o = buildOrder(); if (o) $("#orderSummary").textContent = orderText(o);
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
