/* Data layer: state, demo data, stock logic, statistics. No DOM code in this file. */
const STORE_KEY = "bonoj_admin_state_v2";
const STATUSES = ["Pending", "Shipped", "Delivered", "Cancelled"];
const PAYMENTS = ["COD", "bKash", "Nagad"];
const DAY = 86400000;

let state = null;

/* ---------- helpers ---------- */
function bnToEn(s) {
  return String(s == null ? "" : s).replace(/[০-৯]/g, (d) =>
    "০১২৩৪৫৬৭৮৯".indexOf(d),
  );
}

function normPhone(s) {
  let d = bnToEn(s).replace(/\D/g, "");
  if (d.startsWith("880")) d = d.slice(2);
  else if (d.startsWith("88") && d.length > 11) d = d.slice(2);
  if (d.length === 10 && d.startsWith("1")) d = "0" + d;
  return d;
}

function startOfDay(d) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

/* 0 = today, 1 = yesterday ... */
function dayIndex(iso) {
  return Math.round((startOfDay(new Date()) - startOfDay(iso)) / DAY);
}

function isoAgo(days, hour, min) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(hour, min || 0, 0, 0);
  return d.toISOString();
}

function csvEscape(v) {
  v = String(v == null ? "" : v);
  return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
}

function toCSV(rows) {
  return "\ufeff" + rows.map((r) => r.map(csvEscape).join(",")).join("\n");
}

/* ---------- defaults & demo ---------- */
function defaultSettings() {
  return {
    storeName: "Bonoj Chui Jhal (বুনো চুই ঝাল)",
    adminNameBn: "রেদওয়ান হাসান",
    adminNameEn: "Redwan Hasan",
    whatsapp: "01853940963",
    dhakaFee: 60,
    outsideFee: 120,
    lowStock: 8,
  };
}

function baseProducts() {
  return [
    {
      sku: "BNJ-250",
      nameBn: "স্টার্টার প্যাক — ২৫০ গ্রাম",
      nameEn: "Starter Pack — 250g",
      price: 450,
      freeDelivery: false,
      stock: 6,
      maxStock: 40,
      keys: ["250"],
    },
    {
      sku: "BNJ-500",
      nameBn: "স্টার্টার প্লাস — ৫০০ গ্রাম",
      nameEn: "Starter Plus — 500g",
      price: 850,
      freeDelivery: false,
      stock: 22,
      maxStock: 50,
      keys: ["500"],
    },
    {
      sku: "BNJ-1000",
      nameBn: "ফ্যামিলি প্যাক — ১ কেজি",
      nameEn: "Family Pack — 1kg",
      price: 1650,
      freeDelivery: true,
      stock: 34,
      maxStock: 60,
      keys: ["1000", "1 kg", "1kg", "1 কেজি"],
    },
    {
      sku: "BNJ-2000",
      nameBn: "মেগা ফ্যামিলি — ২ কেজি",
      nameEn: "Mega Family — 2kg",
      price: 3150,
      freeDelivery: true,
      stock: 4,
      maxStock: 25,
      keys: ["2000", "2 kg", "2kg", "2 কেজি"],
    },
  ];
}

function makeDemo() {
  let seed = 11;
  const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  const products = baseProducts();
  const pool = [
    products[0],
    products[0],
    products[0],
    products[1],
    products[1],
    products[1],
    products[2],
    products[2],
    products[2],
    products[2],
    products[2],
    products[3],
    products[3],
  ];
  const people = [
    { n: "তানভীর আহমেদ", p: "01712458920", a: "ধানমন্ডি ১৫, ঢাকা", z: "dhaka" },
    { n: "নাফিসা রহমান", p: "01819334102", a: "মোহাম্মদপুর, ঢাকা", z: "dhaka" },
    {
      n: "মাহমুদুল হাসান",
      p: "01911772340",
      a: "সোনাডাঙ্গা, খুলনা",
      z: "outside",
    },
    {
      n: "সাবিনা ইয়াসমিন",
      p: "01675889120",
      a: "জিন্দাবাজার, সিলেট",
      z: "outside",
    },
    {
      n: "কামরুল ইসলাম",
      p: "01552640911",
      a: "উত্তরা সেক্টর-৭, ঢাকা",
      z: "dhaka",
    },
    {
      n: "ফারজানা আক্তার",
      p: "01718902314",
      a: "আগ্রাবাদ, চট্টগ্রাম",
      z: "outside",
    },
    { n: "রাকিব হোসেন", p: "01611220458", a: "বনানী, ঢাকা", z: "dhaka" },
    { n: "শারমিন সুলতানা", p: "01933456712", a: "রাজশাহী সদর", z: "outside" },
  ];
  const slots = [];
  for (let i = 0; i < 30; i++)
    slots.push({
      d: Math.floor(rnd() * 14),
      h: 9 + Math.floor(rnd() * 12),
      m: Math.floor(rnd() * 60),
    });
  slots.sort((a, b) => b.d - a.d || a.h - b.h || a.m - b.m);
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const trx = () =>
    Array.from(
      { length: 8 },
      () => chars[Math.floor(rnd() * chars.length)],
    ).join("");
  const now = Date.now();
  const orders = slots.map((s, i) => {
    const prod = pick(pool);
    const person = pick(people);
    const qty = rnd() < 0.12 ? 2 : 1;
    const fee = prod.freeDelivery ? 0 : person.z === "dhaka" ? 60 : 120;
    const payment = pick(["COD", "COD", "bKash", "bKash", "Nagad"]);
    let t = new Date(isoAgo(s.d, s.h, s.m));
    if (t.getTime() > now)
      t = new Date(now - Math.floor(rnd() * 3600000) - 60000);
    const r = rnd();
    let status;
    if (s.d >= 4)
      status = r < 0.82 ? "Delivered" : r < 0.92 ? "Cancelled" : "Shipped";
    else if (s.d >= 2)
      status =
        r < 0.5
          ? "Delivered"
          : r < 0.85
            ? "Shipped"
            : r < 0.93
              ? "Cancelled"
              : "Pending";
    else status = r < 0.6 ? "Pending" : r < 0.9 ? "Shipped" : "Delivered";
    const history = [{ status: "Pending", at: t.toISOString() }];
    if (status !== "Pending")
      history.push({
        status,
        at: new Date(
          Math.min(now, t.getTime() + (3 + rnd() * 20) * 3600000),
        ).toISOString(),
      });
    return {
      id: "#BNJ-" + (1001 + i),
      customer: person.n,
      phone: person.p,
      address: person.a,
      area: person.z,
      sku: prod.sku,
      qty,
      payment,
      trx: payment === "COD" ? "" : trx(),
      sender: payment === "COD" ? "" : person.p,
      note: "",
      delivery: fee,
      amount: prod.price * qty + fee,
      status,
      createdAt: t.toISOString(),
      stockApplied: status !== "Cancelled",
      history,
    };
  });
  const old = orders.find(
    (o) =>
      dayIndex(o.createdAt) >= 2 &&
      dayIndex(o.createdAt) <= 3 &&
      o.status !== "Cancelled",
  );
  if (old) {
    old.status = "Pending";
    old.history = [old.history[0]];
  }
  orders.reverse();
  return { settings: defaultSettings(), products, orders, isDemo: true };
}

/* ---------- load / save ---------- */
function normalize(s) {
  s.settings = Object.assign(defaultSettings(), s.settings || {});
  s.products = (s.products || []).map((p) =>
    Object.assign(
      {
        keys: [],
        freeDelivery: false,
        stock: 0,
        maxStock: Math.max(40, p.stock || 0),
      },
      p,
    ),
  );
  s.orders = (s.orders || []).map((o) =>
    Object.assign(
      {
        qty: 1,
        delivery: 0,
        trx: "",
        sender: "",
        note: "",
        stockApplied: o.status !== "Cancelled",
        history: [
          {
            status: o.status || "Pending",
            at: o.createdAt || new Date().toISOString(),
          },
        ],
      },
      o,
    ),
  );
  s.isDemo = !!s.isDemo;
  return s;
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) return normalize(JSON.parse(raw));
  } catch (e) {}
  return makeDemo();
}

function saveState() {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(state));
  } catch (e) {}
}

state = loadState();

/* ---------- lookups ---------- */
const getProduct = (sku) => state.products.find((p) => p.sku === sku);
const getOrder = (id) => state.orders.find((o) => o.id === id);
const isLive = (o) => o.status !== "Cancelled";

function deliveryFee(p, area) {
  if (!p || p.freeDelivery) return 0;
  return (
    Number(
      area === "dhaka" ? state.settings.dhakaFee : state.settings.outsideFee,
    ) || 0
  );
}

function orderTotal(p, qty, area) {
  return (p ? p.price * qty : 0) + deliveryFee(p, area);
}

function nextOrderId() {
  const nums = state.orders
    .map((o) => parseInt(String(o.id).replace(/\D/g, ""), 10))
    .filter(Number.isFinite);
  return "#BNJ-" + ((nums.length ? Math.max.apply(null, nums) : 1000) + 1);
}

/* ---------- mutations ---------- */
function addOrder(d) {
  const p = getProduct(d.sku);
  const qty = Math.max(1, Number(d.qty) || 1);
  const fee = deliveryFee(p, d.area);
  const now = new Date().toISOString();
  const o = {
    id: nextOrderId(),
    customer: d.customer,
    phone: normPhone(d.phone),
    address: d.address,
    area: d.area,
    sku: d.sku,
    qty,
    payment: d.payment,
    trx: d.trx || "",
    sender: normPhone(d.sender || ""),
    note: d.note || "",
    delivery: fee,
    amount: (p ? p.price * qty : 0) + fee,
    status: "Pending",
    createdAt: now,
    stockApplied: false,
    history: [{ status: "Pending", at: now }],
  };
  if (p) {
    p.stock = Math.max(0, p.stock - qty);
    o.stockApplied = true;
  }
  state.orders.unshift(o);
  saveState();
  return o;
}

function setOrderStatus(id, status) {
  const o = getOrder(id);
  if (!o || o.status === status) return;
  const p = getProduct(o.sku);
  if (status === "Cancelled" && o.stockApplied && p) {
    p.stock += o.qty;
    o.stockApplied = false;
  } else if (
    o.status === "Cancelled" &&
    status !== "Cancelled" &&
    !o.stockApplied &&
    p
  ) {
    p.stock = Math.max(0, p.stock - o.qty);
    o.stockApplied = true;
  }
  o.status = status;
  o.history = (o.history || []).concat({
    status,
    at: new Date().toISOString(),
  });
  saveState();
}

function removeOrder(id) {
  const i = state.orders.findIndex((o) => o.id === id);
  if (i < 0) return;
  const o = state.orders[i];
  const p = getProduct(o.sku);
  if (o.stockApplied && p) p.stock += o.qty;
  state.orders.splice(i, 1);
  saveState();
}

function loadDemo() {
  state = makeDemo();
  saveState();
}

function clearAll() {
  state = normalize({
    settings: state.settings,
    products: state.products,
    orders: [],
    isDemo: false,
  });
  saveState();
}

function exportJSON() {
  return JSON.stringify(
    {
      app: "bonoj-admin",
      version: 2,
      exportedAt: new Date().toISOString(),
      state,
    },
    null,
    2,
  );
}

function importJSON(text) {
  const j = JSON.parse(text);
  const s = j.state || j;
  if (!Array.isArray(s.orders) || !Array.isArray(s.products))
    throw new Error("Invalid backup file");
  state = normalize(s);
  saveState();
}

/* ---------- statistics ---------- */
function salesSeries(days) {
  const out = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = startOfDay(new Date());
    d.setDate(d.getDate() - i);
    out.push({ date: d, amount: 0, count: 0 });
  }
  state.orders.filter(isLive).forEach((o) => {
    const i = dayIndex(o.createdAt);
    if (i >= 0 && i < days) {
      const row = out[days - 1 - i];
      row.amount += o.amount;
      row.count++;
    }
  });
  return out;
}

/* from..to are day indexes (0 = today), inclusive */
function periodStats(from, to) {
  const list = state.orders.filter((o) => {
    const i = dayIndex(o.createdAt);
    return i >= from && i <= to;
  });
  return {
    orders: list.filter(isLive).length,
    delivered: list
      .filter((o) => o.status === "Delivered")
      .reduce((s, o) => s + o.amount, 0),
  };
}

function soldBySku() {
  const m = {};
  state.orders
    .filter(isLive)
    .forEach((o) => (m[o.sku] = (m[o.sku] || 0) + o.qty));
  return m;
}

function paymentCounts() {
  const c = { COD: 0, bKash: 0, Nagad: 0 };
  state.orders.filter(isLive).forEach((o) => {
    if (c[o.payment] != null) c[o.payment]++;
  });
  return c;
}

function customerList() {
  const map = new Map();
  state.orders.forEach((o) => {
    const c = map.get(o.phone) || {
      name: o.customer,
      phone: o.phone,
      address: o.address,
      count: 0,
      spent: 0,
      last: o.createdAt,
    };
    if (isLive(o)) {
      c.count++;
      c.spent += o.amount;
    }
    if (new Date(o.createdAt) >= new Date(c.last)) {
      c.last = o.createdAt;
      c.name = o.customer;
      c.address = o.address;
    }
    map.set(o.phone, c);
  });
  return Array.from(map.values())
    .filter((c) => c.count > 0)
    .sort((a, b) => new Date(b.last) - new Date(a.last));
}

const lowStockList = () =>
  state.products.filter((p) => p.stock <= state.settings.lowStock);
const pendingOldList = () =>
  state.orders.filter(
    (o) => o.status === "Pending" && Date.now() - new Date(o.createdAt) > DAY,
  );
