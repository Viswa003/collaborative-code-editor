const passport = require('passport');
const LocalStrategy = require('passport-local').Strategy;
const bcrypt = require('bcryptjs');
const { User } = require('../models/User');

passport.use(
  new LocalStrategy(async (username, password, done) => {
    try {
      const normalized = String(username || '').trim().toLowerCase();
      if (!normalized || !password) {
        return done(null, false, { message: 'Username and password are required.' });
      }

      const user = await User.findOne({ usernameLower: normalized });
      if (!user) {
        return done(null, false, { message: 'Invalid username or password.' });
      }

      const isValid = await bcrypt.compare(password, user.password);
      if (!isValid) {
        return done(null, false, { message: 'Invalid username or password.' });
      }

      return done(null, user);
    } catch (error) {
      return done(error);
    }
  })
);

passport.serializeUser((user, done) => {
  done(null, user.id);
});

passport.deserializeUser(async (id, done) => {
  try {
    const user = await User.findById(id);
    done(null, user || false);
  } catch (error) {
    done(error);
  }
});

module.exports = passport;
