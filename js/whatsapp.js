/* Reads the order message that the website sends to WhatsApp and turns it into form values. No DOM code. */
const WA_LABELS = [
  ["sender", ["সেন্ডার", "sender"]],
  ["trx", ["trxid", "trx id", "ট্রানজ্যাকশন", "transaction"]],
  ["total", ["মোট", "total"]],
  ["pack", ["প্যাকেজ", "package", "পণ্য", "item"]],
  ["area", ["এলাকা", "area"]],
  ["address", ["ঠিকানা", "address"]],
  ["pay", ["পেমেন্ট", "payment"]],
  ["phone", ["মোবাইল", "ফোন", "phone", "mobile"]],
  ["name", ["নাম", "name"]],
];

function matchProduct(text, products, total) {
  const t = bnToEn(text).toLowerCase();
  for (const p of products) {
    for (const k of p.keys || []) {
      const key = bnToEn(k)
        .toLowerCase()
        .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      if (new RegExp("(^|[^\\d])" + key + "([^\\d]|$)").test(t)) return p.sku;
    }
  }
  for (const p of products) {
    if (
      t.includes(bnToEn(p.nameBn).toLowerCase()) ||
      t.includes(String(p.nameEn).toLowerCase())
    )
      return p.sku;
  }
  if (total) {
    const c = products.filter(
      (p) =>
        p.price === total || p.price + 60 === total || p.price + 120 === total,
    );
    if (c.length === 1) return c[0].sku;
  }
  return "";
}

function parseWhatsAppOrder(text, products) {
  const lines = String(text || "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const used = new Set();
  const f = {};
  WA_LABELS.forEach(([key, labels]) => {
    lines.forEach((ln, i) => {
      if (f[key] !== undefined || used.has(i)) return;
      const m = ln.match(/^([^:：]{1,30})[:：]\s*(.*)$/);
      if (!m) return;
      const lab = m[1].trim().toLowerCase();
      if (labels.some((l) => lab.includes(l))) {
        f[key] = m[2].trim();
        used.add(i);
      }
    });
  });
  const clean = (v) => (v && v !== "-" ? v : "");
  const totalM = bnToEn(f.total || "")
    .replace(/,/g, "")
    .match(/\d+(\.\d+)?/);
  const total = totalM ? Math.round(Number(totalM[0])) : 0;
  const packText = f.pack || "";
  const qtyM = bnToEn(packText).match(/[×x]\s*(\d{1,2})\b/i);
  let payment = "";
  if (f.pay)
    payment = /bkash|বিকাশ/i.test(f.pay)
      ? "bKash"
      : /nagad|নগদ/i.test(f.pay)
        ? "Nagad"
        : /cod|ক্যাশ|cash/i.test(f.pay)
          ? "COD"
          : "";
  const out = {
    customer: clean(f.name),
    phone: normPhone(f.phone || ""),
    address: clean(f.address),
    area: f.area ? (/বাইরে|outside/i.test(f.area) ? "outside" : "dhaka") : "",
    payment,
    sender: normPhone(clean(f.sender)),
    trx: clean(f.trx),
    sku: matchProduct(packText, products || [], total),
    qty: qtyM ? Math.max(1, Number(qtyM[1])) : 1,
    total,
  };
  out.found = [
    out.customer,
    out.phone,
    out.address,
    out.sku,
    out.payment,
  ].filter(Boolean).length;
  out.ok = out.found >= 3;
  return out;
}

function waLink(phone, text) {
  return (
    "https://wa.me/88" +
    normPhone(phone) +
    (text ? "?text=" + encodeURIComponent(text) : "")
  );
}
