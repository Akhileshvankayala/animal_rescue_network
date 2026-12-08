const express = require('express');
const bcrypt = require('bcryptjs');
const rescueStore = require('../rescueStore');
const { requireAuth, signToken } = require('../middleware/auth');

const router = express.Router();

router.post('/register', async (req, res) => {
  try {
    const { name, email, password, role, phone, hospitalName, hospitalAddress } = req.body;
    if (!name || !email || !password || !role) {
      return res.status(400).json({ error: 'name, email, password, and role are required' });
    }
    if (!['admin', 'volunteer', 'hospital', 'organization'].includes(role)) {
      return res.status(400).json({ error: 'Invalid role' });
    }
    const existing = await rescueStore.findUserByEmail(email);
    if (existing) {
      return res.status(409).json({ error: 'Email already registered' });
    }
    const user = await rescueStore.createUser({
      name,
      email,
      password,
      role,
      phone,
      hospitalName,
      hospitalAddress,
    });
    const token = signToken(user);
    res.status(201).json({ token, user });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }
    const rawUser = await rescueStore.findUserByEmail(email);
    if (!rawUser) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }
    const valid = await bcrypt.compare(password, rawUser.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }
    const user = rescueStore.sanitizeUser(rawUser);
    const token = signToken(user);
    res.json({ token, user });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/me', requireAuth, async (req, res) => {
  try {
    const rawUser = await rescueStore.findUserById(req.user.id);
    if (!rawUser) {
      return res.status(404).json({ error: 'User not found' });
    }
    res.json({ user: rescueStore.sanitizeUser(rawUser) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/complete-training', requireAuth, async (req, res) => {
  try {
    const user = await rescueStore.completeTraining(req.user.id);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    res.json({ user });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/directory', requireAuth, async (_req, res) => {
  try {
    const [organizationMembers, hospitals, volunteers] = await Promise.all([
      rescueStore.listUsersByRole('organization'),
      rescueStore.listUsersByRole('hospital'),
      rescueStore.listUsersByRole('volunteer'),
    ]);
    res.json({ organizationMembers, hospitals, volunteers });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
