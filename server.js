
const dns = require("dns");

// DNS workaround for MongoDB Atlas
dns.setServers(["8.8.8.8", "8.8.4.4"]);

const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
require("dotenv").config();

const authRoutes = require("./routes/authRoutes");
const staffRoutes = require("./routes/staffRoutes");

const app = express();
const PORT = process.env.PORT || 5000;

// ===============================
// CORS CONFIGURATION
// ===============================

const allowedOrigins = [
  "http://localhost:5173",
  "https://queueless-nine-swart.vercel.app"
];

app.use(
  cors({
    origin: allowedOrigins,
    methods: ["GET", "POST", "PUT", "DELETE", "PATCH"],
    allowedHeaders: ["Content-Type", "Authorization"]
  })
);

app.use(express.json());

// ===============================
// AUTHENTICATION ROUTES
// ===============================

app.use("/api/auth", authRoutes);
app.use("/api/staff", staffRoutes);

// ===============================
// SERVICE MODEL
// ===============================

const serviceSchema = new mongoose.Schema(
  {
    id: {
      type: Number,
      unique: true,
      required: true
    },
    name: {
      type: String,
      required: true
    },
    description: {
      type: String,
      default: ""
    }
  },
  { timestamps: true }
);

const Service = mongoose.model("Service", serviceSchema);

// ===============================
// BOOKING MODEL
// ===============================

const bookingSchema = new mongoose.Schema(
  {
    token: {
      type: String,
      unique: true,
      required: true
    },
    customerName: {
      type: String,
      required: true
    },
    phone: {
      type: String,
      required: true
    },
    service: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Service",
      required: true
    },
    serviceName: {
      type: String,
      required: true
    },
    organization: {
      type: String,
      required: true
    },
    date: {
      type: String,
      required: true
    },
    time: {
      type: String,
      required: true
    },
    queuePosition: {
      type: Number,
      required: true
    },
    status: {
      type: String,
      default: "Waiting"
    }
  },
  { timestamps: true }
);

const Booking = mongoose.model("Booking", bookingSchema);

// ===============================
// HOME ROUTE
// ===============================

app.get("/", (req, res) => {
  res.send("Welcome to QueueLess Backend!");
});

// ===============================
// SERVICE APIs
// ===============================

// Get all services
app.get("/api/services", async (req, res) => {
  try {
    const services = await Service.find().sort({ id: 1 });
    res.json(services);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get one service
app.get("/api/services/:id", async (req, res) => {
  try {
    const service = await Service.findOne({
      id: Number(req.params.id)
    });

    if (!service) {
      return res.status(404).json({
        message: "Service not found"
      });
    }

    res.json(service);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Add a service
app.post("/api/services", async (req, res) => {
  try {
    const { name, description } = req.body;

    if (!name) {
      return res.status(400).json({
        message: "Service name is required"
      });
    }

    const lastService = await Service.findOne().sort({ id: -1 });
    const nextId = lastService ? lastService.id + 1 : 1;

    const service = await Service.create({
      id: nextId,
      name,
      description
    });

    res.status(201).json(service);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Update a service
app.put("/api/services/:id", async (req, res) => {
  try {
    const service = await Service.findOneAndUpdate(
      { id: Number(req.params.id) },
      req.body,
      { new: true, runValidators: true }
    );

    if (!service) {
      return res.status(404).json({
        message: "Service not found"
      });
    }

    res.json(service);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Delete a service
app.delete("/api/services/:id", async (req, res) => {
  try {
    const service = await Service.findOneAndDelete({
      id: Number(req.params.id)
    });

    if (!service) {
      return res.status(404).json({
        message: "Service not found"
      });
    }

    res.json({
      message: "Service deleted successfully"
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// ===============================
// BOOKING APIs
// ===============================

// Create a booking
app.post("/api/bookings", async (req, res) => {
  try {
    const {
      customerName,
      phone,
      service,
      organization,
      date,
      time
    } = req.body;

    if (
      !customerName ||
      !phone ||
      !service ||
      !organization ||
      !date ||
      !time
    ) {
      return res.status(400).json({
        message: "Please fill in all booking details"
      });
    }

    if (!/^\d{10}$/.test(phone)) {
      return res.status(400).json({
        message: "Please enter a valid 10-digit phone number"
      });
    }

    if (!mongoose.Types.ObjectId.isValid(service)) {
      return res.status(400).json({
        message: "Invalid service selected"
      });
    }

    const selectedService = await Service.findById(service);

    if (!selectedService) {
      return res.status(404).json({
        message: "Selected service not found"
      });
    }

    const queuePosition =
      (await Booking.countDocuments({
        service: selectedService._id,
        date
      })) + 1;

    const token =
      `QL-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

    const booking = await Booking.create({
      token,
      customerName,
      phone,
      service: selectedService._id,
      serviceName: selectedService.name,
      organization,
      date,
      time,
      queuePosition,
      status: "Waiting"
    });

    res.status(201).json({
      message: "Booking successful",
      booking
    });
  } catch (error) {
    res.status(500).json({
      message: "Booking failed",
      error: error.message
    });
  }
});

// Get all bookings
app.get("/api/bookings", async (req, res) => {
  try {
    const bookings = await Booking.find()
      .populate("service", "name description")
      .sort({ createdAt: -1 });

    res.json(bookings);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Search booking using token
app.get("/api/bookings/token/:token", async (req, res) => {
  try {
    const booking = await Booking.findOne({
      token: req.params.token
    }).populate("service", "name description");

    if (!booking) {
      return res.status(404).json({
        message: "Booking not found"
      });
    }

    res.json({ booking });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// ===============================
// START SERVER
// ===============================

const startServer = async () => {
  try {
    if (!process.env.MONGO_URI) {
      throw new Error("MONGO_URI is missing in .env");
    }

    if (!process.env.JWT_SECRET) {
      throw new Error("JWT_SECRET is missing in .env");
    }

    await mongoose.connect(process.env.MONGO_URI);

    console.log("MongoDB connected successfully");

    app.listen(PORT, () => {
      console.log(`QueueLess server running on port ${PORT}`);
    });

  } catch (error) {
    console.error("Server startup failed:", error.message);
  }
};

startServer();
