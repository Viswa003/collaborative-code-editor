const express = require('express');
const bcrypt = require('bcryptjs');
const passport = require('passport');
const { User, pickColorForName } = require('../models/User');

const router = express.Router();

router.post('/signup', async (req, res) => {
  try {
    const rawUsername = String(req.body?.username || '').trim();
    const password = String(req.body?.password || '');

    if (rawUsername.length < 2 || rawUsername.length > 30) {
      return res.status(400).json({
        status: 'failure',
        message: 'Username must be between 2 and 30 characters.',
      });
    }

    if (!/^[a-zA-Z0-9._-]+$/.test(rawUsername)) {
      return res.status(400).json({
        status: 'failure',
        message: 'Username can only contain letters, numbers, dots, underscores, and hyphens.',
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        status: 'failure',
        message: 'Password must be at least 6 characters long.',
      });
    }

    const usernameLower = rawUsername.toLowerCase();
    const existing = await User.findOne({ usernameLower });
    if (existing) {
      return res.status(409).json({
        status: 'failure',
        message: 'That username is already taken.',
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = new User({
      username: rawUsername,
      usernameLower,
      password: hashedPassword,
      color: pickColorForName(rawUsername),
    });

    await user.save();

    req.login(user, (err) => {
      if (err) {
        return res.status(500).json({
          status: 'error',
          message: 'Account created, but automatic login failed.',
        });
      }
      return res.status(201).json({
        status: 'success',
        user: user.toSafeObject(),
      });
    });
  } catch (error) {
    console.error('[auth] signup error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Unable to create account. Please try again.',
    });
  }
});

router.post('/login', (req, res, next) => {
  passport.authenticate('local', (err, user, info) => {
    if (err) {
      console.error('[auth] login error:', err);
      return res.status(500).json({
        status: 'error',
        message: 'Authentication failed due to a server error.',
      });
    }
    if (!user) {
      return res.status(401).json({
        status: 'failure',
        message: info?.message || 'Invalid username or password.',
      });
    }
    req.login(user, (loginErr) => {
      if (loginErr) {
        return res.status(500).json({
          status: 'error',
          message: 'Failed to establish session.',
        });
      }
      return res.json({
        status: 'success',
        user: user.toSafeObject(),
      });
    });
  })(req, res, next);
});

function handleLogout(req, res, next) {
  req.logout((err) => {
    if (err) return next(err);
    if (req.session) {
      req.session.destroy(() => {
        res.clearCookie('connect.sid', {
          httpOnly: true,
          sameSite: process.env.COOKIE_SAMESITE || (process.env.NODE_ENV === 'production' ? 'none' : 'lax'),
          secure: process.env.NODE_ENV === 'production',
        });
        return res.json({ status: 'success' });
      });
    } else {
      return res.json({ status: 'success' });
    }
  });
}

router.post('/logout', handleLogout);
router.get('/logout', handleLogout);

router.get('/me', (req, res) => {
  if (req.isAuthenticated && req.isAuthenticated() && req.user) {
    return res.json({
      status: 'success',
      authenticated: true,
      user: req.user.toSafeObject(),
    });
  }
  return res.json({
    status: 'success',
    authenticated: false,
    user: null,
  });
});

// Legacy alias
router.get('/checkAuth', (req, res) => {
  if (req.isAuthenticated && req.isAuthenticated() && req.user) {
    return res.json({
      authenticated: true,
      username: req.user.username,
      user: req.user.toSafeObject(),
    });
  }
  return res.json({ authenticated: false, user: null });
});

module.exports = router;
