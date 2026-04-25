const mongoose = require('mongoose');

const topicSchema = new mongoose.Schema({
  name:    { type: String, required: true },
  subject: { type: String, required: true },
  dept:    { type: String, required: true }
}, { timestamps: true });

module.exports = mongoose.model('Topic', topicSchema);