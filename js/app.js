/* App wiring: events, forms, modals, exports */
function toast(msg, type) {
  const el = document.createElement("div");
  el.className = "toast " + (type || "ok");
  el.innerHTML =
    icon(type === "warn" ? "alert" : "check") + `<span>${esc(msg)}</span>`;
  $("toasts").appendChild(el);
  setTimeout(() => el.remove(), 3200);
}

function download(name, text, type) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  toast(t("toast_exported"));
}

function copyText(text) {
  const done = () => toast(t("toast_copied"));
  if (navigator.clipboard) {
    navigator.clipboard.writeText(text).then(done, done);
    return;
  }
  const ta = document.createElement("textarea");
  ta.value = text;
  document.body.appendChild(ta);
  ta.select();
  try {
    document.execCommand("copy");
  } catch (e) {}
  ta.remove();
  done();
}

const todayStamp = () => new Date().toISOString().slice(0, 10);

function setView(name) {
  if (!$("view-" + name)) name = "dashboard";
  view = name;
  document
    .querySelectorAll(".view")
    .forEach((v) => v.classList.toggle("hidden", v.id !== "view-" + name));
  document
    .querySelectorAll("#sidebarNav .nav-btn")
    .forEach((b) => b.classList.toggle("active", b.dataset.view === name));
  try {
    history.replaceState(null, "", "#" + name);
  } catch (e) {}
  if (name === "settings") fillSettings();
  window.scrollTo({ top: 0 });
}

function closeSidebar() {
  $("sidebar").classList.remove("open");
  $("scrim").classList.remove("show");
}

function closeModals() {
  document
    .querySelectorAll(".modal")
    .forEach((m) => m.classList.remove("open"));
}

/* ---------- order modal ---------- */
function syncPay() {
  $("o-digital").hidden = $("o-pay").value === "COD";
}

function updateOrderTotal() {
  const qty = Math.max(1, Number($("o-qty").value) || 1);
  $("o-total").textContent = fmtBDT(
    orderTotal(getProduct($("o-pack").value), qty, $("o-area").value),
  );
}

function openOrderModal(focusPaste) {
  $("orderForm").reset();
  $("parseMsg").textContent = "";
  $("o-warn").textContent = "";
  renderModalOptions();
  $("o-pay").value = "COD";
  syncPay();
  updateOrderTotal();
  $("orderModal").classList.add("open");
  setTimeout(() => $(focusPaste ? "o-paste" : "o-name").focus(), 50);
}

$("parseBtn").addEventListener("click", () => {
  const r = parseWhatsAppOrder($("o-paste").value, state.products);
  $("o-warn").textContent = "";
  if (!r.ok) {
    $("parseMsg").textContent = t("m_paste_fail");
    return;
  }
  if (r.customer) $("o-name").value = r.customer;
  if (r.phone) $("o-phone").value = r.phone;
  if (r.address) $("o-addr").value = r.address;
  if (r.sku) $("o-pack").value = r.sku;
  $("o-qty").value = r.qty;
  if (r.area) $("o-area").value = r.area;
  if (r.payment) {
    $("o-pay").value = r.payment;
    syncPay();
  }
  if (r.sender) $("o-sender").value = r.sender;
  if (r.trx) $("o-trx").value = r.trx;
  updateOrderTotal();
  $("parseMsg").textContent = t("m_paste_ok");
  if (r.total) {
    const calc = orderTotal(
      getProduct($("o-pack").value),
      r.qty,
      $("o-area").value,
    );
    if (calc !== r.total)
      $("o-warn").textContent = t("m_warn_total", { v: fmtBDT(r.total) });
  }
});

$("orderForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const phoneEl = $("o-phone");
  if (!/^01[3-9]\d{8}$/.test(normPhone(phoneEl.value))) {
    phoneEl.setCustomValidity(t("err_phone"));
    phoneEl.reportValidity();
    return;
  }
  addOrder({
    customer: $("o-name").value.trim(),
    phone: phoneEl.value,
    address: $("o-addr").value.trim(),
    area: $("o-area").value,
    sku: $("o-pack").value,
    qty: $("o-qty").value,
    payment: $("o-pay").value,
    sender: $("o-sender").value,
    trx: $("o-trx").value.trim(),
  });
  closeModals();
  renderAll();
  toast(t("toast_order"));
});

$("productForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const nameBn = $("p-bn").value.trim();
  const nameEn = $("p-en").value.trim();
  state.products.push({
    sku: "BNJ-" + Date.now().toString().slice(-5),
    nameBn,
    nameEn,
    price: Math.max(0, Number($("p-price").value) || 0),
    stock: Math.max(0, Number($("p-stock").value) || 0),
    maxStock: Math.max(1, Number($("p-max").value) || 1),
    freeDelivery: $("p-free").checked,
    keys: bnToEn(nameEn + " " + nameBn).match(/\d+/g) || [],
  });
  saveState();
  closeModals();
  renderAll();
  toast(t("toast_product"));
});

$("settingsForm").addEventListener("submit", (e) => {
  e.preventDefault();
  Object.assign(state.settings, {
    storeName: $("s-store").value.trim(),
    adminNameBn: $("s-adminbn").value.trim(),
    adminNameEn: $("s-adminen").value.trim(),
    whatsapp: $("s-wa").value.trim(),
    dhakaFee: Math.max(0, Number($("s-dhaka").value) || 0),
    outsideFee: Math.max(0, Number($("s-out").value) || 0),
    lowStock: Math.max(0, Number($("s-low").value) || 0),
  });
  saveState();
  renderAll();
  toast(t("toast_saved"));
});

/* ---------- actions ---------- */
function handleAct(a, el) {
  switch (a) {
    case "new-order":
      openOrderModal(false);
      break;
    case "import-wa":
      openOrderModal(true);
      break;
    case "close-modal":
      closeModals();
      break;
    case "close-drawer":
      closeDrawer();
      break;
    case "add-product":
      $("productForm").reset();
      $("productModal").classList.add("open");
      setTimeout(() => $("p-bn").focus(), 50);
      break;
    case "copy-address": {
      const o = getOrder(el.dataset.id);
      if (o) copyText(`${o.customer}\n${o.phone}\n${o.address}`);
      break;
    }
    case "print-slip":
      if (printSlip(el.dataset.id) === false) toast(t("toast_popup"), "warn");
      break;
    case "delete-order":
      if (confirm(t("conf_delete"))) {
        removeOrder(el.dataset.id);
        closeDrawer();
        renderAll();
        toast(t("toast_deleted"));
      }
      break;
    case "export-orders":
      download(
        `bonoj-orders-${todayStamp()}.csv`,
        toCSV(
          [
            [
              "Order ID",
              "Date",
              "Customer",
              "Phone",
              "Address",
              "Area",
              "Package",
              "Qty",
              "Payment",
              "TrxID",
              "Delivery",
              "Total",
              "Status",
            ],
          ].concat(
            sortedOrders().map((o) => [
              o.id,
              new Date(o.createdAt).toLocaleString("en-GB"),
              o.customer,
              o.phone,
              o.address,
              o.area,
              (getProduct(o.sku) || {}).nameEn || o.sku,
              o.qty,
              o.payment,
              o.trx,
              o.delivery,
              o.amount,
              o.status,
            ]),
          ),
        ),
        "text/csv;charset=utf-8",
      );
      break;
    case "export-customers":
      download(
        `bonoj-customers-${todayStamp()}.csv`,
        toCSV(
          [
            ["Name", "Phone", "Address", "Orders", "Total spent", "Last order"],
          ].concat(
            customerList().map((c) => [
              c.name,
              c.phone,
              c.address,
              c.count,
              c.spent,
              new Date(c.last).toLocaleString("en-GB"),
            ]),
          ),
        ),
        "text/csv;charset=utf-8",
      );
      break;
    case "export-backup":
      download(
        `bonoj-backup-${todayStamp()}.json`,
        exportJSON(),
        "application/json",
      );
      break;
    case "import-backup":
      $("importFile").click();
      break;
    case "load-demo":
      if (confirm(t("conf_demo"))) {
        loadDemo();
        bannerHidden = false;
        fillSettings();
        renderAll();
        toast(t("toast_demo"));
      }
      break;
    case "clear-all":
      if (confirm(t("conf_clear"))) {
        clearAll();
        renderAll();
        toast(t("toast_cleared"));
      }
      break;
  }
}

document.addEventListener("click", (e) => {
  const T = e.target;
  const nav = T.closest("[data-view]");
  if (nav) {
    setView(nav.dataset.view);
    closeSidebar();
    return;
  }
  const go = T.closest("[data-goto]");
  if (go) {
    statusFilter = go.dataset.goto;
    setView("orders");
    renderOrdersView();
    return;
  }
  const sf = T.closest("[data-status-filter]");
  if (sf) {
    statusFilter = sf.dataset.statusFilter;
    renderOrdersView();
    return;
  }
  const rg = T.closest("[data-range]");
  if (rg) {
    chartRange = Number(rg.dataset.range);
    renderChart();
    return;
  }
  const act = T.closest("[data-act]");
  if (act) {
    handleAct(act.dataset.act, act);
    return;
  }
  const ss = T.closest("[data-set-status]");
  if (ss) {
    setOrderStatus(ss.dataset.id, ss.dataset.setStatus);
    renderAll();
    toast(t("toast_status"));
    return;
  }
  const sd = T.closest("[data-stock-d]");
  if (sd) {
    const p = getProduct(sd.dataset.sku);
    if (p) {
      p.stock = Math.max(0, p.stock + Number(sd.dataset.stockD));
      saveState();
      renderAll();
    }
    return;
  }
  const open = T.closest("[data-open]");
  if (open && !T.closest("select,input,label,a")) {
    openDrawer(open.dataset.open);
    return;
  }
  if (T.id === "drawer") closeDrawer();
  if (T.classList.contains("modal")) closeModals();
  if (T.id === "scrim") closeSidebar();
  if (!T.closest(".notif")) $("notifPanel").classList.remove("show");
});

document.addEventListener("change", (e) => {
  const T = e.target;
  if (T.matches("[data-status-id]")) {
    setOrderStatus(T.dataset.statusId, T.value);
    renderAll();
    toast(t("toast_status"));
    return;
  }
  if (T.matches("[data-field]")) {
    const p = getProduct(T.dataset.sku);
    if (!p) return;
    if (T.dataset.field === "price")
      p.price = Math.max(0, Number(T.value) || 0);
    if (T.dataset.field === "stock")
      p.stock = Math.max(0, Math.round(Number(T.value) || 0));
    if (T.dataset.field === "free") p.freeDelivery = T.checked;
    saveState();
    renderAll();
    toast(t("toast_saved"));
    return;
  }
  if (T.id === "payFilter") {
    payFilter = T.value;
    renderOrdersView();
  }
  if (T.id === "o-pay") syncPay();
  if (T.id === "o-pack" || T.id === "o-area") updateOrderTotal();
  if (T.id === "importFile") {
    const f = T.files[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      try {
        importJSON(r.result);
        fillSettings();
        renderAll();
        toast(t("toast_imported"));
      } catch (err) {
        toast(t("toast_import_fail"), "warn");
      }
    };
    r.readAsText(f);
    T.value = "";
  }
});

document.addEventListener("input", (e) => {
  const T = e.target;
  if (T.id === "o-qty") updateOrderTotal();
  if (T.id === "o-phone") T.setCustomValidity("");
  if (T.id === "searchInput") {
    query = T.value;
    if (view !== "orders" && view !== "customers") setView("orders");
    renderOrdersView();
    renderCustomers();
  }
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    closeModals();
    closeDrawer();
    closeSidebar();
    $("notifPanel").classList.remove("show");
  }
  if (
    e.key === "/" &&
    !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)
  ) {
    e.preventDefault();
    $("searchInput").focus();
  }
  if (
    (e.key === "Enter" || e.key === " ") &&
    e.target.matches &&
    e.target.matches("[data-goto]")
  ) {
    e.preventDefault();
    e.target.click();
  }
});

/* ---------- header controls ---------- */
$("langToggle").addEventListener("click", () => {
  activeLang = activeLang === "bn" ? "en" : "bn";
  try {
    localStorage.setItem("bonoj_admin_lang", activeLang);
  } catch (e) {}
  renderAll();
});

$("themeToggle").addEventListener("click", () => {
  document.body.classList.toggle("dark");
  try {
    localStorage.setItem(
      "bonoj_admin_theme",
      document.body.classList.contains("dark") ? "dark" : "light",
    );
  } catch (e) {}
  applyI18n();
});

$("notifBtn").addEventListener("click", () =>
  $("notifPanel").classList.toggle("show"),
);

$("menuToggle").addEventListener("click", () => {
  $("sidebar").classList.toggle("open");
  $("scrim").classList.toggle("show");
});

$("bannerHide").addEventListener("click", () => {
  bannerHidden = true;
  applyI18n();
});
$("bannerClear").addEventListener("click", () => handleAct("clear-all"));
window.addEventListener("hashchange", () =>
  setView((location.hash || "").slice(1)),
);

/* ---------- start ---------- */
(function init() {
  let dark = false;
  try {
    const saved = localStorage.getItem("bonoj_admin_theme");
    dark = saved
      ? saved === "dark"
      : window.matchMedia("(prefers-color-scheme: dark)").matches;
  } catch (e) {}
  document.body.classList.toggle("dark", dark);
  setView((location.hash || "").slice(1) || "dashboard");
  fillSettings();
  renderAll();
})();
