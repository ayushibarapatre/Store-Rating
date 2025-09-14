const mongoose = require('mongoose');
const validator = require('validator');

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, minlength: 20, maxlength: 60 },
  email: { type: String, required: true, unique: true, lowercase: true, validate: validator.isEmail },
  passwordHash: { type: String, required: true },
  address: { type: String, maxlength: 400, default: '' },
  role: { type: String, enum: ['admin', 'user', 'owner'], default: 'user' }
}, { timestamps: true });

module.exports = mongoose.model('User', userSchema);
