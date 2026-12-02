require("dotenv").config();

const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const { createProxyMiddleware } = require("http-proxy-middleware");

const app = express();

app.use(cors());
app.use(helmet());

app.get("/health", (req, res) => {
  res.status(200).json({
    service: "api-gateway",
    status: "OK"
  });
});

const buildProxy = (pathPrefix, targetBaseUrl, serviceName) =>
  createProxyMiddleware({
    target: `${targetBaseUrl}${pathPrefix}`,
    changeOrigin: true,
    proxyTimeout: 15000,
    timeout: 15000,
    on: {
      error: (err, req, res) => {
        console.error(`Gateway proxy error (${serviceName}):`, err.message);
        if (!res.headersSent) {
          res.status(502).json({
            message: `${serviceName} is temporarily unavailable`
          });
        }
      }
    }
  });

app.use(
  "/api/auth",
  buildProxy(
    "/api/auth",
    process.env.AUTH_SERVICE_URL || "http://auth-service:5001",
    "Auth service"
  )
);

app.use(
  "/api/events",
  buildProxy(
    "/api/events",
    process.env.EVENT_SERVICE_URL || "http://event-service:5002",
    "Event service"
  )
);

app.use(
  "/api/seats",
  buildProxy(
    "/api/seats",
    process.env.SEAT_SERVICE_URL || "http://seat-service:5003",
    "Seat service"
  )
);

app.use(
  "/api/bookings",
  buildProxy(
    "/api/bookings",
    process.env.BOOKING_SERVICE_URL || "http://booking-service:5004",
    "Booking service"
  )
);

app.use(
  "/api/payments",
  buildProxy(
    "/api/payments",
    process.env.PAYMENT_SERVICE_URL || "http://payment-service:5005",
    "Payment service"
  )
);

app.use(
  "/api/notifications",
  buildProxy(
    "/api/notifications",
    process.env.NOTIFICATION_SERVICE_URL || "http://notification-service:5006",
    "Notification service"
  )
);

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`API Gateway running on port ${PORT}`);
});
