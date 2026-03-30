import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import ccxt from "ccxt";
import cors from "cors";
import admin from "firebase-admin";
import firebaseConfig from "./firebase-applet-config.json";
import Stripe from "stripe";
import cron from "node-cron";
import { Resend } from "resend";
import { Sorcerer } from "./src/lib/sorcerer";
import dotenv from "dotenv";

dotenv.config();

// Initialize Firebase Admin
if (!admin.apps.length) {
  admin.initializeApp({
    projectId: firebaseConfig.projectId,
  });
}

const db = admin.firestore();
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || "");
const resend = new Resend(process.env.RESEND_API_KEY || "");

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(cors());

  // Stripe Webhook needs raw body
  app.post("/api/webhook/stripe", express.raw({ type: "application/json" }), async (req, res) => {
    const sig = req.headers["stripe-signature"];
    let event;

    try {
      event = stripe.webhooks.constructEvent(
        req.body,
        sig as string,
        process.env.STRIPE_WEBHOOK_SECRET || ""
      );
    } catch (err: any) {
      console.error(`Webhook Error: ${err.message}`);
      return res.status(400).send(`Webhook Error: ${err.message}`);
    }

    if (event.type === "checkout.session.completed") {
      const session = event.data.object as Stripe.Checkout.Session;
      const userEmail = session.customer_details?.email;
      const userId = session.client_reference_id;

      if (userId) {
        console.log(`User ${userId} (${userEmail}) subscribed to Pro!`);
        await db.collection("users").doc(userId).set({
          subscriptionStatus: "pro",
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        }, { merge: true });
      }
    }

    res.json({ received: true });
  });

  app.use(express.json());

  const exchange = new ccxt.binance({ enableRateLimit: true });

  // API Routes
  app.get("/api/ohlcv", async (req, res) => {
    try {
      const { symbol = 'BTC/USDT', timeframe = '1h', limit = 100 } = req.query;
      const ohlcv = await exchange.fetchOHLCV(symbol as string, timeframe as string, undefined, Number(limit));
      const formatted = ohlcv.map(candle => ({
        time: (candle[0] as number) / 1000,
        open: candle[1] as number,
        high: candle[2] as number,
        low: candle[3] as number,
        close: candle[4] as number,
        volume: candle[5] as number,
      }));
      res.json(formatted);
    } catch (error: any) {
      console.error("Error fetching OHLCV history:", error.message);
      res.status(500).json({ error: error.message || "Failed to fetch OHLCV history" });
    }
  });

  app.post("/api/create-checkout-session", async (req, res) => {
    try {
      const { userId, userEmail } = req.body;
      if (!userId) return res.status(400).json({ error: "Missing userId" });

      const session = await stripe.checkout.sessions.create({
        payment_method_types: ["card"],
        line_items: [
          {
            price: process.env.PRO_PRICE_ID,
            quantity: 1,
          },
        ],
        mode: "subscription",
        success_url: `${process.env.APP_URL || "http://localhost:3000"}/?success=true`,
        cancel_url: `${process.env.APP_URL || "http://localhost:3000"}/?canceled=true`,
        client_reference_id: userId,
        customer_email: userEmail,
      });

      res.json({ url: session.url });
    } catch (error: any) {
      console.error("Stripe session error:", error.message);
      res.status(500).json({ error: error.message });
    }
  });

  // Automated Newsletter Cron Job (Daily at 09:00 UTC)
  cron.schedule("0 9 * * *", async () => {
    console.log("Running Daily Newsletter Job...");
    const symbols = ["BTC/USDT", "ETH/USDT", "SOL/USDT", "XAU/USDT", "SPX/USDT"];
    
    try {
      // 1. Fetch active Pro subscribers
      const subscribersSnapshot = await db.collection("users").where("subscriptionStatus", "==", "pro").get();
      const subscribers = subscribersSnapshot.docs.map(doc => doc.data().email).filter(Boolean);

      if (subscribers.length === 0) {
        console.log("No Pro subscribers found. Skipping newsletter.");
        return;
      }

      // 2. Generate analysis for each symbol
      let newsletterContent = `<h1>The Sorcerer's Daily Insights</h1><p>Here is your daily market intelligence report.</p>`;

      for (const symbol of symbols) {
        try {
          const ohlcv = await exchange.fetchOHLCV(symbol, "1d", undefined, 50);
          const history = ohlcv.map(c => ({ time: c[0] as number / 1000, open: c[1] as number, high: c[2] as number, low: c[3] as number, close: c[4] as number, volume: c[5] as number }));
          
          const core = Sorcerer.analyzeCore(history, symbol);
          const intel = await Sorcerer.fetchIntelligence(symbol, core);

          newsletterContent += `
            <div style="margin-bottom: 30px; border-bottom: 1px solid #eee; padding-bottom: 20px;">
              <h2>${symbol} - ${core.action} (${(core.confidence * 100).toFixed(0)}% Confidence)</h2>
              <p><strong>Sorcerer's Reasoning:</strong> ${intel.reasoning}</p>
              <p><strong>Sentiment Score:</strong> ${intel.sentiment.score.toFixed(2)}</p>
              <p><strong>Macro Correlation:</strong> ${intel.macroCorrelation.score.toFixed(2)}</p>
            </div>
          `;
        } catch (err) {
          console.error(`Failed to analyze ${symbol} for newsletter:`, err);
        }
      }

      newsletterContent += `<p>Stay sharp. The market never sleeps.</p><p><em>- The Sorcerer</em></p>`;

      // 3. Send emails
      await resend.emails.send({
        from: "Sorcerer <newsletter@btmab-oracle.com>",
        to: subscribers,
        subject: "The Sorcerer's Daily Reasoning - Pro Insights",
        html: newsletterContent,
      });

      console.log(`Newsletter sent to ${subscribers.length} Pro subscribers.`);
    } catch (error) {
      console.error("Newsletter job failed:", error);
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
