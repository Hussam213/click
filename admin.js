/* كليك — لوحة التحكم */
(function () {
  var CFG = window.CLICK_CONFIG || {};
  var SEED = window.CLICK_SEED || [];
  var auth = null, db = null, user = null;
  var products = [];
  var currentImg = "";

  function $(s) { return document.querySelector(s); }
  function msg(box, txt, ok) {
    box.innerHTML = '<div class="' + (ok ? "ok" : "err") + '">' + txt + "</div>";
    setTimeout(function () { if (box.innerHTML.indexOf(txt) >= 0) box.innerHTML = ""; }, 6000);
  }
  function money(n) { return Number(n || 0).toLocaleString("en-US") + " ج"; }

  function init() {
    try {
      firebase.initializeApp(CFG.firebase);
      db = firebase.firestore();
      auth = firebase.auth();
    } catch (e) {
      msg($("#loginMsg"), "إعدادات Firebase مش متظبطة.", false);
      return;
    }
    auth.onAuthStateChanged(function (u) {
      user = u;
      if (u) {
        $("#loginBox").classList.add("hidden");
        $("#app").classList.remove("hidden");
        $("#logoutBtn").classList.remove("hidden");
        loadAll();
      } else {
        $("#loginBox").classList.remove("hidden");
        $("#app").classList.add("hidden");
        $("#logoutBtn").classList.add("hidden");
      }
    });
  }

  function loginErr(e) {
    var c = (e && e.code) || "";
    if (c.indexOf("wrong-password") >= 0 || c.indexOf("invalid-credential") >= 0) return "كلمة السر غلط.";
    if (c.indexOf("user-not-found") >= 0) return "مفيش حساب بالإيميل ده.";
    if (c.indexOf("invalid-email") >= 0) return "الإيميل مش صحيح.";
    if (c.indexOf("too-many") >= 0) return "محاولات كتير. استنى شوية.";
    if (c.indexOf("operation-not-allowed") >= 0) return "الدخول بالإيميل مش مفعّل.";
    if (c.indexOf("email-already-in-use") >= 0) return "الإيميل ده عليه حساب بالفعل. استخدم زرار الدخول.";
    if (c.indexOf("weak-password") >= 0) return "كلمة السر قصيرة، ٦ حروف على الأقل.";
    return "مش عارف أدخّلك: " + (e && e.message ? e.message : c);
  }

  /* ---------- products ---------- */
  function loadAll() { loadProducts(); loadSettings(); loadOrders(); }

  function loadProducts() {
    db.collection("products").get().then(function (snap) {
      products = [];
      snap.forEach(function (d) {
        var v = d.data() || {};
        products.push({
          id: d.id, name: v.name || "", price: Number(v.price || 0), cat: v.cat || "منتجات",
          desc: v.desc || "", img: v.img || "", active: v.active !== false,
          oldPrice: Number(v.oldPrice || 0),
          order: v.order == null ? 999 : Number(v.order)
        });
      });
      products.sort(function (a, b) { return a.order - b.order; });
      renderList();
    }).catch(function (e) {
      $("#plistHint").textContent = "مش قادر أقرا المنتجات: " + (e.message || e);
    });
  }

  function renderList() {
    var box = $("#plist"); box.innerHTML = "";
    $("#plistHint").textContent = products.length ? "" : "مفيش منتجات في قاعدة البيانات. اضغط الزرار اللي تحت لتحميل الـ١٠ منتجات.";
    products.forEach(function (p) {
      var row = document.createElement("div"); row.className = "prow";
      var img = document.createElement("img"); img.src = p.img || "placeholder.svg"; img.alt = p.name;
      row.appendChild(img);
      var meta = document.createElement("div"); meta.className = "meta";
      var b = document.createElement("b"); b.textContent = p.name; meta.appendChild(b);
      var s = document.createElement("small");
      var disc = (p.oldPrice && p.oldPrice > p.price) ? (" • قبل الخصم " + money(p.oldPrice)) : "";
      s.textContent = money(p.price) + disc + " • " + p.cat + (p.active ? "" : " • مخفي");
      meta.appendChild(s);
      row.appendChild(meta);
      var acts = document.createElement("div"); acts.className = "acts";
      var ed = document.createElement("button"); ed.className = "ed"; ed.textContent = "تعديل";
      ed.onclick = function () { fillForm(p); };
      var dl = document.createElement("button"); dl.className = "dl"; dl.textContent = "حذف";
      dl.onclick = function () { delProduct(p); };
      acts.appendChild(ed); acts.appendChild(dl);
      row.appendChild(acts);
      box.appendChild(row);
    });
  }

  function fillForm(p) {
    $("#formTitle").textContent = "تعديل: " + p.name;
    $("#fId").value = p.id; $("#fName").value = p.name; $("#fPrice").value = p.price;
    $("#fCat").value = p.cat; $("#fDesc").value = p.desc; $("#fOrder").value = p.order;
    $("#fOld").value = p.oldPrice || ""; updateDiscHint();
    $("#fActive").value = p.active ? "1" : "0";
    currentImg = p.img || "";
    var prev = $("#imgPrev");
    if (currentImg) { prev.src = currentImg; prev.classList.remove("hidden"); } else prev.classList.add("hidden");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function resetForm() {
    $("#formTitle").textContent = "إضافة منتج";
    $("#fId").value = ""; $("#fName").value = ""; $("#fPrice").value = ""; $("#fDesc").value = "";
    $("#fOrder").value = products.length + 1; $("#fActive").value = "1";
    $("#fImg").value = ""; $("#fImgUrl").value = ""; $("#fOld").value = ""; currentImg = "";
    updateDiscHint();
    $("#imgPrev").classList.add("hidden");
  }

  function updateDiscHint() {
    var pr = Number($("#fPrice").value) || 0, ol = Number($("#fOld").value) || 0, h = $("#discHint");
    if (!h) return;
    if (ol > pr && pr > 0) h.textContent = "الخصم: " + Math.round((1 - pr / ol) * 100) + "٪ (وفّر " + (ol - pr) + " ج)";
    else if (ol && ol <= pr) h.textContent = "السعر قبل الخصم لازم يكون أكبر من السعر الحالي.";
    else h.textContent = "مفيش خصم على المنتج ده.";
  }

  function compress(file, cb) {
    var img = new Image(), url = URL.createObjectURL(file);
    img.onload = function () {
      var max = 900, w = img.width, h = img.height;
      if (w > max || h > max) { var r = Math.min(max / w, max / h); w = Math.round(w * r); h = Math.round(h * r); }
      var c = document.createElement("canvas"); c.width = w; c.height = h;
      c.getContext("2d").drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);
      cb(c.toDataURL("image/jpeg", 0.72));
    };
    img.onerror = function () { cb(""); };
    img.src = url;
  }

  function saveProduct() {
    var name = $("#fName").value.trim();
    var price = Number($("#fPrice").value);
    if (!name) return msg($("#formMsg"), "اكتب اسم المنتج.", false);
    if (!price || price <= 0) return msg($("#formMsg"), "اكتب سعر صحيح.", false);
    var data = {
      name: name, price: price, cat: $("#fCat").value, desc: $("#fDesc").value.trim(),
      img: currentImg || "", order: Number($("#fOrder").value) || 999,
      oldPrice: Number($("#fOld").value) || 0,
      active: $("#fActive").value === "1", updatedAt: firebase.firestore.FieldValue.serverTimestamp()
    };
    var id = $("#fId").value;
    var btn = $("#saveBtn"); btn.disabled = true; btn.textContent = "بيحفظ...";
    var op = id ? db.collection("products").doc(id).set(data, { merge: true })
                : db.collection("products").add(data);
    op.then(function () {
      msg($("#formMsg"), "تم الحفظ ✓", true);
      resetForm(); loadProducts();
      btn.disabled = false; btn.textContent = "حفظ المنتج";
    }).catch(function (e) {
      msg($("#formMsg"), "مش قادر أحفظ: " + (e.message || e), false);
      btn.disabled = false; btn.textContent = "حفظ المنتج";
    });
  }

  function delProduct(p) {
    if (!confirm("تحذف «" + p.name + "»؟")) return;
    db.collection("products").doc(p.id).delete().then(loadProducts).catch(function (e) {
      alert("مش قادر أحذف: " + (e.message || e));
    });
  }

  function seed() {
    if (!confirm("هيضيف الـ١٠ منتجات الأساسية. تكمل؟")) return;
    var batch = db.batch();
    SEED.forEach(function (p) {
      batch.set(db.collection("products").doc(p.id), {
        name: p.name, price: p.price, cat: p.cat, desc: p.desc, img: p.img,
        order: Number(p.id.replace("p", "")) || 999, active: true,
        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
      }, { merge: true });
    });
    batch.commit().then(function () { msg($("#formMsg"), "تم تحميل المنتجات ✓", true); loadProducts(); })
      .catch(function (e) { msg($("#formMsg"), "مش قادر: " + (e.message || e), false); });
  }

  /* ---------- orders ---------- */
  function loadOrders() {
    var box = $("#orders"); box.innerHTML = '<p class="hint">بينزل الطلبات...</p>';
    db.collection("orders").orderBy("createdAt", "desc").limit(30).get().then(function (snap) {
      box.innerHTML = "";
      if (snap.empty) { box.innerHTML = '<p class="hint">مفيش طلبات لسه.</p>'; return; }
      snap.forEach(function (d) {
        var o = d.data() || {};
        var row = document.createElement("div"); row.className = "prow";
        var meta = document.createElement("div"); meta.className = "meta";
        var b = document.createElement("b"); b.textContent = (o.name || "") + " — " + money(o.total); meta.appendChild(b);
        var s = document.createElement("small");
        s.textContent = (o.phone || "") + " • " + (o.addr || "");
        meta.appendChild(s);
        var items = document.createElement("small");
        items.textContent = (o.items || []).map(function (i) { return i.name + " × " + i.qty; }).join(" ، ");
        meta.appendChild(items);
        row.appendChild(meta);
        var acts = document.createElement("div"); acts.className = "acts";
        var del = document.createElement("button"); del.className = "dl"; del.textContent = "حذف";
        del.onclick = function () {
          if (!confirm("تحذف الطلب ده؟")) return;
          db.collection("orders").doc(d.id).delete().then(loadOrders).catch(function (e) {
            alert("مش قادر أحذف: " + (e.message || e));
          });
        };
        acts.appendChild(del);
        row.appendChild(acts);
        box.appendChild(row);
      });
    }).catch(function (e) {
      box.innerHTML = '<p class="hint">مش قادر أقرا الطلبات: ' + (e.message || e) + "</p>";
    });
  }

  /* ---------- settings ---------- */
  function loadSettings() {
    db.collection("settings").doc("store").get().then(function (d) {
      var s = d.data() || {};
      $("#sWa").value = s.whatsapp || CFG.whatsapp || "";
      $("#sCash").value = s.vodafoneCash || CFG.vodafoneCash || "";
      $("#sDep").value = s.deposit == null ? CFG.deposit : s.deposit;
      $("#sMail").value = s.email || CFG.email || "";
      $("#sNote").value = s.shipNote || "توصيل في المراغة وسوهاج، والشحن لباقي المحافظات على العميل.";
    }).catch(function () {});
  }

  function saveSettings() {
    var data = {
      whatsapp: $("#sWa").value.trim().replace(/[^0-9]/g, ""),
      vodafoneCash: $("#sCash").value.trim(),
      deposit: Number($("#sDep").value) || 0,
      email: $("#sMail").value.trim(),
      shipNote: $("#sNote").value.trim(),
      updatedAt: firebase.firestore.FieldValue.serverTimestamp()
    };
    db.collection("settings").doc("store").set(data, { merge: true })
      .then(function () { msg($("#setMsg"), "تم حفظ الإعدادات ✓", true); })
      .catch(function (e) { msg($("#setMsg"), "مش قادر أحفظ: " + (e.message || e), false); });
  }

  /* ---------- wire ---------- */
  function boot() {
    init();
    $("#loginBtn").onclick = function () {
      var em = $("#lEmail").value.trim(), pw = $("#lPass").value;
      if (!em || !pw) return msg($("#loginMsg"), "اكتب الإيميل وكلمة السر.", false);
      $("#loginBtn").disabled = true;
      auth.signInWithEmailAndPassword(em, pw).then(function () {
        $("#loginBtn").disabled = false; $("#lPass").value = "";
      }).catch(function (e) {
        $("#loginBtn").disabled = false;
        msg($("#loginMsg"), loginErr(e), false);
      });
    };
    if (location.hash === "#setup") {
      var sb = document.createElement("button");
      sb.className = "btn btn-ghost"; sb.style.marginTop = "8px";
      sb.textContent = "إنشاء الحساب";
      sb.onclick = function () {
        var em = $("#lEmail").value.trim(), pw = $("#lPass").value;
        if (!em || !pw) return msg($("#loginMsg"), "اكتب الإيميل وكلمة السر (٦ حروف على الأقل).", false);
        auth.createUserWithEmailAndPassword(em, pw).then(function () {
          msg($("#loginMsg"), "تم إنشاء الحساب ✓", true);
          db.collection("settings").doc("store").get().then(function (d) {
            if (!d.exists) db.collection("settings").doc("store").set({
              whatsapp: CFG.whatsapp, email: CFG.email, deposit: CFG.deposit,
              vodafoneCash: CFG.vodafoneCash,
              shipNote: "توصيل في المراغة وسوهاج، والشحن لباقي المحافظات على العميل."
            });
          });
        }).catch(function (e) { msg($("#loginMsg"), loginErr(e), false); });
      };
      $("#loginBox").appendChild(sb);
    }
    $("#logoutBtn").onclick = function () { auth.signOut(); };
    $("#saveBtn").onclick = saveProduct;
    $("#cancelBtn").onclick = resetForm;
    $("#seedBtn").onclick = seed;
    $("#refreshOrders").onclick = loadOrders;
    $("#saveSet").onclick = saveSettings;
    $("#fPrice").addEventListener("input", updateDiscHint);
    $("#fOld").addEventListener("input", updateDiscHint);
    $("#fImg").onchange = function (e) {
      var f = e.target.files && e.target.files[0];
      if (!f) return;
      compress(f, function (data) {
        currentImg = data;
        var prev = $("#imgPrev");
        if (data) { prev.src = data; prev.classList.remove("hidden"); }
      });
    };
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
