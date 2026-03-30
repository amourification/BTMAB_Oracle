# 🧙‍♀️ BTMAB Oracle: The Wicked Trading Sorcerer

> Modular Oracle Design (Technical, Temporal, Esoteric, Macro) for BTC.

![GHBanner](https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6)

**BTMAB Oracle** is a sophisticated market intelligence system that blends traditional technical analysis with temporal, esoteric, and macroeconomic data points to provide deep insights into the Bitcoin (BTC) market.

---

## 🔮 Core Features

- **Modular Oracle Architecture**: Insights derived from Technical, Sentiment, Macro, and Esoteric models.
- **BTC Intelligence**: Deep-dive analysis specifically tuned for Bitcoin market dynamics.
- **Automated Newsletters**: Pro subscribers receive daily market reasoning via [Resend](https://resend.com/).
- **Financial Integration**: Full [Stripe](https://stripe.com/) subscription management and webhook processing.
- **Real-time Visualization**: Interactive charts powered by [Lightweight Charts](https://github.com/tradingview/lightweight-charts) and [Recharts](https://recharts.org/).
- **AI-Powered Reasoning**: Utilizes [Google Gemini](https://ai.google.dev/) for interpreting complex multi-dimensional data sets.

## 🚀 Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) (v18+ recommended)
- [Firebase project](https://console.firebase.google.com/) for data storage.
- [Google Gemini API Key](https://ai.google.dev/).
- [Stripe Account](https://stripe.com/) for subscription handling.
- [Resend API Key](https://resend.com/) for email delivery.

### Installation

1. **Clone the repository:**

   ```bash
   git clone https://github.com/YOUR_USERNAME/btmab-oracle.git
   cd btmab-oracle
   ```

2. **Install dependencies:**

   ```bash
   npm install
   ```

3. **Configure Environment Variables:**

   Create a `.env` file based on `.env.example`:

   ```bash
   cp .env.example .env
   ```
   Fill in the following variables:
   - `GEMINI_API_KEY`: Your Google Gemini API key.
   - `STRIPE_SECRET_KEY` & `STRIPE_WEBHOOK_SECRET`: For payment processing.
   - `RESEND_API_KEY`: For sending intelligence reports.
   - `APP_URL`: Your hosted application URL.

4. **Firebase Setup:**

   - Update `firebase-applet-config.json` with your project's credentials.
   - Apply Firestore rules:

     ```bash
     firebase deploy --only firestore:rules
     ```

### Running the App

- **Development:**

  ```bash
  npm run dev
  ```
- **Production Build:**

  ```bash
  npm run build
  npm start
  ```

## 🛠 Tech Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS 4, Motion (formerly Framer Motion).
- **Backend**: Express, Firebase Admin SDK, Node-Cron, CCXT (Binance).
- **AI/ML**: Google Generative AI (Gemini).
- **Data & APIs**: CCXT (Exchanges), Suncalc (Temporal Data), Stripe (Payments), Resend (Email).

## 📄 License

This project is licensed under the [MIT License](LICENSE).

---

*Disclaimer: This tool is for educational and informational purposes only. Trading involves risk. Always do your own research.*
