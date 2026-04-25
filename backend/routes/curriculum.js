const express = require('express');
const router  = express.Router();
const Subject = require('../models/Subject');
const Topic   = require('../models/Topic');

// ── SUBJECTS ──────────────────────────────────────────

// Get all subjects (optionally filter by dept)
router.get('/subjects', async (req, res) => {
  try {
    const filter = req.query.dept ? { department: req.query.dept.toLowerCase() } : {};
    const subjects = await Subject.find(filter).sort({ name: 1 });
    res.json({ subjects });
  } catch (err) { res.status(500).json({ message: 'Server error', error: err.message }); }
});

// Add a subject
router.post('/subjects', async (req, res) => {
  try {
    const { name, department } = req.body;
    if (!name || !department) return res.status(400).json({ message: 'Name and department required!' });
    const existing = await Subject.findOne({ name, department: department.toLowerCase() });
    if (existing) return res.status(400).json({ message: 'Subject already exists for this department!' });
    const subject = new Subject({ name, department: department.toLowerCase() });
    await subject.save();
    res.json({ message: 'Subject added!', subject });
  } catch (err) { res.status(500).json({ message: 'Server error', error: err.message }); }
});

// Update a subject
router.put('/subjects/:id', async (req, res) => {
  try {
    const { name, department } = req.body;
    const subject = await Subject.findByIdAndUpdate(
      req.params.id,
      { name, department: department.toLowerCase() },
      { new: true }
    );
    if (!subject) return res.status(404).json({ message: 'Subject not found!' });
    res.json({ message: 'Subject updated!', subject });
  } catch (err) { res.status(500).json({ message: 'Server error', error: err.message }); }
});

// Delete a subject (also deletes its topics)
router.delete('/subjects/:id', async (req, res) => {
  try {
    const subject = await Subject.findByIdAndDelete(req.params.id);
    if (!subject) return res.status(404).json({ message: 'Subject not found!' });
    await Topic.deleteMany({ subject: subject.name, dept: subject.department });
    res.json({ message: 'Subject and its topics deleted!' });
  } catch (err) { res.status(500).json({ message: 'Server error', error: err.message }); }
});

// ── TOPICS ────────────────────────────────────────────

// Get topics by subject
router.get('/topics', async (req, res) => {
  try {
    const { subject, dept } = req.query;
    if (!subject) return res.status(400).json({ message: 'Subject required!' });
    const filter = { subject };
    if (dept) filter.dept = dept.toLowerCase();
    const topics = await Topic.find(filter).sort({ name: 1 });
    res.json({ topics });
  } catch (err) { res.status(500).json({ message: 'Server error', error: err.message }); }
});

// Add a topic
router.post('/topics', async (req, res) => {
  try {
    const { name, subject, dept } = req.body;
    if (!name || !subject || !dept) return res.status(400).json({ message: 'Name, subject and dept required!' });
    const existing = await Topic.findOne({ name, subject });
    if (existing) return res.status(400).json({ message: 'Topic already exists for this subject!' });
    const topic = new Topic({ name, subject, dept: dept.toLowerCase() });
    await topic.save();
    res.json({ message: 'Topic added!', topic });
  } catch (err) { res.status(500).json({ message: 'Server error', error: err.message }); }
});

// Update a topic
router.put('/topics/:id', async (req, res) => {
  try {
    const { name, subject, dept } = req.body;
    const topic = await Topic.findByIdAndUpdate(
      req.params.id,
      { name, subject, dept: dept.toLowerCase() },
      { new: true }
    );
    if (!topic) return res.status(404).json({ message: 'Topic not found!' });
    res.json({ message: 'Topic updated!', topic });
  } catch (err) { res.status(500).json({ message: 'Server error', error: err.message }); }
});

// Delete a topic
router.delete('/topics/:id', async (req, res) => {
  try {
    const topic = await Topic.findByIdAndDelete(req.params.id);
    if (!topic) return res.status(404).json({ message: 'Topic not found!' });
    res.json({ message: 'Topic deleted!' });
  } catch (err) { res.status(500).json({ message: 'Server error', error: err.message }); }
});

module.exports = router;