const mongoose = require("mongoose");
const Payment = require("../models/payment.model");

const processPayment = async (data) => {
  const { bookingId, userId, totalAmount } = data;

  if (!bookingId || !userId || !Number.isFinite(Number(totalAmount)) || Number(totalAmount) < 0) {
    throw new Error(`Invalid payment payload for booking ${bookingId}`);
  }

  // Idempotency guard: prevent duplicate payment processing on RabbitMQ redelivery
  const existingPayment = await Payment.findOne({ bookingId: String(bookingId) });
  if (existingPayment) {
    console.log(`Payment already processed for booking ${bookingId}: ${existingPayment.status}`);
    return existingPayment;
  }

  console.log(`Processing payment for booking ${bookingId}`);

  // Simulate payment processing (80% success rate by default)
  const forcedResult = process.env.PAYMENT_FORCE_RESULT;
  const paymentSuccessful =
    forcedResult === "SUCCESS"
      ? true
      : forcedResult === "FAILED"
        ? false
        : Math.random() > 0.2;

  console.log(`💰 Payment result: ${paymentSuccessful ? "SUCCESS" : "FAILED"}`);

  try {
    const payment = await Payment.create({
      bookingId: String(bookingId),
      userId: String(userId),
      amount: Number(totalAmount),
      status: paymentSuccessful ? "SUCCESS" : "FAILED",
      transactionId: paymentSuccessful
        ? `TXN-${Date.now()}-${Math.floor(Math.random() * 10000)}`
        : null
    });

    console.log(`✅ Payment saved: ${payment.status}`);
    return payment;
  } catch (error) {
    if (error.code === 11000) {
      const duplicate = await Payment.findOne({ bookingId: String(bookingId) });
      if (duplicate) return duplicate;
    }
    throw error;
  }
};

const getPayments = async (req, res) => {
  try {
    const payments = await Payment.find().sort({ createdAt: -1 });
    res.status(200).json({
      count: payments.length,
      payments
    });
  } catch (error) {
    console.error("Get payments error:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

const getMyPayments = async (req, res) => {
  try {
    const payments = await Payment.find({ userId: String(req.user.userId) }).sort({
      createdAt: -1
    });
    res.status(200).json({
      count: payments.length,
      payments
    });
  } catch (error) {
    console.error("Get my payments error:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

const getPaymentById = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: "Invalid payment ID" });
    }

    const payment = await Payment.findById(req.params.id);
    if (!payment) {
      return res.status(404).json({ message: "Payment not found" });
    }
    if (payment.userId !== String(req.user.userId) && req.user.role !== "ADMIN") {
      return res.status(403).json({ message: "Access denied" });
    }
    res.status(200).json({ payment });
  } catch (error) {
    console.error("Get payment by id error:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

const getPaymentByBookingId = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.bookingId)) {
      return res.status(400).json({ message: "Invalid booking ID" });
    }

    const payment = await Payment.findOne({ bookingId: req.params.bookingId });
    if (!payment) {
      return res.status(404).json({ message: "Payment not found for this booking" });
    }
    if (payment.userId !== String(req.user.userId) && req.user.role !== "ADMIN") {
      return res.status(403).json({ message: "Access denied" });
    }
    res.status(200).json({ payment });
  } catch (error) {
    console.error("Get payment by booking id error:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

module.exports = {
  processPayment,
  getPayments,
  getMyPayments,
  getPaymentById,
  getPaymentByBookingId
};
