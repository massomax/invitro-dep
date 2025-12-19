const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
require("dotenv").config();

const authRoutes = require("./routes/authRoutes");
const warehouseRoutes = require("./routes/warehouseRoutes");
const productRoutes = require("./routes/productRoutes");
const orderRoutes = require("./routes/orderRoutes");
const reportRoutes = require("./routes/reportRoutes");
const logRoutes = require("./routes/logRoutes");
const { startBot, stopBot } = require("./bot");

const botInstance = startBot();
const app = express();
app.use(express.json());
app.use((req, res, next) => {
  // Разрешаем любой Origin
  res.header("Access-Control-Allow-Origin", "*");
  // Разрешаем любые методы
  res.header(
    "Access-Control-Allow-Methods",
    "GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS"
  );
  // Разрешаем любые заголовки
  res.header("Access-Control-Allow-Headers", "*");

  // Если это preflight-запрос — сразу высылаем HTTP 200
  if (req.method === "OPTIONS") {
    return res.sendStatus(200);
  }

  next();
});
app.options("*", cors());

mongoose
  .connect(process.env.MONGO_URI || "mongodb://localhost:27017/whinv", {})
  .then(() => console.log("MongoDB connected"))
  .catch((err) => console.log(err));

// Простая проверка статуса для healthcheck
app.get("/health", (req, res) => res.status(200).send("ok"));

app.use("/auth", authRoutes);
app.use("/api/warehouses", warehouseRoutes);
app.use("/api/products", productRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/reports", reportRoutes);
app.use("/api/logs", logRoutes);

const PORT = process.env.PORT || 5000;
const server = app.listen(PORT, () =>
  console.log(`Сервер запущен на порту ${PORT}`)
);

// Graceful shutdown + readiness endpoint
app.get("/ready", (req, res) => {
  const state = mongoose.connection.readyState;
  if (state === 1) return res.status(200).send("ready");
  return res.status(503).send("not ready");
});

async function shutdown() {
  console.log("Shutdown initiated");
  try {
    if (stopBot) await stopBot();
  } catch (err) {
    console.warn("Error while stopping bot", err);
  }

  try {
    await mongoose.disconnect();
    console.log("MongoDB disconnected");
  } catch (err) {
    console.warn("Error while disconnecting Mongo", err);
  }

  server.close(() => {
    console.log("HTTP server closed");
    process.exit(0);
  });

  setTimeout(() => {
    console.error("Forcing shutdown");
    process.exit(1);
  }, 10000);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
