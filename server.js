require("dotenv").config();
const express = require("express");
const session = require("express-session");
const Razorpay = require("razorpay");
const Database = require("better-sqlite3");
const crypto = require("crypto");
const path = require("path");

const app = express();
const db = new Database("payments.db");
db.pragma("journal_mode=WAL");
db.exec("CREATE TABLE IF NOT EXISTS payments (id INTEGER PRIMARY KEY, order_id TEXT UNIQUE, payment_id TEXT, name TEXT, reference TEXT, amount INTEGER, status TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP)");

app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(session({
  secret: process.env.SESSION_SECRET || "change-this-before-deploying",
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" }
}));
app.use(express.static(path.join(__dirname, "public")));

const admin = (req, res, next) => req.session.admin ? next() : res.status(401).json({ error: "Admin login required" });

function razorpayClient() {
  const id = process.env.RAZORPAY_KEY_ID || "";
  const secret = process.env.RAZORPAY_KEY_SECRET || "";
  if (!id || !secret || id.includes("replace") || secret.includes("replace")) {
    throw new Error("Configure Razorpay keys in the hosting environment");
  }
  return new Razorpay({ key_id: id, key_secret: secret });
}

app.get("/api/config", (req, res) => res.json({
  keyId: process.env.RAZORPAY_KEY_ID || "",
  email: process.env.BUSINESS_EMAIL || "",
  phone: process.env.BUSINESS_PHONE || ""
}));

app.post("/api/login", (req, res) => {
  const supplied = Buffer.from(String(req.body.password || ""));
  const expected = Buffer.from(process.env.ADMIN_PASSWORD || "");
  if (!expected.length || supplied.length !== expected.length || !crypto.timingSafeEqual(supplied, expected)) {
    return res.status(401).json({ error: "Invalid admin password" });
  }
  req.session.admin = true;
  res.json({ ok: true });
});
app.post("/api/logout", (req, res) => req.session.destroy(() => res.json({ ok: true })));
app.get("/api/admin/payments", admin, (req, res) => {
  res.json(db.prepare("SELECT * FROM payments ORDER BY id DESC LIMIT 500").all());
});

app.post("/api/create-order", async (req, res) => {
  try {
    const name = String(req.body.name || "").trim().slice(0, 100);
    const reference = String(req.body.reference || "").trim().slice(0, 100);
    const rupees = Number(req.body.amount);
    if (!name || !Number.isFinite(rupees) || rupees < 1 || rupees > 500000) {
      return res.status(400).json({ error: "Enter customer name and amount from ₹1 to ₹5,00,000" });
    }
    const amount = Math.round(rupees * 100);
    const order = await razorpayClient().orders.create({
      amount, currency: "INR", receipt: ("KI" + Date.now()).slice(0, 40),
      notes: { customer_name: name, reference_id: reference }
    });
    db.prepare("INSERT INTO payments (order_id, name, reference, amount, status) VALUES (?, ?, ?, ?, ?)")
      .run(order.id, name, reference, amount, "created");
    res.json({ orderId: order.id, amount, currency: "INR", keyId: process.env.RAZORPAY_KEY_ID });
  } catch (error) {
    res.status(500).json({ error: error.message || "Unable to create order" });
  }
});

app.post("/api/verify-payment", (req, res) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature || !process.env.RAZORPAY_KEY_SECRET) {
      return res.status(400).json({ error: "Missing payment verification details" });
    }
    const expected = crypto.createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
      .update(razorpay_order_id + "|" + razorpay_payment_id).digest("hex");
    const a = Buffer.from(expected);
    const b = Buffer.from(String(razorpay_signature));
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return res.status(400).json({ error: "Signature verification failed" });
    }
    db.prepare("UPDATE payments SET payment_id = ?, status = 'signature_verified' WHERE order_id = ?")
      .run(razorpay_payment_id, razorpay_order_id);
    res.json({ ok: true });
  } catch (error) {
    res.status(500).json({ error: "Verification failed" });
  }
});

const port = process.env.PORT || 3000;
app.listen(port, "0.0.0.0", () => console.log("KRISHNA INFOTECH listening on port " + port));
