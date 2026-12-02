
const Booking = require("../models/booking.model");
const axios = require("axios");
const mongoose = require("mongoose");

const {
  publishMessage
} = require("../config/rabbitmq");

const createBooking = async (req, res) => {
  try {
    const {
      eventId,
      seatIds,
      totalAmount
    } = req.body;

    if (
      !eventId ||
      !Array.isArray(seatIds) ||
      seatIds.length === 0 ||
      totalAmount === undefined
    ) {
      return res.status(400).json({
        message: "eventId, seatIds and totalAmount are required"
      });
    }

    // Verify seat locks
    try {
      await axios.post(
        `${process.env.SEAT_SERVICE_URL}/api/seats/verify`,
        { seatIds },
        {
          headers: {
            Authorization: req.headers.authorization
          }
        }
      );
    } catch (error) {
      return res.status(error.response?.status || 500).json({
        message:
          error.response?.data?.message ||
          "Seat verification failed"
      });
    }

    const booking = await Booking.create({
      userId: req.user.userId,
      eventId,
      seatIds,
      totalAmount,
      status: "PENDING"
    });

    await publishMessage("booking_created", {
      bookingId: booking._id.toString(),
      userId: req.user.userId,
      eventId,
      seatIds,
      totalAmount
    });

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
      userId: req.user.userId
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
    const booking = await Booking.findById(req.params.id);

    if (!booking) {
      return res.status(404).json({
        message: "Booking not found"
      });
    }

    if (booking.userId !== req.user.userId) {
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
    const { bookingId } = req.body;

    if (!bookingId || !mongoose.Types.ObjectId.isValid(bookingId)) {
      return res.status(400).json({
        valid: false,
        message: "Valid booking ID is required"
      });
    }

    // Atomically mark the ticket as used.
    // Only one simultaneous scan can succeed.
    const booking = await Booking.findOneAndUpdate(
      {
        _id: bookingId,
        status: "CONFIRMED",
        ticketUsed: { $ne: true }
      },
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
  const booking = await Booking.findById(data.bookingId);

  if (!booking) {
    console.log("Booking not found");
    return;
  }

  booking.status = "CONFIRMED";
  booking.paymentId = data.paymentId;

  await booking.save();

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
  console.log("booking_confirmed event published");
};

const handlePaymentFailure = async (data) => {
  const booking = await Booking.findById(data.bookingId);

  if (!booking) {
    console.log("Booking not found");
    return;
  }

  booking.status = "PAYMENT_FAILED";

  await booking.save();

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
  console.log("booking_cancelled event published");
};

module.exports = {
  createBooking,
  getMyBookings,
  getBookingById,
  verifyTicket,
  handlePaymentSuccess,
  handlePaymentFailure
};
