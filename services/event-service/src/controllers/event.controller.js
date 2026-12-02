const mongoose = require("mongoose");
const Event = require("../models/event.model");

const ALLOWED_UPDATE_FIELDS = [
  "title",
  "description",
  "venue",
  "city",
  "date",
  "startTime",
  "totalSeats",
  "ticketPrice",
  "category",
  "status",
];

const createEvent = async (req, res) => {
  try {
    const {
      title,
      description,
      venue,
      city,
      date,
      startTime,
      totalSeats,
      ticketPrice,
      category,
    } = req.body;

    const parsedSeats = Number(totalSeats);
    const parsedPrice = Number(ticketPrice);
    const parsedDate = date ? new Date(date) : null;

    if (
      !title?.trim() ||
      !description?.trim() ||
      !venue?.trim() ||
      !city?.trim() ||
      !date ||
      Number.isNaN(parsedDate.getTime()) ||
      !startTime?.trim() ||
      !Number.isInteger(parsedSeats) ||
      parsedSeats < 1 ||
      ticketPrice === undefined ||
      ticketPrice === null ||
      !Number.isFinite(parsedPrice) ||
      parsedPrice < 0
    ) {
      return res.status(400).json({
        message:
          "All event fields are required, totalSeats must be a positive integer, date must be valid, and ticketPrice must be a non-negative number",
      });
    }

    const event = await Event.create({
      title: title.trim(),
      description: description.trim(),
      venue: venue.trim(),
      city: city.trim(),
      date: parsedDate,
      startTime: startTime.trim(),
      totalSeats: parsedSeats,
      ticketPrice: parsedPrice,
      category: typeof category === "string" && category.trim() ? category.trim() : "General",
      createdBy: req.user.userId,
    });

    res.status(201).json({
      message: "Event created successfully",
      event,
    });
  } catch (error) {
    if (error.name === "ValidationError") {
      return res.status(400).json({ message: error.message });
    }
    console.error("Create event error:", error);

    res.status(500).json({
      message: "Internal server error",
    });
  }
};

const getEvents = async (req, res) => {
  try {
    const events = await Event.find().sort({ date: 1 });

    res.status(200).json({
      count: events.length,
      events,
    });
  } catch (error) {
    console.error("Get events error:", error);

    res.status(500).json({
      message: "Internal server error",
    });
  }
};

const getEventById = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        message: "Invalid event ID",
      });
    }

    const event = await Event.findById(req.params.id);

    if (!event) {
      return res.status(404).json({
        message: "Event not found",
      });
    }

    res.status(200).json({
      event,
    });
  } catch (error) {
    console.error("Get event by ID error:", error);
    res.status(500).json({
      message: "Internal server error",
    });
  }
};

const updateEvent = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        message: "Invalid event ID",
      });
    }

    const event = await Event.findById(req.params.id);

    if (!event) {
      return res.status(404).json({
        message: "Event not found",
      });
    }

    const updates = {};
    for (const field of ALLOWED_UPDATE_FIELDS) {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }

    if (updates.totalSeats !== undefined) {
      const parsedSeats = Number(updates.totalSeats);
      if (!Number.isInteger(parsedSeats) || parsedSeats < 1) {
        return res.status(400).json({ message: "totalSeats must be a positive integer" });
      }
      updates.totalSeats = parsedSeats;
    }

    if (updates.ticketPrice !== undefined) {
      const parsedPrice = Number(updates.ticketPrice);
      if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
        return res.status(400).json({ message: "ticketPrice must be a non-negative number" });
      }
      updates.ticketPrice = parsedPrice;
    }

    if (updates.date !== undefined) {
      const parsedDate = new Date(updates.date);
      if (Number.isNaN(parsedDate.getTime())) {
        return res.status(400).json({ message: "Invalid event date" });
      }
      updates.date = parsedDate;
    }

    const updatedEvent = await Event.findByIdAndUpdate(
      req.params.id,
      updates,
      {
        new: true,
        runValidators: true,
      },
    );

    res.status(200).json({
      message: "Event updated successfully",
      event: updatedEvent,
    });
  } catch (error) {
    if (error.name === "ValidationError") {
      return res.status(400).json({ message: error.message });
    }
    console.error("Update event error:", error);

    res.status(500).json({
      message: "Internal server error",
    });
  }
};

const deleteEvent = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        message: "Invalid event ID",
      });
    }

    const event = await Event.findById(req.params.id);

    if (!event) {
      return res.status(404).json({
        message: "Event not found",
      });
    }

    await Event.findByIdAndDelete(req.params.id);

    res.status(200).json({
      message: "Event deleted successfully",
    });
  } catch (error) {
    console.error("Delete event error:", error);

    res.status(500).json({
      message: "Internal server error",
    });
  }
};

module.exports = {
  createEvent,
  getEvents,
  getEventById,
  updateEvent,
  deleteEvent,
};
