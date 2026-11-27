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

class3_Task2/
├── index.html # Dashboard layout, views, and new-order modal
├── css/
│ ├── variables.css # Light/Dark theme tokens, typography, and base styles
│ ├── layout.css # Sidebar, topbar, responsive breakpoints, and page shell
│ └── components.css # Stats cards, chart, tables, badges, forms, and modals
├── js/
│ ├── data.js # Store data, default items, and localStorage state helpers
│ ├── i18n.js # Bangla and English dictionaries and number/BDT formatters
│ ├── render.js # DOM rendering for metrics, chart, stock, orders, and customers
│ └── app.js # View navigation, search, filters, theme, language, and modals
└── README.md # Project documentation

# 🚀 Getting Started

No build tools or dependencies are required.

Clone or download the project folder.

Open index.html directly in any modern web browser (or serve it with VS Code Live Server).

Use the Demo Data banner or go to Settings to clear demo records and start adding live orders.

🛠️ Tech Stack

HTML5 (Semantic markup & inline SVG sprite)

CSS3 (Custom properties, CSS Grid, Flexbox, responsive media queries)

Vanilla JavaScript (ES6+) (Modular architecture & localStorage API)
