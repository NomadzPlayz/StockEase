# StockEase — Inventory Management & Point of Sale

StockEase is a mobile-friendly, web-based inventory management and point-of-sale application designed to help small businesses manage products, monitor stock levels, process sales, and track transactions through a clean and intuitive interface.

## Features

- **Dashboard:** View sales totals, order counts, units sold, sales overview, and low-stock alerts.
- **Point of Sale:** Search products, manage cart quantities, validate stock availability, process checkout, and select payment methods (Cash, QRIS, Card).
- **Inventory Management:** Add, edit, and delete products; adjust stock; search inventory; filter low-stock and out-of-stock products; and sort products.
- **Transaction Management:** View transaction history, filter by date and payment method, search transactions, review sales summaries, and view itemized receipts.
- **CSV Export:** Export transaction line items for external reporting and record-keeping.
- **Account & Store Settings:** Manage profile information, store name, display currency, and low-stock threshold.

## Technologies

- HTML
- CSS
- JavaScript
- Vite
- Supabase

## Run Locally

**Requirements:** Node.js 18+ and npm.

1. Clone the repository.
2. Install dependencies:

```bash
npm install
```

3. Start the development server:

```bash
npm run dev
```

4. Open the local URL provided by Vite, usually `http://localhost:5173`.

### Production Build

To create and preview a production build:

```bash
npm run build
npm run preview
```

## Configuration

StockEase uses Supabase for database connectivity and application data management.

Configure your Supabase project credentials using the appropriate environment variables before running the application.

Never commit private credentials, service-role keys, or other sensitive configuration values to the repository.

## Notes & Limitations

- StockEase is a browser-based web application.
- Displayed USD values use a fixed illustrative conversion rate of IDR 16,000 per USD, rather than a live exchange rate.
- Cash, QRIS, and Card are recorded as payment-method labels; no actual payment is processed through a payment gateway.
- A production deployment requires appropriate Supabase authentication, database security policies, and configuration.
