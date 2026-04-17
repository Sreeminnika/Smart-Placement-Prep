const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  fullname:   { type: String, required: true },
  regno:      { type: String, required: true, unique: true },
  email:      { type: String, required: true, unique: true },
  department: { type: String, required: true },
  password:   { type: String, required: true }
}, { timestamps: true });

module.exports = mongoose.model('User', userSchema);