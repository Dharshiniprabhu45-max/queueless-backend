
const dns = require("dns");
dns.setServers(["8.8.8.8", "8.8.4.4"]);

require("dotenv").config();

const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const readline = require("readline");

const User = require("../models/User");

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

const ask = (question) =>
  new Promise((resolve) => {
    rl.question(question, resolve);
  });

const createAdmin = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log("\nMongoDB connected!\n");

    const name = (await ask("Enter admin name: ")).trim();
    const email = (await ask("Enter admin email: "))
      .trim()
      .toLowerCase();
    const organization = (await ask("Enter organization name: ")).trim();
    const password = await ask("Enter admin password (minimum 6 characters): ");

    if (!name || !email || !organization || password.length < 6) {
      throw new Error("Please enter valid details. Password must be at least 6 characters.");
    }

    const existingUser = await User.findOne({ email });

    if (existingUser) {
      throw new Error("This email is already registered.");
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const admin = await User.create({
      name,
      email,
      password: hashedPassword,
      role: "admin",
      organization,
      isActive: true,
    });

    console.log("\nAdmin account created successfully!");
    console.log("Name:", admin.name);
    console.log("Email:", admin.email);
    console.log("Organization:", admin.organization);
    console.log("Role:", admin.role);
  } catch (error) {
    console.error("\nAdmin creation failed:", error.message);
  } finally {
    await mongoose.disconnect();
    rl.close();
  }
};

createAdmin();
