# StockEase — Fleet-inspired Web Edition

A mobile-friendly web adaptation of the workflow found in the supplied Fleet-VC project, retaining StockEase's light visual style.

## Included workflows

- Dashboard: sales totals, order counts, units sold, sales overview and low-stock alerts.
- Point of Sale: product search, cart quantity controls, stock validation, checkout and payment method selection (Cash, QRIS, Card).
- Inventory: add/edit/delete products, stock adjustments, search, low/out-of-stock filters and sorting.
- Transactions: date/payment filters, transaction search, sales summary and itemized receipt details.
- CSV export of transaction line items.
- Account/store settings: profile/store name, display currency and low-stock threshold.

## Run locally

Requirements: Node.js 18+ and npm.

```bash
npm install
npm run dev
```

Open the local URL printed by Vite (usually http://localhost:5173).

To create a production build:

```bash
npm run build
npm run preview
```

## Important prototype limitations

- This is a browser-based web adaptation, not the original Expo/React Native app.
- Data and settings are stored in the current browser's localStorage. They persist across reloads in that browser, but are not synced between devices and can be cleared with browser data.
- There is no server database, real user authentication, multi-user access, real payment gateway, or Fleet-VC-style offline sync queue/backend API.
- Cash, QRIS and Card are recorded as payment-method labels only. No money is actually charged.
- USD display uses a fixed illustrative conversion rate (IDR 16,000 per USD), not a live exchange rate.
- The demo begins with sample products. Resetting browser storage or using a different browser starts a separate local dataset.

For a production system, connect a backend/database, secure authentication, role-based access, and a real payment provider before using it for business transactions.
