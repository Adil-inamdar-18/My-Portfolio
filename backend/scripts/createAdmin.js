
import dotenv from "dotenv";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { createInterface } from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";

import connectDB from "../config/db.js";
import Admin from "../models/Admin.js";

dotenv.config();

const rl = createInterface({ input, output });

const createAdmin = async () => {
  try {
    await connectDB();

    const existingAdmin = await Admin.findOne();

    if (existingAdmin) {
      console.log("An admin account already exists. No new account created.");
      return;
    }

    const name = (await rl.question("Enter admin name: ")).trim();
    const email = (await rl.question("Enter admin email: ")).trim().toLowerCase();
    const password = await rl.question("Enter admin password: ");

    if (!name || !email || !password) {
      console.log("All fields are required.");
      return;
    }

    if (password.length < 12) {
      console.log("Password must contain at least 12 characters.");
      return;
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    await Admin.create({
      name,
      email,
      password: hashedPassword,
    });

    console.log("Admin account created successfully.");
  } catch (error) {
    console.error("Admin creation failed:", error.message);
  } finally {
    rl.close();
    await mongoose.disconnect();
  }
};

createAdmin();
