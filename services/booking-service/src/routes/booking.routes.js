
const express = require("express");

const {
  createBooking,
  getMyBookings,
  getBookingById,
  verifyTicket
} = require("../controllers/booking.controller");

const {
  protect,
  adminOnly
} = require("../middleware/auth.middleware");

const router = express.Router();

// Verify scanned QR ticket (Admin only)
router.post(
  "/verify-ticket",
  protect,
  adminOnly,
  verifyTicket
);

// Create booking
router.post("/", protect, createBooking);

// Get logged-in user's bookings
router.get("/my", protect, getMyBookings);

// Get booking by ID
router.get("/:id", protect, getBookingById);

module.exports = router;
