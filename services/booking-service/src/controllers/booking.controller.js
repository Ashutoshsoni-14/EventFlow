const Booking = require("../models/booking.model");
const axios = require("axios");
const mongoose = require("mongoose");

const { publishMessage } = require("../config/rabbitmq");

const EVENT_SERVICE_URL =
  process.env.EVENT_SERVICE_URL || "http://event-service:5002";
const SEAT_SERVICE_URL =
  process.env.SEAT_SERVICE_URL || "http://seat-service:5003";

const createBooking = async (req, res) => {
  try {
    const { eventId, seatIds, totalAmount } = req.body;

    if (
      !eventId ||
      !mongoose.Types.ObjectId.isValid(eventId) ||
      !Array.isArray(seatIds) ||
      seatIds.length === 0
    ) {
      return res.status(400).json({
        message: "Valid eventId and a non-empty seatIds array are required"
      });
    }

    const uniqueSeatIds = [...new Set(seatIds.map(String))];
    if (uniqueSeatIds.some((id) => !mongoose.Types.ObjectId.isValid(id))) {
      return res.status(400).json({
        message: "One or more seatIds are invalid"
      });
    }

    // 1. Fetch authoritative event pricing & status from event-service
    let event;
    try {
      const eventResponse = await axios.get(
        `${EVENT_SERVICE_URL}/api/events/${eventId}`,
        { timeout: 5000 }
      );
      event = eventResponse.data?.event || eventResponse.data;
    } catch (error) {
      return res.status(error.response?.status || 502).json({
        message:
          error.response?.data?.message || "Unable to verify event details"
      });
    }

    if (!event) {
      return res.status(404).json({ message: "Event not found" });
    }

    if (event.status === "CANCELLED") {
      return res.status(400).json({
        message: "Cannot book seats for a cancelled event"
      });
    }

    const serverTotalAmount =
      Math.round(Number(event.ticketPrice) * uniqueSeatIds.length * 100) / 100;

    if (
      totalAmount !== undefined &&
      totalAmount !== null &&
      (!Number.isFinite(Number(totalAmount)) ||
        Math.abs(Number(totalAmount) - serverTotalAmount) > 0.01)
    ) {
      return res.status(400).json({
        message: "Booking amount mismatch"
      });
    }

    // 2. Verify seat locks & ownership & event association
    try {
      await axios.post(
        `${SEAT_SERVICE_URL}/api/seats/verify`,
        { seatIds: uniqueSeatIds, eventId },
        {
          headers: {
            Authorization: req.headers.authorization
          },
          timeout: 5000
        }
      );
    } catch (error) {
      return res.status(error.response?.status || 502).json({
        message: error.response?.data?.message || "Seat verification failed"
      });
    }

    // 3. Create booking with server-computed totalAmount
    const booking = await Booking.create({
      userId: String(req.user.userId),
      eventId: String(eventId),
      seatIds: uniqueSeatIds,
      totalAmount: serverTotalAmount,
      status: "PENDING"
    });

    try {
      await publishMessage("booking_created", {
        bookingId: booking._id.toString(),
        userId: String(req.user.userId),
        eventId: String(eventId),
        seatIds: uniqueSeatIds,
        totalAmount: serverTotalAmount
      });
    } catch (mqError) {
      booking.status = "CANCELLED";
      await booking.save().catch(() => {});
      return res.status(503).json({
        message: "Payment queue temporarily unavailable. Please try again."
      });
    }

    res.status(201).json({
      message: "Booking created successfully",
      booking
    });
  } catch (error) {
    console.error("Create booking error:", error);

    res.status(500).json({
      message: "Internal server error"
    });
  }
};

const getMyBookings = async (req, res) => {
  try {
    const bookings = await Booking.find({
      userId: String(req.user.userId)
    }).sort({ createdAt: -1 });

    res.status(200).json({
      count: bookings.length,
      bookings
    });
  } catch (error) {
    console.error("Get bookings error:", error);

    res.status(500).json({
      message: "Internal server error"
    });
  }
};

const getBookingById = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        message: "Invalid booking ID"
      });
    }

    const booking = await Booking.findById(req.params.id);

    if (!booking) {
      return res.status(404).json({
        message: "Booking not found"
      });
    }

    if (
      booking.userId !== String(req.user.userId) &&
      req.user.role !== "ADMIN"
    ) {
      return res.status(403).json({
        message: "Access denied"
      });
    }

    res.status(200).json({ booking });
  } catch (error) {
    console.error("Get booking error:", error);

    res.status(500).json({
      message: "Internal server error"
    });
  }
};

// Verify QR ticket (Admin only)
const verifyTicket = async (req, res) => {
  try {
    const { bookingId, eventId } = req.body;

    if (!bookingId || !mongoose.Types.ObjectId.isValid(bookingId)) {
      return res.status(400).json({
        valid: false,
        message: "Valid booking ID is required"
      });
    }

    const filter = {
      _id: bookingId,
      status: "CONFIRMED",
      ticketUsed: { $ne: true }
    };

    if (eventId) {
      filter.eventId = String(eventId);
    }

    // Atomically mark the ticket as used.
    // Only one simultaneous scan can succeed.
    const booking = await Booking.findOneAndUpdate(
      filter,
      {
        $set: {
          ticketUsed: true,
          ticketUsedAt: new Date()
        }
      },
      {
        new: true
      }
    );

    if (booking) {
      return res.status(200).json({
        valid: true,
        message: "Ticket verified successfully. Entry allowed.",
        ticket: {
          bookingId: booking._id,
          eventId: booking.eventId,
          seatIds: booking.seatIds,
          ticketUsed: booking.ticketUsed,
          ticketUsedAt: booking.ticketUsedAt
        }
      });
    }

    // Find why verification failed
    const existingBooking = await Booking.findById(bookingId);

    if (!existingBooking) {
      return res.status(404).json({
        valid: false,
        message: "Invalid ticket. Booking not found."
      });
    }

    if (eventId && existingBooking.eventId !== String(eventId)) {
      return res.status(400).json({
        valid: false,
        message: "Ticket does not belong to the selected event."
      });
    }

    if (existingBooking.status !== "CONFIRMED") {
      return res.status(400).json({
        valid: false,
        message: "Ticket is not valid. Payment is not confirmed.",
        bookingStatus: existingBooking.status
      });
    }

    if (existingBooking.ticketUsed) {
      return res.status(409).json({
        valid: false,
        message: "Ticket has already been used. Entry denied.",
        ticketUsedAt: existingBooking.ticketUsedAt
      });
    }

    return res.status(400).json({
      valid: false,
      message: "Ticket verification failed."
    });
  } catch (error) {
    console.error("Verify ticket error:", error);

    res.status(500).json({
      valid: false,
      message: "Internal server error"
    });
  }
};

const handlePaymentSuccess = async (data) => {
  if (!data?.bookingId || !mongoose.Types.ObjectId.isValid(data.bookingId)) {
    return;
  }

  // Atomic transition PENDING -> CONFIRMED prevents duplicate/out-of-order updates
  const booking = await Booking.findOneAndUpdate(
    { _id: data.bookingId, status: "PENDING" },
    {
      $set: {
        status: "CONFIRMED",
        paymentId: data.paymentId
      }
    },
    { new: true }
  );

  if (!booking) {
    console.log(
      `Booking ${data.bookingId} not found or already processed; skipping confirmation`
    );
    return;
  }

  await publishMessage("seat_booking_confirmed", {
    bookingId: booking._id.toString(),
    seatIds: booking.seatIds,
    userId: booking.userId
  });

  await publishMessage("notification_booking_confirmed", {
    bookingId: booking._id.toString(),
    seatIds: booking.seatIds,
    userId: booking.userId
  });

  console.log(`Booking ${booking._id} confirmed`);
};

const handlePaymentFailure = async (data) => {
  if (!data?.bookingId || !mongoose.Types.ObjectId.isValid(data.bookingId)) {
    return;
  }

  // Atomic transition PENDING -> PAYMENT_FAILED prevents duplicate/out-of-order updates
  const booking = await Booking.findOneAndUpdate(
    { _id: data.bookingId, status: "PENDING" },
    {
      $set: {
        status: "PAYMENT_FAILED",
        paymentId: data.paymentId || null
      }
    },
    { new: true }
  );

  if (!booking) {
    console.log(
      `Booking ${data.bookingId} not found or already processed; skipping failure`
    );
    return;
  }

  await publishMessage("seat_booking_cancelled", {
    bookingId: booking._id.toString(),
    seatIds: booking.seatIds,
    userId: booking.userId
  });

  await publishMessage("notification_booking_cancelled", {
    bookingId: booking._id.toString(),
    seatIds: booking.seatIds,
    userId: booking.userId
  });

  console.log(`Payment failed for booking ${booking._id}`);
};

module.exports = {
  createBooking,
  getMyBookings,
  getBookingById,
  verifyTicket,
  handlePaymentSuccess,
  handlePaymentFailure
};
