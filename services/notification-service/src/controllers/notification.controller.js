const notificationsLog = [];
const MAX_NOTIFICATIONS = 1000;

const recordNotification = (type, data, message) => {
  if (!data?.bookingId) return;

  const duplicate = notificationsLog.some(
    (n) => n.bookingId === data.bookingId && n.type === type
  );
  if (duplicate) {
    console.log(`Skipping duplicate ${type} notification for booking ${data.bookingId}`);
    return;
  }

  const notification = {
    id: `NOTIF-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    type,
    bookingId: data.bookingId,
    userId: data.userId,
    seatIds: data.seatIds || [],
    message,
    timestamp: new Date()
  };

  notificationsLog.unshift(notification);
  if (notificationsLog.length > MAX_NOTIFICATIONS) {
    notificationsLog.length = MAX_NOTIFICATIONS;
  }

  return notification;
};

const sendBookingConfirmation = async (data) => {
  const created = recordNotification(
    "BOOKING_CONFIRMED",
    data,
    "Your booking has been confirmed!"
  );
  if (!created) return;

  console.log("\n📧 BOOKING CONFIRMATION");
  console.log("------------------------");
  console.log(`Booking ID: ${data.bookingId}`);
  console.log(`User ID: ${data.userId}`);
  console.log("Message: Your booking has been confirmed!");
  console.log("------------------------\n");
};

const sendBookingCancellation = async (data) => {
  const created = recordNotification(
    "BOOKING_CANCELLED",
    data,
    "Your booking could not be completed."
  );
  if (!created) return;

  console.log("\n📧 BOOKING CANCELLATION");
  console.log("------------------------");
  console.log(`Booking ID: ${data.bookingId}`);
  console.log(`User ID: ${data.userId}`);
  console.log("Message: Your booking could not be completed.");
  console.log("------------------------\n");
};

const getNotifications = async (req, res) => {
  try {
    res.status(200).json({
      count: notificationsLog.length,
      notifications: notificationsLog
    });
  } catch (error) {
    res.status(500).json({ message: "Internal server error" });
  }
};

const getMyNotifications = async (req, res) => {
  try {
    const userNotifs = notificationsLog.filter(
      (n) => n.userId === String(req.user.userId)
    );
    res.status(200).json({
      count: userNotifs.length,
      notifications: userNotifs
    });
  } catch (error) {
    res.status(500).json({ message: "Internal server error" });
  }
};

module.exports = {
  sendBookingConfirmation,
  sendBookingCancellation,
  getNotifications,
  getMyNotifications
};
