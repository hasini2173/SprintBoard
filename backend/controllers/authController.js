const jwt = require("jsonwebtoken");
const User = require("../models/User");

const COOKIE_NAME = "sprintboard_token";
const SESSION_DURATION_MS = 7 * 24 * 60 * 60 * 1000;

const cookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/",
});

const createSession = (user, res) => {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    throw new Error("JWT_SECRET must be configured with at least 32 characters");
  }

  const token = jwt.sign(
    { sub: user._id.toString() },
    process.env.JWT_SECRET,
    { expiresIn: "7d" }
  );
  res.cookie(COOKIE_NAME, token, {
    ...cookieOptions(),
    maxAge: SESSION_DURATION_MS,
  });
};

const validateCredentials = ({ name, email, password }, includeName = false) => {
  if (
    (includeName && (typeof name !== "string" || !name.trim())) ||
    typeof email !== "string" ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
    typeof password !== "string" ||
    password.length < 8 ||
    Buffer.byteLength(password, "utf8") > 72
  ) {
    return "Enter a valid name, email, and password (8-72 bytes).";
  }
  return null;
};

exports.register = async (req, res) => {
  try {
    const body = req.body || {};
    const validationMessage = validateCredentials(body, true);
    if (validationMessage) {
      return res.status(400).json({ success: false, message: validationMessage });
    }

    const email = body.email.trim().toLowerCase();
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "An account with this email already exists.",
      });
    }

    const user = await User.create({
      name: body.name.trim(),
      email,
      password: body.password,
    });
    createSession(user, res);

    return res.status(201).json({
      success: true,
      data: { user: user.toJSON() },
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "An account with this email already exists.",
      });
    }
    return res.status(500).json({
      success: false,
      message: error.message || "Unable to create your account.",
    });
  }
};

exports.login = async (req, res) => {
  try {
    const body = req.body || {};
    const validationMessage = validateCredentials(body);
    if (validationMessage) {
      return res.status(400).json({ success: false, message: validationMessage });
    }

    const user = await User.findOne({ email: body.email.trim().toLowerCase() })
      .select("+password");
    const passwordMatches = user
      ? await user.comparePassword(body.password)
      : false;

    if (!user || !passwordMatches) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    createSession(user, res);
    return res.status(200).json({
      success: true,
      data: { user: user.toJSON() },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || "Unable to sign in.",
    });
  }
};

exports.logout = (req, res) => {
  res.clearCookie(COOKIE_NAME, cookieOptions());
  res.status(200).json({ success: true, message: "Signed out successfully." });
};

exports.getProfile = (req, res) => {
  res.status(200).json({ success: true, data: { user: req.user.toJSON() } });
};

exports.updateProfile = async (req, res) => {
  try {
    const body = req.body || {};
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const email = typeof body.email === "string"
      ? body.email.trim().toLowerCase()
      : "";

    if (
      !name ||
      name.length > 80 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid name and email address.",
      });
    }

    const user = await User.findByIdAndUpdate(
      req.user._id,
      { name, email },
      { new: true, runValidators: true }
    );

    return res.status(200).json({
      success: true,
      data: { user: user.toJSON() },
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "An account with this email already exists.",
      });
    }
    return res.status(500).json({
      success: false,
      message: "Unable to update your profile.",
    });
  }
};
