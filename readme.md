# 🌿 Bonoj Admin Dashboard

A lightweight, responsive, and bilingual (Bangla & English) e-commerce admin dashboard built for Bonoj (বুনো অর্গানিক চুই ঝাল) to manage orders, inventory, customers, and daily sales analytics.

## ✨ Key Features

📊 Business Overview & Analytics: Real-time KPI cards, 7-day & 30-day interactive sales bar charts, and payment method breakdowns (COD, bKash, Nagad).

📦 Order Management: Create, filter, search, and update order statuses (Pending, Shipped, Delivered, Cancelled) with an interactive detail drawer and CSV export.

💬 WhatsApp Order Parser: Paste incoming customer order messages directly from WhatsApp to auto-fill the order form in one click.

🌱 Product & Stock Control: Inline editing for pricing, stock levels, low-stock alerts, and free delivery toggles.

👥 Customer Directory: Automatically builds a customer list from orders with one-click Call and WhatsApp contact actions.

🌐 Bilingual & Theme Support: Instant toggle between বাংলা (BN) and English (EN), plus Light & Dark mode support.

💾 Offline-First Storage & Backup: Uses localStorage for instant persistence with JSON backup/restore functionality.

# 📁 Project Structure

```text

class3_Task2/
├── css/
│   ├── variables.css    # Design tokens, color themes (light/dark), and typography
│   ├── layouts.css      # App shell, responsive sidebar, topbar, and grid layouts
│   └── components.css   # Reusable UI components (cards, tables, charts, modals, drawer)
├── js/
│   ├── data.js          # State management, localStorage persistence, and demo seed data
│   ├── i18n.js          # Bangla (bn) and English (en) localization dictionary
│   ├── whatsapp.js      # WhatsApp message parser and quick-reply link generator
│   ├── render.js        # Dynamic DOM rendering for views, charts, tables, and drawers
│   └── app.js           # Event listeners, routing, modal controls, and app initialization
├── index.html           # Main single-page dashboard layout and SVG icon sprite
└── README.md            # Project documentation

```

# 🚀 Getting Started

No build tools or dependencies are required.

Clone or download the project folder.

Open index.html directly in any modern web browser (or serve it with VS Code Live Server).

Use the Demo Data banner or go to Settings to clear demo records and start adding live orders.

🛠️ Tech Stack

HTML5 (Semantic markup & inline SVG sprite)

CSS3 (Custom properties, CSS Grid, Flexbox, responsive media queries)

Vanilla JavaScript (ES6+) (Modular architecture & localStorage API)
