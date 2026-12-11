const express = require('express');
const AppError = require('../utils/appError');
const bus = require('../events/appEvents');
const { notes } = require('../db/store');
const { authenticate } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate); // every notes route needs a valid token

// Loads a note and makes sure the caller is allowed to touch it.
function getOwnedNote(req) {
  const note = notes.findById(req.params.id);
  if (!note) throw new AppError(404, 'Note not found');
  if (note.owner !== req.user.id && req.user.role !== 'admin') {
    throw new AppError(403, 'You can only access your own notes');
  }
  return note;
}

function validateNote({ title, content }, partial = false) {
  if (!partial || title !== undefined) {
    if (typeof title !== 'string' || !title.trim()) throw new AppError(400, 'Title is required');
    if (title.length > 120) throw new AppError(400, 'Title must be 120 characters or fewer');
  }
  if (!partial || content !== undefined) {
    if (typeof content !== 'string' || !content.trim()) throw new AppError(400, 'Content is required');
    if (content.length > 5000) throw new AppError(400, 'Content must be 5000 characters or fewer');
  }
}

// Create
router.post('/', (req, res, next) => {
  try {
    validateNote(req.body || {});
    const { title, content } = req.body;
    const note = notes.insert({ title: title.trim(), content: content.trim(), owner: req.user.id, updatedAt: null });
    bus.emit('note:created', note);
    res.status(201).json({ message: 'Note created', note });
  } catch (err) { next(err); }
});

// Read all (admins can pass ?all=true to see everyone's notes)
router.get('/', (req, res) => {
  const seeAll = req.user.role === 'admin' && req.query.all === 'true';
  const list = notes.find((n) => seeAll || n.owner === req.user.id);
  res.json({ count: list.length, notes: list });
});

// Read one
router.get('/:id', (req, res, next) => {
  try { res.json({ note: getOwnedNote(req) }); } catch (err) { next(err); }
});

// Update
router.put('/:id', (req, res, next) => {
  try {
    const note = getOwnedNote(req);
    const body = req.body || {};
    if (body.title === undefined && body.content === undefined) throw new AppError(400, 'Nothing to update');
    validateNote(body, true);
    const changes = { updatedAt: new Date().toISOString() };
    if (body.title !== undefined) changes.title = body.title.trim();
    if (body.content !== undefined) changes.content = body.content.trim();
    res.json({ message: 'Note updated', note: notes.update(note.id, changes) });
  } catch (err) { next(err); }
});

// Delete
router.delete('/:id', (req, res, next) => {
  try {
    const note = getOwnedNote(req);
    notes.remove(note.id);
    bus.emit('note:deleted', note);
    res.json({ message: 'Note deleted' });
  } catch (err) { next(err); }
});

module.exports = router;
