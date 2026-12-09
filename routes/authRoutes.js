
const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");

const router = express.Router();

// Generate authentication token
const generateToken = (user) => {
  return jwt.sign(
    {
      id: user._id,
      role: user.role,
      organization: user.organization,
    },
    process.env.JWT_SECRET,
    { expiresIn: "1d" }
  );
};

// Customer registration
router.post("/customer/register", async (req, res) => {
  try {
    const { name, phone, email, password } = req.body;

    // Validate required fields
    if (!name || !phone || !email || !password) {
      return res.status(400).json({
        message: "Please fill in all required fields",
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        message: "Password must contain at least 6 characters",
      });
    }

    // Validate phone number
    const cleanedPhone = phone.trim();

    if (!/^\+?[0-9\s()-]{7,20}$/.test(cleanedPhone)) {
      return res.status(400).json({
        message: "Please enter a valid phone number",
      });
    }

    // Check whether email already exists
    const existingUser = await User.findOne({
      email: email.toLowerCase().trim(),
    });

    if (existingUser) {
      return res.status(409).json({
        message: "Email is already registered",
      });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 12);

    // Create customer account
    const user = await User.create({
      name: name.trim(),
      phone: cleanedPhone,
      email: email.toLowerCase().trim(),
      password: hashedPassword,
      role: "customer",
    });

    const token = generateToken(user);

    return res.status(201).json({
      message: "Customer registered successfully",
      token,
      user: {
        id: user._id,
        name: user.name,
        phone: user.phone,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    console.error("Customer registration error:", error);

    if (error.code === 11000) {
      return res.status(409).json({
        message: "Email is already registered",
      });
    }

    return res.status(500).json({
      message: "Registration failed",
      error: error.message,
    });
  }
});

// Shared login function
const loginUser = async (req, res, role) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        message: "Email and password are required",
      });
    }

    const user = await User.findOne({
      email: email.toLowerCase().trim(),
      role,
      isActive: true,
    }).select("+password");

    if (!user) {
      return res.status(401).json({
        message: "Invalid email or password",
      });
    }

    const passwordMatch = await bcrypt.compare(
      password,
      user.password
    );

    if (!passwordMatch) {
      return res.status(401).json({
        message: "Invalid email or password",
      });
    }

    const token = generateToken(user);

    return res.json({
      message: "Login successful",
      token,
      user: {
        id: user._id,
        name: user.name,
        phone: user.phone,
        email: user.email,
        role: user.role,
        organization: user.organization,
      },
    });
  } catch (error) {
    console.error("Login error:", error);

    return res.status(500).json({
      message: "Login failed",
      error: error.message,
    });
  }
};

// Customer login
router.post("/customer/login", (req, res) => {
  loginUser(req, res, "customer");
});

// Staff login
router.post("/staff/login", (req, res) => {
  loginUser(req, res, "staff");
});

// Admin login
router.post("/admin/login", (req, res) => {
  loginUser(req, res, "admin");
});

module.exports = router;

