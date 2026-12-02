const mongoose = require("mongoose");
const Seat = require("../models/seat.model");
const { redisClient } = require("../config/redis");

const LOCK_TTL_SECONDS = 300;

const parseSeatNumber = (seatNumber = "") => {
  const match = String(seatNumber).match(/^([A-Za-z]*)(\d+)$/);
  if (!match) return { prefix: seatNumber, num: 0 };
  return { prefix: match[1], num: Number(match[2]) };
};

const createSeats = async (req, res) => {
  try {
    const { eventId, totalSeats } = req.body;
    const parsedTotalSeats = Number(totalSeats);

    if (!eventId || !mongoose.Types.ObjectId.isValid(eventId)) {
      return res.status(400).json({
        message: "Valid eventId is required"
      });
    }

    if (!Number.isInteger(parsedTotalSeats) || parsedTotalSeats < 1 || parsedTotalSeats > 2000) {
      return res.status(400).json({
        message: "totalSeats must be an integer between 1 and 2000"
      });
    }

    const existing = await Seat.exists({ eventId });
    if (existing) {
      return res.status(409).json({
        message: "Seats have already been generated for this event"
      });
    }

    const seats = [];
    for (let i = 1; i <= parsedTotalSeats; i++) {
      seats.push({
        eventId,
        seatNumber: `S${i}`
      });
    }

    const createdSeats = await Seat.insertMany(seats);

    res.status(201).json({
      message: "Seats created successfully",
      count: createdSeats.length
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        message: "Seats have already been generated for this event"
      });
    }
    console.error("Create seats error:", error);

    res.status(500).json({
      message: "Internal server error"
    });
  }
};

const getSeatsByEvent = async (req, res) => {
  try {
    const { eventId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(eventId)) {
      return res.status(400).json({
        message: "Invalid eventId"
      });
    }

    // Release any expired locks in MongoDB so seat availability is accurate
    await Seat.updateMany(
      {
        eventId,
        status: "LOCKED",
        lockedUntil: { $lte: new Date() }
      },
      {
        $set: {
          status: "AVAILABLE",
          lockedBy: null,
          lockedUntil: null
        }
      }
    );

    const seats = await Seat.find({ eventId });
    seats.sort((a, b) => {
      const pa = parseSeatNumber(a.seatNumber);
      const pb = parseSeatNumber(b.seatNumber);
      if (pa.prefix !== pb.prefix) return pa.prefix.localeCompare(pb.prefix);
      return pa.num - pb.num;
    });

    res.status(200).json({
      count: seats.length,
      seats
    });
  } catch (error) {
    console.error("Get seats error:", error);

    res.status(500).json({
      message: "Internal server error"
    });
  }
};

const lockSeat = async (req, res) => {
  try {
    const { seatId } = req.params;
    const userId = String(req.user.userId);

    if (!mongoose.Types.ObjectId.isValid(seatId)) {
      return res.status(400).json({
        message: "Invalid seatId"
      });
    }

    const seat = await Seat.findById(seatId);

    if (!seat) {
      return res.status(404).json({
        message: "Seat not found"
      });
    }

    if (seat.status === "BOOKED") {
      return res.status(409).json({
        message: "Seat already booked"
      });
    }

    if (seat.status === "LOCKED" && seat.lockedUntil && seat.lockedUntil > new Date()) {
      return res.status(409).json({
        message: seat.lockedBy === userId
          ? "Seat is already locked by you"
          : "Seat is currently locked"
      });
    }

    if (!redisClient.isReady) {
      return res.status(503).json({
        message: "Seat locking service temporarily unavailable"
      });
    }

    const lockKey = `seat-lock:${seatId}`;

    const lockCreated = await redisClient.set(
      lockKey,
      userId,
      {
        NX: true,
        EX: LOCK_TTL_SECONDS
      }
    );

    if (!lockCreated) {
      return res.status(409).json({
        message: "Seat is currently locked"
      });
    }

    const lockedUntil = new Date(Date.now() + LOCK_TTL_SECONDS * 1000);

    try {
      const updated = await Seat.findOneAndUpdate(
        {
          _id: seatId,
          status: { $ne: "BOOKED" },
          $or: [
            { status: "AVAILABLE" },
            { lockedUntil: { $lte: new Date() } },
            { lockedUntil: null }
          ]
        },
        {
          $set: {
            status: "LOCKED",
            lockedBy: userId,
            lockedUntil
          }
        },
        { new: true }
      );

      if (!updated) {
        await redisClient.del(lockKey);
        return res.status(409).json({
          message: "Seat is currently unavailable"
        });
      }

      res.status(200).json({
        message: "Seat locked successfully",
        seatId,
        lockedUntil: updated.lockedUntil
      });
    } catch (dbError) {
      await redisClient.del(lockKey).catch(() => {});
      throw dbError;
    }
  } catch (error) {
    console.error("Lock seat error:", error);

    res.status(500).json({
      message: "Internal server error"
    });
  }
};

const verifySeats = async (req, res) => {
  try {
    const { seatIds, eventId } = req.body;
    const userId = String(req.user.userId);

    if (!Array.isArray(seatIds) || seatIds.length === 0) {
      return res.status(400).json({
        message: "seatIds must be a non-empty array"
      });
    }

    const uniqueSeatIds = [...new Set(seatIds.map(String))];

    if (uniqueSeatIds.some((id) => !mongoose.Types.ObjectId.isValid(id))) {
      return res.status(400).json({
        message: "One or more seatIds are invalid"
      });
    }

    if (eventId !== undefined && !mongoose.Types.ObjectId.isValid(eventId)) {
      return res.status(400).json({
        message: "Invalid eventId"
      });
    }

    const seats = await Seat.find({
      _id: { $in: uniqueSeatIds }
    });

    if (seats.length !== uniqueSeatIds.length) {
      return res.status(404).json({
        message: "One or more seats not found"
      });
    }

    if (eventId) {
      const wrongEventSeat = seats.find(
        (seat) => seat.eventId.toString() !== String(eventId)
      );
      if (wrongEventSeat) {
        return res.status(400).json({
          message: "One or more seats do not belong to this event"
        });
      }
    }

    if (!redisClient.isReady) {
      return res.status(503).json({
        message: "Seat locking service temporarily unavailable"
      });
    }

    const now = new Date();
    for (const seat of seats) {
      if (
        seat.status !== "LOCKED" ||
        seat.lockedBy !== userId ||
        !seat.lockedUntil ||
        seat.lockedUntil <= now
      ) {
        return res.status(409).json({
          message: "One or more seats are not locked by you or lock has expired"
        });
      }

      const redisOwner = await redisClient.get(`seat-lock:${seat._id}`);
      if (redisOwner !== userId) {
        return res.status(409).json({
          message: "One or more seat locks have expired in Redis"
        });
      }
    }

    res.status(200).json({
      valid: true,
      seats
    });
  } catch (error) {
    console.error("Verify seats error:", error);

    res.status(500).json({
      message: "Internal server error"
    });
  }
};

const confirmSeats = async (data) => {
  const { seatIds, userId } = data;
  if (!Array.isArray(seatIds) || seatIds.length === 0) return;

  const filter = userId
    ? {
        _id: { $in: seatIds },
        $or: [
          { status: "LOCKED", lockedBy: String(userId) },
          { status: "AVAILABLE" }
        ]
      }
    : {
        _id: { $in: seatIds },
        status: { $ne: "BOOKED" }
      };

  await Seat.updateMany(filter, {
    $set: {
      status: "BOOKED",
      lockedBy: null,
      lockedUntil: null
    }
  });

  for (const id of seatIds) {
    try {
      const lockKey = `seat-lock:${id}`;
      if (!userId || (await redisClient.get(lockKey)) === String(userId)) {
        await redisClient.del(lockKey);
      }
    } catch (e) {
      console.error(`Failed to delete redis lock seat-lock:${id}`, e);
    }
  }

  console.log(`Seats booked: ${seatIds.join(", ")}`);
};

const releaseSeats = async (data) => {
  const { seatIds, userId } = data;
  if (!Array.isArray(seatIds) || seatIds.length === 0) return;

  const filter = userId
    ? { _id: { $in: seatIds }, status: "LOCKED", lockedBy: String(userId) }
    : { _id: { $in: seatIds }, status: "LOCKED" };

  await Seat.updateMany(filter, {
    $set: {
      status: "AVAILABLE",
      lockedBy: null,
      lockedUntil: null
    }
  });

  for (const id of seatIds) {
    try {
      const lockKey = `seat-lock:${id}`;
      if (!userId || (await redisClient.get(lockKey)) === String(userId)) {
        await redisClient.del(lockKey);
      }
    } catch (e) {
      console.error(`Failed to delete redis lock seat-lock:${id}`, e);
    }
  }

  console.log(`Seats released: ${seatIds.join(", ")}`);
};

const unlockSeat = async (req, res) => {
  try {
    const { seatId } = req.params;
    const userId = String(req.user.userId);

    if (!mongoose.Types.ObjectId.isValid(seatId)) {
      return res.status(400).json({
        message: "Invalid seatId"
      });
    }

    const seat = await Seat.findById(seatId);

    if (!seat) {
      return res.status(404).json({
        message: "Seat not found"
      });
    }

    if (seat.status === "BOOKED") {
      return res.status(409).json({
        message: "Cannot release a booked seat"
      });
    }

    if (seat.status !== "LOCKED" || seat.lockedBy !== userId) {
      return res.status(403).json({
        message: "You cannot release this seat"
      });
    }

    await Seat.updateOne(
      { _id: seatId, status: "LOCKED", lockedBy: userId },
      {
        $set: {
          status: "AVAILABLE",
          lockedBy: null,
          lockedUntil: null
        }
      }
    );

    if (!redisClient.isReady) {
      return res.status(503).json({
        message: "Seat locking service temporarily unavailable"
      });
    }

    const lockKey = `seat-lock:${seatId}`;
    const currentRedisOwner = await redisClient.get(lockKey);
    if (currentRedisOwner === userId) {
      await redisClient.del(lockKey);
    }

    res.status(200).json({
      message: "Seat released successfully"
    });
  } catch (error) {
    console.error("Unlock seat error:", error);

    res.status(500).json({
      message: "Internal server error"
    });
  }
};

module.exports = {
  createSeats,
  getSeatsByEvent,
  lockSeat,
  verifySeats,
  confirmSeats,
  releaseSeats,
  unlockSeat
};
