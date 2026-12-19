function requireAuth(req, res, next) {
  if (req.isAuthenticated && req.isAuthenticated() && req.user) {
    return next();
  }
  return res.status(401).json({
    status: 'failure',
    message: 'Authentication required. Please log in.',
  });
}

module.exports = { requireAuth };
