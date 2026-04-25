const express = require('express');
const router  = express.Router();
const Score   = require('../../models/Score');
const Note    = require('../models/Note');
const Groq    = require('groq-sdk');
const groq    = new Groq({ apiKey: process.env.GROQ_API_KEY });
const path    = require('path');
const fs      = require('fs');

// ── MULTER SETUP ──────────────────────────────────────
const multer = require('multer');

const uploadDir = path.join(__dirname, '../uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir);

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    // Save as topic name (sanitized) + .pdf
    const topic    = (req.body.topic || 'file').replace(/[^a-z0-9]/gi, '_');
    const filename = topic + '_' + Date.now() + '.pdf';
    cb(null, filename);
  }
});

const upload = multer({
  storage,
  fileFilter: function (req, file, cb) {
    if (file.mimetype === 'application/pdf') {
      cb(null, true);
    } else {
      cb(new Error('Only PDF files are allowed!'), false);
    }
  },
  limits: { fileSize: 10 * 1024 * 1024 } // 10MB max
});

// ── SCORES ────────────────────────────────────────────

router.post('/save-score', async (req, res) => {
  try {
    const { email, topic, subject, score, total, pct } = req.body;
    const newScore = new Score({ email, topic, subject, score, total, pct });
    await newScore.save();
    res.json({ message: 'Score saved!' });
  } catch (err) { res.status(500).json({ message: 'Server error', error: err.message }); }
});

router.get('/performance/:email', async (req, res) => {
  try {
    const scores = await Score.find({ email: req.params.email }).sort({ createdAt: -1 });
    res.json({ scores });
  } catch (err) { res.status(500).json({ message: 'Server error', error: err.message }); }
});

// ── NOTES ─────────────────────────────────────────────

router.post('/add-note', async (req, res) => {
  try {
    const { topic, subject, department, content } = req.body;
    const existing = await Note.findOne({ topic });
    if (existing) {
      existing.content = content;
      await existing.save();
      return res.json({ message: 'Note updated!' });
    }
    const note = new Note({ topic, subject, department, content });
    await note.save();
    res.json({ message: 'Note added!' });
  } catch (err) { res.status(500).json({ message: 'Server error', error: err.message }); }
});

router.get('/note/:topic', async (req, res) => {
  try {
    const note = await Note.findOne({ topic: decodeURIComponent(req.params.topic) });
    if (!note) return res.status(404).json({ message: 'No notes found' });
    res.json({ note });
  } catch (err) { res.status(500).json({ message: 'Server error', error: err.message }); }
});

router.get('/all-notes', async (req, res) => {
  try {
    const notes = await Note.find().sort({ createdAt: -1 });
    res.json({ notes });
  } catch (err) { res.status(500).json({ message: 'Server error', error: err.message }); }
});

router.delete('/delete-note/:id', async (req, res) => {
  try {
    await Note.findByIdAndDelete(req.params.id);
    res.json({ message: 'Note deleted successfully!' });
  } catch (err) { res.status(500).json({ message: 'Server error', error: err.message }); }
});

// ── PDF UPLOAD ────────────────────────────────────────

// Upload PDF for a topic
router.post('/upload-pdf', upload.single('pdf'), async (req, res) => {
  try {
    const { topic, subject, department } = req.body;
    if (!req.file) return res.status(400).json({ message: 'No PDF file uploaded!' });
    if (!topic)    return res.status(400).json({ message: 'Topic is required!' });

    // Save PDF filename in the note record
    const existing = await Note.findOne({ topic });
    if (existing) {
      // Delete old PDF if exists
      if (existing.pdfFile) {
        const oldPath = path.join(uploadDir, existing.pdfFile);
        if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
      }
      existing.pdfFile = req.file.filename;
      await existing.save();
      return res.json({ message: 'PDF updated successfully!', filename: req.file.filename });
    }

    // Create new note record with PDF
    const note = new Note({
      topic,
      subject:    subject    || topic,
      department: department || 'general',
      content:    '',
      pdfFile:    req.file.filename
    });
    await note.save();
    res.json({ message: 'PDF uploaded successfully!', filename: req.file.filename });
  } catch (err) { res.status(500).json({ message: 'Server error', error: err.message }); }
});

// Get PDF for a topic
router.get('/pdf/:topic', async (req, res) => {
  try {
    const note = await Note.findOne({ topic: decodeURIComponent(req.params.topic) });
    if (!note || !note.pdfFile) return res.status(404).json({ message: 'No PDF found for this topic' });

    const filePath = path.join(uploadDir, note.pdfFile);
    if (!fs.existsSync(filePath)) return res.status(404).json({ message: 'PDF file missing on server' });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'inline; filename="' + note.pdfFile + '"');
    fs.createReadStream(filePath).pipe(res);
  } catch (err) { res.status(500).json({ message: 'Server error', error: err.message }); }
});

// Delete PDF for a topic
router.delete('/delete-pdf/:topic', async (req, res) => {
  try {
    const note = await Note.findOne({ topic: decodeURIComponent(req.params.topic) });
    if (!note || !note.pdfFile) return res.status(404).json({ message: 'No PDF found' });

    const filePath = path.join(uploadDir, note.pdfFile);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);

    note.pdfFile = undefined;
    await note.save();
    res.json({ message: 'PDF deleted successfully!' });
  } catch (err) { res.status(500).json({ message: 'Server error', error: err.message }); }
});

// ── AI QUESTIONS ──────────────────────────────────────

router.post('/generate-questions', async (req, res) => {
  try {
    const { topic, subject, content } = req.body;
    const prompt = `You are an expert placement preparation teacher.
Based on the following study notes about "${topic}" (subject: ${subject}), generate exactly 10 multiple choice questions. You MUST generate exactly 10, not 9, not 11. Each time generate completely different and unique questions. Do not repeat previous questions.

Study Notes:
${content}

Rules:
- Each question must have 4 options (A, B, C, D)
- Only one correct answer
- Questions should be placement interview relevant
- Return ONLY a JSON array, no extra text

Format:
[
  {
    "q": "Question text here?",
    "opts": ["Option A", "Option B", "Option C", "Option D"],
    "ans": 0
  }
]
(ans is the index of correct option: 0=A, 1=B, 2=C, 3=D)`;

    const completion = await groq.chat.completions.create({
      messages: [{ role: 'user', content: prompt }],
      model: 'llama-3.1-8b-instant',
      temperature: 0.9,
      max_tokens: 3000
    });

    const text      = completion.choices[0].message.content;
    const jsonMatch = text.match(/\[[\s\S]*\]/);
    if (!jsonMatch) return res.status(500).json({ message: 'AI response format error' });
    const questions = JSON.parse(jsonMatch[0]);
    res.json({ questions });
  } catch (err) { res.status(500).json({ message: 'AI error', error: err.message }); }
});

module.exports = router;
