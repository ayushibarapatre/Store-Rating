const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const asyncHandler = require('express-async-handler');
const User = require('../models/user');
const { isValidName, isValidEmail, isValidPassword, isValidAddress } = require('../utils/validation');

// register (normal user)
router.post('/signup', asyncHandler(async (req, res) => {
  const { name, email, password, address } = req.body;
  if (!isValidName(name)) return res.status(400).json({ message: 'Name must be 20-60 characters' });
  if (!isValidEmail(email)) return res.status(400).json({ message: 'Invalid email' });
  if (!isValidPassword(password)) return res.status(400).json({ message: 'Password must be 8-16 chars, include uppercase and special char' });
  if (!isValidAddress(address)) return res.status(400).json({ message: 'Address too long' });

  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) return res.status(400).json({ message: 'Email already registered' });

  const salt = await bcrypt.genSalt(10);
  const passwordHash = await bcrypt.hash(password, salt);

  const user = await User.create({ name: name.trim(), email: email.toLowerCase(), passwordHash, address, role: 'user' });
  const token = jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '7d' });
  res.status(201).json({ token, user: { id: user._id, name: user.name, email: user.email, role: user.role } });
}));

// login
router.post('/login', asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ message: 'Email and password required' });
  const user = await User.findOne({ email: email.toLowerCase() });
  if (!user) return res.status(401).json({ message: 'Invalid credentials' });
  const isMatch = await bcrypt.compare(password, user.passwordHash);
  if (!isMatch) return res.status(401).json({ message: 'Invalid credentials' });
  const token = jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '7d' });
  res.json({ token, user: { id: user._id, name: user.name, email: user.email, role: user.role } });
}));

// change password (authenticated)
const { protect } = require('../middleware/auth');
router.put('/change-password', protect, asyncHandler(async (req, res) => {
  const { oldPassword, newPassword } = req.body;
  if (!oldPassword || !newPassword) return res.status(400).json({ message: 'Old and new password required' });
  if (!isValidPassword(newPassword)) return res.status(400).json({ message: 'New password invalid' });

  const user = await User.findById(req.user._id);
  const isMatch = await bcrypt.compare(oldPassword, user.passwordHash);
  if (!isMatch) return res.status(401).json({ message: 'Old password incorrect' });

  const salt = await bcrypt.genSalt(10);
  user.passwordHash = await bcrypt.hash(newPassword, salt);
  await user.save();
  res.json({ message: 'Password updated' });
}));

module.exports = router;
