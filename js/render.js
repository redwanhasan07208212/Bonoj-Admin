/* Rendering: turns state into HTML. */
let view = "dashboard";
let statusFilter = "All";
let payFilter = "All";
let query = "";
let chartRange = 7;
let bannerHidden = false;
let drawerId = null;

const $ = (id) => document.getElementById(id);
const esc = (s) =>
  String(s == null ? "" : s).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const icon = (n) =>
  `<svg class="i" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const pName = (p) => (p ? (activeLang === "bn" ? p.nameBn : p.nameEn) : "—");
const adminName = () =>
  (activeLang === "bn"
    ? state.settings.adminNameBn
    : state.settings.adminNameEn) || "Admin";
const areaLabel = (a) => t(a === "dhaka" ? "area_dhaka" : "area_out");
const statusBadge = (s) =>
  `<span class="badge st-${s}">${t("status_" + s)}</span>`;
const payPill = (p) =>
  `<span class="pay-pill pay-${esc(p)}">${p === "COD" ? "COD" : esc(p)}</span>`;
const sortedOrders = () =>
  state.orders
    .slice()
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

function initials(name) {
  const w = String(name || "?")
    .trim()
    .split(/\s+/);
  return (w[0][0] + (w[1] ? w[1][0] : "")).toUpperCase();
}

function emptyBlock(title, sub) {
  return `<div class="empty"><div class="big">${icon("box")}</div><strong>${title}</strong><span>${sub}</span></div>`;
}

function matchesQuery(o) {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const p = getProduct(o.sku);
  return [
    o.id,
    o.customer,
    o.phone,
    o.address,
    o.payment,
    o.trx,
    p && p.nameBn,
    p && p.nameEn,
  ]
    .filter(Boolean)
    .some((v) => bnToEn(String(v)).toLowerCase().includes(bnToEn(q)));
}

/* ---------- dashboard ---------- */
function deltaPill(cur, prev) {
  if (!cur && !prev) return "";
  if (!prev) return `<span class="delta up">${t("delta_new")}</span>`;
  const pct = Math.round(((cur - prev) / prev) * 100);
  return `<span class="delta ${pct >= 0 ? "up" : "down"}">${pct >= 0 ? "▲" : "▼"} ${nf(Math.abs(pct))}%</span>`;
}

function kpi(cls, ico, label, value, sub, attrs) {
  return `<article class="kpi ${cls}" ${attrs || ""}><div class="kpi-top"><span>${label}</span><span class="kpi-ico">${icon(ico)}</span></div><div class="kpi-val">${value}</div><div class="kpi-sub">${sub}</div></article>`;
}

function renderKPIs() {
  const cur = periodStats(0, 6);
  const prev = periodStats(7, 13);
  const pend = state.orders.filter((o) => o.status === "Pending");
  const pendVal = pend.reduce((s, o) => s + o.amount, 0);
  const cust = customerList();
  const repeat = cust.filter((c) => c.count > 1).length;
  $("kpiGrid").innerHTML = [
    kpi(
      "c1",
      "money",
      t("kpi_revenue"),
      fmtBDT(cur.delivered),
      deltaPill(cur.delivered, prev.delivered) +
        `<span>${t("kpi_week")}</span>`,
    ),
    kpi(
      "c2",
      "box",
      t("kpi_orders"),
      nf(cur.orders),
      deltaPill(cur.orders, prev.orders) + `<span>${t("kpi_week")}</span>`,
    ),
    kpi(
      "c3",
      "clip",
      t("kpi_pending"),
      nf(pend.length),
      `<span>${t("kpi_pending_sub", { v: fmtBDT(pendVal) })}</span>`,
      'data-goto="Pending" style="cursor:pointer" tabindex="0" role="button"',
    ),
    kpi(
      "c4",
      "users",
      t("kpi_customers"),
      nf(cust.length),
      `<span>${t("kpi_cust_sub", { n: nf(repeat) })}</span>`,
    ),
  ].join("");
}

function renderChart() {
  const series = salesSeries(chartRange);
  const max = Math.max(1, ...series.map((s) => s.amount));
  const dense = chartRange > 7;
  const chart = $("salesChart");
  chart.style.setProperty("--n", series.length);
  chart.classList.toggle("dense", dense);
  chart.innerHTML = series
    .map((s) => {
      const pct = Math.round((s.amount / max) * 100);
      const tip = `${s.date.toLocaleDateString(locale(), { day: "numeric", month: "short" })}: ${fmtBDT(s.amount)} · ${nf(s.count)} ${t("orders_word")}`;
      return `<div class="bar" style="--h:${pct}%"><span class="bar-tip">${esc(tip)}</span><span class="bar-v">${s.amount ? compactBDT(s.amount) : ""}</span><i></i></div>`;
    })
    .join("");
  const labels = $("chartLabels");
  labels.style.setProperty("--n", series.length);
  labels.classList.toggle("dense", dense);
  labels.innerHTML = series
    .map((s, i) => {
      const fromEnd = series.length - 1 - i;
      const text = dense
        ? fromEnd % 5 === 0
          ? nf(s.date.getDate())
          : ""
        : s.date.toLocaleDateString(locale(), { weekday: "short" });
      return `<span>${text}</span>`;
    })
    .join("");
  $("chartTotal").textContent = t("chart_total", {
    v: fmtBDT(series.reduce((s, r) => s + r.amount, 0)),
  });
  document
    .querySelectorAll("#rangeSeg button")
    .forEach((b) =>
      b.classList.toggle("active", Number(b.dataset.range) === chartRange),
    );
}

function renderPayments() {
  const c = paymentCounts();
  const total = c.COD + c.bKash + c.Nagad;
  if (!total) {
    $("payBreakdown").innerHTML = `<div class="empty">${t("pay_none")}</div>`;
    return;
  }
  const colors = { COD: "#2d7048", bKash: "#e2136e", Nagad: "#f26b21" };
  let acc = 0;
  const segs = PAYMENTS.map((k) => {
    const pct = (c[k] / total) * 100;
    const s = `${colors[k]} ${acc}% ${acc + pct}%`;
    acc += pct;
    return s;
  });
  $("payBreakdown").innerHTML =
    `<div class="donut-wrap"><div class="donut" style="--donut:conic-gradient(${segs.join(",")})"><div class="donut-center"><strong>${nf(total)}</strong><small>${t("orders_word")}</small></div></div><div class="legend">${PAYMENTS.map(
      (k) =>
        `<div><i style="--c:${colors[k]}"></i>${k === "COD" ? t("pay_cod_long") : k}<b>${nf(c[k])}</b><small>${nf(Math.round((c[k] / total) * 100))}%</small></div>`,
    ).join("")}</div></div>`;
}

function renderRecent() {
  const list = sortedOrders().slice(0, 6);
  $("recentList").innerHTML = list.length
    ? list
        .map((o) => {
          const p = getProduct(o.sku);
          return `<button type="button" class="recent-item" data-open="${esc(o.id)}"><span class="avatar sm">${esc(initials(o.customer))}</span><span class="recent-main"><strong>${esc(o.customer)}</strong><small>${esc(pName(p))}${o.qty > 1 ? " × " + nf(o.qty) : ""} · ${ago(o.createdAt)}</small></span><span class="recent-end"><strong>${fmtBDT(o.amount)}</strong>${statusBadge(o.status)}</span></button>`;
        })
        .join("")
    : emptyBlock(t("pay_none"), t("empty_sub"));
}

function stockCard(p, sold) {
  const low = p.stock <= state.settings.lowStock;
  const pct = Math.min(
    100,
    Math.round((p.stock / Math.max(1, p.maxStock)) * 100),
  );
  return `<div class="stock-item ${low ? "low" : ""}"><div class="stock-top"><strong>${esc(pName(p))}</strong><span class="badge ${low ? "st-Cancelled" : "st-Delivered"}">${t(low ? "stock_low" : "stock_ok")}</span></div><div class="stock-meta"><span>${t("sold_n", { n: nf(sold[p.sku] || 0) })}</span><span>${t("left_n", { n: nf(p.stock) })}</span></div><div class="meter"><i style="width:${pct}%"></i></div></div>`;
}

function renderStockList() {
  const sold = soldBySku();
  $("stockList").innerHTML = state.products
    .slice()
    .sort((a, b) => (sold[b.sku] || 0) - (sold[a.sku] || 0))
    .map((p) => stockCard(p, sold))
    .join("");
}

/* ---------- orders ---------- */
function statusSelect(o) {
  return `<select class="status-select st-${o.status}" data-status-id="${esc(o.id)}" aria-label="${t("th_status")}">${STATUSES.map((s) => `<option value="${s}" ${s === o.status ? "selected" : ""}>${t("status_" + s)}</option>`).join("")}</select>`;
}

function orderRow(o) {
  const p = getProduct(o.sku);
  return `<tr data-open="${esc(o.id)}">
    <td data-label="${t("th_order")}"><div><strong>${esc(o.id)}</strong><small>${fmtDate(o.createdAt)} · ${fmtTime(o.createdAt)}</small></div></td>
    <td data-label="${t("th_customer")}"><div class="who"><span class="avatar sm">${esc(initials(o.customer))}</span><div><strong>${esc(o.customer)}</strong><small>${esc(o.phone)}</small></div></div></td>
    <td data-label="${t("th_package")}">${esc(pName(p))}${o.qty > 1 ? " × " + nf(o.qty) : ""}</td>
    <td data-label="${t("th_payment")}">${payPill(o.payment)}</td>
    <td data-label="${t("th_total")}"><strong>${fmtBDT(o.amount)}</strong></td>
    <td data-label="${t("th_status")}">${statusSelect(o)}</td>
    <td data-label="${t("th_details")}"><button type="button" class="btn sm" data-open="${esc(o.id)}">${t("btn_view")}</button></td></tr>`;
}

function renderOrdersView() {
  const base = sortedOrders().filter(
    (o) => matchesQuery(o) && (payFilter === "All" || o.payment === payFilter),
  );
  const counts = { All: base.length };
  STATUSES.forEach(
    (s) => (counts[s] = base.filter((o) => o.status === s).length),
  );
  $("statusChips").innerHTML = ["All"]
    .concat(STATUSES)
    .map(
      (s) =>
        `<button type="button" class="chip ${statusFilter === s ? "active" : ""}" data-status-filter="${s}">${s === "All" ? t("f_all") : t("status_" + s)}<b>${nf(counts[s])}</b></button>`,
    )
    .join("");
  const list =
    statusFilter === "All"
      ? base
      : base.filter((o) => o.status === statusFilter);
  $("ordersCount").textContent = t("orders_count", { n: nf(list.length) });
  $("ordersBody").innerHTML = list.map(orderRow).join("");
  $("ordersEmpty").innerHTML = list.length
    ? ""
    : emptyBlock(t("empty_title"), t("empty_sub"));
  document
    .querySelector("#view-orders table")
    .classList.toggle("hidden", !list.length);
}

/* ---------- products ---------- */
function renderProducts() {
  const sold = soldBySku();
  $("productsBody").innerHTML = state.products
    .map((p) => {
      const low = p.stock <= state.settings.lowStock;
      return `<tr>
        <td data-label="SKU"><strong>${esc(p.sku)}</strong></td>
        <td data-label="${t("th_product")}">${esc(pName(p))}</td>
        <td data-label="${t("th_price")}"><input class="inp num" type="number" min="0" value="${p.price}" data-field="price" data-sku="${esc(p.sku)}" aria-label="${t("th_price")}" /></td>
        <td data-label="${t("th_sold")}">${nf(sold[p.sku] || 0)}</td>
        <td data-label="${t("th_stock")}"><div class="stepper"><button type="button" data-stock-d="-1" data-sku="${esc(p.sku)}" aria-label="-">−</button><input class="inp num" type="number" min="0" value="${p.stock}" data-field="stock" data-sku="${esc(p.sku)}" aria-label="${t("th_stock")}" /><button type="button" data-stock-d="1" data-sku="${esc(p.sku)}" aria-label="+">+</button></div>${low ? ` <span class="badge st-Cancelled">${t("stock_low")}</span>` : ""}</td>
        <td data-label="${t("th_free")}"><label class="switch"><input type="checkbox" data-field="free" data-sku="${esc(p.sku)}" ${p.freeDelivery ? "checked" : ""} aria-label="${t("th_free")}" /><i></i></label></td></tr>`;
    })
    .join("");
}

/* ---------- customers ---------- */
function renderCustomers() {
  const q = query.trim().toLowerCase();
  const list = customerList().filter(
    (c) =>
      !q ||
      bnToEn(`${c.name} ${c.phone} ${c.address}`)
        .toLowerCase()
        .includes(bnToEn(q)),
  );
  $("customersBody").innerHTML = list
    .map(
      (c) => `<tr>
      <td data-label="${t("th_customer")}"><div class="who"><span class="avatar sm">${esc(initials(c.name))}</span><div><strong>${esc(c.name)}</strong><small>${esc(c.phone)}</small></div></div></td>
      <td data-label="${t("th_address")}">${esc(c.address)}</td>
      <td data-label="${t("th_orders")}">${nf(c.count)} ${c.count > 1 ? `<span class="badge st-Delivered">${t("badge_repeat")}</span>` : ""}</td>
      <td data-label="${t("th_spent")}"><strong>${fmtBDT(c.spent)}</strong></td>
      <td data-label="${t("th_last")}">${ago(c.last)}</td>
      <td data-label="${t("th_contact")}"><div style="display:flex;gap:6px"><a class="btn sm" href="tel:+88${esc(c.phone)}" aria-label="${t("dr_call")}">${icon("phone")}</a><a class="btn sm" target="_blank" rel="noopener" href="${waLink(c.phone)}" aria-label="WhatsApp">${icon("chat")}</a></div></td></tr>`,
    )
    .join("");
  $("customersEmpty").innerHTML = list.length
    ? ""
    : emptyBlock(t("empty_title"), t("empty_sub"));
}

/* ---------- notifications & badges ---------- */
function renderNotifications() {
  const items = [];
  const todayN = state.orders.filter((o) => dayIndex(o.createdAt) === 0).length;
  if (todayN)
    items.push({ ico: "box", cls: "", title: t("n_today", { n: nf(todayN) }) });
  const old = pendingOldList();
  if (old.length)
    items.push({
      ico: "alert",
      cls: "warn",
      title: t("n_old", { n: nf(old.length) }),
    });
  lowStockList().forEach((p) =>
    items.push({
      ico: "alert",
      cls: "danger",
      title: t("n_low", { name: pName(p), n: nf(p.stock) }),
    }),
  );
  $("notifList").innerHTML = items.length
    ? items
        .map(
          (n) =>
            `<div class="notif-item"><span class="notif-ico ${n.cls}">${icon(n.ico)}</span><strong>${esc(n.title)}</strong></div>`,
        )
        .join("")
    : `<div class="notif-item">${t("n_none")}</div>`;
  const n = old.length + lowStockList().length;
  $("notifDot").textContent = n ? nf(n) : "";
  const pend = state.orders.filter((o) => o.status === "Pending").length;
  $("badgeOrders").textContent = pend ? nf(pend) : "";
  $("badgeStock").textContent = lowStockList().length
    ? nf(lowStockList().length)
    : "";
}

/* ---------- modal selects ---------- */
function renderModalOptions() {
  const pack = $("o-pack");
  const prevPack = pack.value;
  pack.innerHTML = state.products
    .map(
      (p) =>
        `<option value="${esc(p.sku)}">${esc(pName(p))} (${fmtBDT(p.price)})</option>`,
    )
    .join("");
  if (state.products.some((p) => p.sku === prevPack)) pack.value = prevPack;
  const area = $("o-area");
  const prevArea = area.value || "dhaka";
  area.innerHTML = `<option value="dhaka">${t("area_dhaka")} (+${fmtBDT(state.settings.dhakaFee)})</option><option value="outside">${t("area_out")} (+${fmtBDT(state.settings.outsideFee)})</option>`;
  area.value = prevArea;
  $("o-pay").querySelector('option[value="COD"]').textContent =
    t("pay_cod_long");
  const pf = $("payFilter");
  const prevPf = pf.value || payFilter;
  pf.innerHTML =
    `<option value="All">${t("f_allpay")}</option>` +
    PAYMENTS.map(
      (p) =>
        `<option value="${p}">${p === "COD" ? t("pay_cod_long") : p}</option>`,
    ).join("");
  pf.value = prevPf;
}

/* ---------- drawer ---------- */
function drawerHTML(o) {
  const p = getProduct(o.sku);
  const collect =
    o.payment === "COD" && (o.status === "Pending" || o.status === "Shipped");
  const wa = waLink(o.phone, t("dr_wa_msg", { name: o.customer, id: o.id }));
  const kv = (k, v) =>
    `<div class="kv"><span>${k}</span><span>${v}</span></div>`;
  return `<div class="dr-head"><div><h3>${esc(o.id)}</h3><small>${fmtDate(o.createdAt)} · ${fmtTime(o.createdAt)}</small></div>
      <div style="display:flex;gap:8px;align-items:center">${statusBadge(o.status)}<button type="button" class="icon-btn" data-act="close-drawer" aria-label="Close">${icon("x")}</button></div></div>
    <div class="dr-sec"><h4>${t("dr_customer")}</h4>
      <div class="who"><span class="avatar">${esc(initials(o.customer))}</span><div><strong>${esc(o.customer)}</strong><small>${esc(o.phone)}</small></div></div>
      <div style="margin-top:10px">${kv(t("th_address"), esc(o.address))}${kv(t("l_area"), areaLabel(o.area))}</div>
      <div class="act-row"><a class="btn sm" href="tel:+88${esc(o.phone)}">${icon("phone")}${t("dr_call")}</a><a class="btn sm" target="_blank" rel="noopener" href="${wa}">${icon("chat")}WhatsApp</a><button type="button" class="btn sm" data-act="copy-address" data-id="${esc(o.id)}">${icon("copy")}${t("dr_copy")}</button></div></div>
    <div class="dr-sec"><h4>${t("dr_order")}</h4>${kv(t("th_package"), esc(pName(p)))}${kv(t("dr_qty"), nf(o.qty))}${kv(t("dr_price_each"), p ? fmtBDT(p.price) : "—")}${kv(t("dr_delivery"), o.delivery ? fmtBDT(o.delivery) : "—")}${kv(t("th_total"), `<strong>${fmtBDT(o.amount)}</strong>`)}</div>
    <div class="dr-sec"><h4>${t("dr_payment")}</h4>${kv(t("dr_method"), payPill(o.payment))}${o.sender ? kv(t("dr_sender"), esc(o.sender)) : ""}${o.trx ? kv(t("dr_trx"), esc(o.trx)) : ""}
      <div class="collect">${collect ? t("dr_collect", { v: fmtBDT(o.amount) }) : t("dr_paid")}</div></div>
    <div class="dr-sec"><h4>${t("th_status")}</h4><div class="status-steps">${STATUSES.map((s) => `<button type="button" class="${o.status === s ? "on st-" + s : ""}" data-set-status="${s}" data-id="${esc(o.id)}">${t("status_" + s)}</button>`).join("")}</div></div>
    <div class="dr-sec"><h4>${t("dr_timeline")}</h4><ul class="timeline">${(
      o.history || []
    )
      .slice()
      .reverse()
      .map(
        (h) =>
          `<li><strong>${t("status_" + h.status)}</strong><small>${fmtDate(h.at)} · ${fmtTime(h.at)}</small></li>`,
      )
      .join("")}</ul></div>
    <div class="dr-sec act-row" style="gap:10px"><button type="button" class="btn" data-act="print-slip" data-id="${esc(o.id)}">${icon("printer")}${t("dr_print")}</button><button type="button" class="btn danger" data-act="delete-order" data-id="${esc(o.id)}">${icon("trash")}${t("dr_delete")}</button></div>`;
}

function openDrawer(id) {
  const o = getOrder(id);
  if (!o) return;
  drawerId = id;
  $("drawerPanel").innerHTML = drawerHTML(o);
  $("drawer").classList.add("open");
}

function closeDrawer() {
  drawerId = null;
  $("drawer").classList.remove("open");
}

function refreshDrawer() {
  const o = drawerId && getOrder(drawerId);
  if (o) $("drawerPanel").innerHTML = drawerHTML(o);
  else if (drawerId) closeDrawer();
}

function printSlip(id) {
  const o = getOrder(id);
  if (!o) return;
  const p = getProduct(o.sku);
  const collect =
    o.payment === "COD" && o.status !== "Delivered" && o.status !== "Cancelled";
  const w = window.open("", "_blank", "width=520,height=720");
  if (!w) return false;
  w.document
    .write(`<!doctype html><html lang="${activeLang}"><head><meta charset="utf-8"><title>${esc(o.id)}</title><style>
    body{font-family:"Hind Siliguri","Plus Jakarta Sans",sans-serif;margin:0;padding:24px;color:#111}
    .box{border:2px dashed #111;border-radius:12px;padding:20px;max-width:440px;margin:0 auto}
    h1{font-size:20px;margin:0 0 4px} small{color:#555} hr{border:0;border-top:1px solid #ccc;margin:14px 0}
    .big{font-size:26px;font-weight:800;margin:6px 0} p{margin:4px 0;line-height:1.5}
  </style></head><body><div class="box"><h1>${esc(state.settings.storeName)}</h1><small>${t("slip_title")} · ${esc(o.id)} · ${fmtDate(o.createdAt)}</small><hr>
  <small>${t("slip_to")}</small><p><strong style="font-size:20px">${esc(o.customer)}</strong></p><p>${esc(o.phone)}</p><p>${esc(o.address)}</p><hr>
  <p>${esc(pName(p))}${o.qty > 1 ? " × " + nf(o.qty) : ""}</p><small>${collect ? t("slip_collect") : t("slip_none")}</small>
  <div class="big">${collect ? fmtBDT(o.amount) : "—"}</div></div><script>window.onload=function(){window.print()}<\/script></body></html>`);
  w.document.close();
  return true;
}

/* ---------- static text, header, modals ---------- */
function applyI18n() {
  document.documentElement.lang = activeLang;
  document.body.classList.toggle("lang-en", activeLang === "en");
  document.title =
    "Bonoj Admin | " +
    (activeLang === "bn" ? "বুনো চুই ঝাল ড্যাশবোর্ড" : "Chui Jhal Dashboard");
  document
    .querySelectorAll("[data-i18n]")
    .forEach((el) => (el.textContent = t(el.dataset.i18n)));
  document
    .querySelectorAll("[data-i18n-ph]")
    .forEach((el) => (el.placeholder = t(el.dataset.i18nPh)));
  $("langToggle").textContent = activeLang === "bn" ? "EN" : "বাং";
  $("greeting").textContent =
    `${t(greetingKey())}, ${adminName().split(" ")[0]}`;
  $("adminName").textContent = adminName();
  $("avatar").textContent = initials(adminName());
  $("sideWa").textContent = state.settings.whatsapp;
  const dark = document.body.classList.contains("dark");
  $("themeToggle").innerHTML = icon(dark ? "sun" : "moon");
  $("banner").hidden = !(state.isDemo && !bannerHidden);
}

function renderAll() {
  applyI18n();
  renderModalOptions();
  renderKPIs();
  renderChart();
  renderPayments();
  renderRecent();
  renderStockList();
  renderOrdersView();
  renderProducts();
  renderCustomers();
  renderNotifications();
  refreshDrawer();
  if ($("orderModal").classList.contains("open")) updateOrderTotal();
}

function fillSettings() {
  const s = state.settings;
  $("s-store").value = s.storeName;
  $("s-adminbn").value = s.adminNameBn;
  $("s-adminen").value = s.adminNameEn;
  $("s-wa").value = s.whatsapp;
  $("s-dhaka").value = s.dhakaFee;
  $("s-out").value = s.outsideFee;
  $("s-low").value = s.lowStock;
}
