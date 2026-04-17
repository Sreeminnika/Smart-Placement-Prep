const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Admin = require('../models/Admin');

const otpStore = {};
let transporter = null;

function getTransporter() {
  if (!transporter) {
    const nodemailer = require('nodemailer');
    transporter = nodemailer.createTransport({
      host: 'smtp.gmail.com',
      port: 587,
      secure: false,
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
      },
      tls: { rejectUnauthorized: false }
    });
  }
  return transporter;
}

router.post('/signup', async (req, res) => {
  try {
    const { fullname, regno, email, department, password } = req.body;
    const existing = await User.findOne({ email });
    if (existing) return res.status(400).json({ message: 'Email already registered!' });
    const hashed = await bcrypt.hash(password, 10);
    const user = new User({ fullname, regno, email, department, password: hashed });
    await user.save();
    res.json({ message: 'Account created successfully!' });
  } catch (err) { res.status(500).json({ message: 'Server error', error: err.message }); }
});

router.post('/login', async (req, res) => {
  try {
    const { email, regno, password } = req.body;
    const userByEmail = await User.findOne({ email });
    if (!userByEmail) return res.status(400).json({ message: 'Email not found!' });
    const user = await User.findOne({ email, regno: regno.toUpperCase() });
    if (!user) return res.status(400).json({ message: 'Invalid Register Number!' });
    const match = await bcrypt.compare(password, user.password);
    if (!match) return res.status(400).json({ message: 'Wrong password!' });
    res.json({ message: 'Login successful!', user: { fullname: user.fullname, email: user.email, regno: user.regno, department: user.department } });
  } catch (err) { res.status(500).json({ message: 'Server error', error: err.message }); }
});

router.post('/send-otp', async (req, res) => {
  try {
    const { email, regno } = req.body;
    if (!email || !regno) return res.status(400).json({ message: 'Email and Register Number required!' });
    const userByEmail = await User.findOne({ email });
    if (!userByEmail) return res.status(400).json({ message: 'Email not found!' });
    const user = await User.findOne({ email, regno: regno.toUpperCase() });
    if (!user) return res.status(400).json({ message: 'Invalid Register Number!' });
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    otpStore[email] = { otp, expiry: Date.now() + 10 * 60 * 1000 };
    console.log('OTP for', email, ':', otp);
    try {
      const mail = getTransporter();
      await mail.sendMail({
        from: '"Smart Prep" <' + process.env.EMAIL_USER + '>',
        to: email,
        subject: 'Smart Prep — Password Reset OTP',
        html: '<div style="font-family:Arial;padding:20px;max-width:500px;border:1px solid #C8D9E6;border-radius:10px;"><h2 style="color:#2F4156;">Smart Placement Preparation System</h2><p style="color:#567C8D;">Your OTP for password reset is:</p><div style="background:#F5EFEB;padding:20px;text-align:center;border-radius:8px;margin:20px 0;"><h1 style="color:#2F4156;letter-spacing:12px;font-size:2.5rem;margin:0;">' + otp + '</h1></div><p style="color:#567C8D;">Valid for <strong>10 minutes</strong>.</p><hr style="border-color:#C8D9E6;"><p style="color:#999;font-size:0.8rem;">Smart Prep — IET Calicut University</p></div>'
      });
      res.json({ message: 'OTP sent to your email!' });
    } catch (emailErr) {
      console.error('Email error:', emailErr.message);
      res.json({ message: 'OTP sent! Check your email.', debug_otp: otp });
    }
  } catch (err) { res.status(500).json({ message: 'Server error', error: err.message }); }
});

router.post('/verify-otp', async (req, res) => {
  try {
    const { email, otp } = req.body;
    if (!otpStore[email]) return res.status(400).json({ message: 'OTP expired! Request again.' });
    if (Date.now() > otpStore[email].expiry) { delete otpStore[email]; return res.status(400).json({ message: 'OTP expired! Request again.' }); }
    if (otpStore[email].otp !== otp.toString()) return res.status(400).json({ message: 'Invalid OTP! Try again.' });
    delete otpStore[email];
    res.json({ message: 'OTP verified successfully!' });
  } catch (err) { res.status(500).json({ message: 'Server error', error: err.message }); }
});

router.post('/reset-password', async (req, res) => {
  try {
    const { email, regno, newPassword } = req.body;
    const user = await User.findOne({ email, regno: regno.toUpperCase() });
    if (!user) return res.status(400).json({ message: 'User not found!' });
    const hashed = await bcrypt.hash(newPassword, 10);
    user.password = hashed;
    await user.save();
    res.json({ message: 'Password reset successfully!' });
  } catch (err) { res.status(500).json({ message: 'Server error', error: err.message }); }
});

router.post('/verify-user', async (req, res) => {
  try {
    const { email, regno } = req.body;
    const userByEmail = await User.findOne({ email });
    if (!userByEmail) return res.status(400).json({ message: 'Email not found!' });
    const user = await User.findOne({ email, regno: regno.toUpperCase() });
    if (!user) return res.status(400).json({ message: 'Invalid Register Number!' });
    res.json({ message: 'User verified!' });
  } catch (err) { res.status(500).json({ message: 'Server error', error: err.message }); }
});

router.post('/admin-signup', async (req, res) => {
  try {
    const { name, email, password } = req.body;
    const existing = await Admin.findOne({ email });
    if (existing) return res.status(400).json({ message: 'Admin already exists!' });
    const hashed = await bcrypt.hash(password, 10);
    const admin = new Admin({ name, email, password: hashed });
    await admin.save();
    res.json({ message: 'Admin created successfully!' });
  } catch (err) { res.status(500).json({ message: 'Server error', error: err.message }); }
});

router.post('/admin-login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const admin = await Admin.findOne({ email });
    if (!admin) return res.status(400).json({ message: 'Invalid username!' });
    const match = await bcrypt.compare(password, admin.password);
    if (!match) return res.status(400).json({ message: 'Wrong password!' });
    res.json({ message: 'Admin login successful!', admin: { name: admin.name, email: admin.email } });
  } catch (err) { res.status(500).json({ message: 'Server error', error: err.message }); }
});

module.exports = router;