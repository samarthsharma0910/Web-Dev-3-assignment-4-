const express = require('express');
const AppError = require('../utils/appError');
const { users, notes } = require('../db/store');
const publicUser = require('../utils/publicUser');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate, authorize('admin'));

router.get('/users', (req, res) => {
  res.json({ users: users.find().map(publicUser) });
});

router.delete('/users/:id', (req, res, next) => {
  try {
    if (req.params.id === req.user.id) throw new AppError(400, "You can't delete your own admin account");
    if (!users.remove(req.params.id)) throw new AppError(404, 'User not found');
    // clean up their notes too
    notes.find((n) => n.owner === req.params.id).forEach((n) => notes.remove(n.id));
    res.json({ message: 'User and their notes removed' });
  } catch (err) { next(err); }
});

module.exports = router;
