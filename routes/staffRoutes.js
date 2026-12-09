
const express = require("express");
const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");

const User = require("../models/User");
const { protect, authorize } = require("../middleware/authMiddleware");

const router = express.Router();

// All staff management routes require admin login
router.use(protect, authorize("admin"));

// Create a staff account
router.post("/", async (req, res) => {
  try {
    const { name, email, password, assignedServices } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        message: "Name, email and password are required",
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        message: "Password must contain at least 6 characters",
      });
    }

    if (!req.user.organization) {
      return res.status(400).json({
        message: "Your admin account has no organization assigned",
      });
    }

    const normalizedEmail = email.toLowerCase().trim();

    const existingUser = await User.findOne({
      email: normalizedEmail,
    });

    if (existingUser) {
      return res.status(409).json({
        message: "This email is already registered",
      });
    }

    const services = assignedServices || [];

    if (
      !Array.isArray(services) ||
      !services.every(id => mongoose.Types.ObjectId.isValid(id))
    ) {
      return res.status(400).json({
        message: "Invalid assigned services",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const staff = await User.create({
      name,
      email: normalizedEmail,
      password: hashedPassword,
      role: "staff",
      organization: req.user.organization,
      assignedServices: services,
      isAvailable: false,
    });

    res.status(201).json({
      message: "Staff account created successfully",
      staff: {
        id: staff._id,
        name: staff.name,
        email: staff.email,
        role: staff.role,
        organization: staff.organization,
        assignedServices: staff.assignedServices,
        isAvailable: staff.isAvailable,
      },
    });
  } catch (error) {
    res.status(500).json({
      message: "Failed to create staff account",
      error: error.message,
    });
  }
});

// Get staff members belonging to this admin's organization
router.get("/", async (req, res) => {
  try {
    const staff = await User.find({
      role: "staff",
      organization: req.user.organization,
    }).select("-password");

    res.json(staff);
  } catch (error) {
    res.status(500).json({
      message: "Failed to fetch staff",
      error: error.message,
    });
  }
});

// Update staff availability
router.patch("/:id/availability", async (req, res) => {
  try {
    const { isAvailable } = req.body;

    if (typeof isAvailable !== "boolean") {
      return res.status(400).json({
        message: "isAvailable must be true or false",
      });
    }

    const staff = await User.findOneAndUpdate(
      {
        _id: req.params.id,
        role: "staff",
        organization: req.user.organization,
      },
      { isAvailable },
      { new: true }
    ).select("-password");

    if (!staff) {
      return res.status(404).json({
        message: "Staff member not found",
      });
    }

    res.json({
      message: "Staff availability updated",
      staff,
    });
  } catch (error) {
    res.status(500).json({
      message: "Failed to update availability",
      error: error.message,
    });
  }
});

module.exports = router;
