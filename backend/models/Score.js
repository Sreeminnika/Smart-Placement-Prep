const mongoose = require('mongoose');

const scoreSchema = new mongoose.Schema({
  email:   { type: String, required: true },
  topic:   { type: String, required: true },
  subject: { type: String, required: true },
  score:   { type: Number, required: true },
  total:   { type: Number, required: true },
  pct:     { type: Number, required: true }
}, { timestamps: true });

module.exports = mongoose.model('Score', scoreSchema);