// A very small file-backed collection store. It keeps everything in memory and
// flushes to disk after each write (temp file + rename so a crash can't corrupt it).
// The API mirrors what you'd expect from a Mongo collection so it is easy to swap out.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DB_FILE = path.join(__dirname, '..', '..', 'data', 'db.json');

let data = { users: [], notes: [], messages: [] };

try {
  if (fs.existsSync(DB_FILE)) {
    data = { ...data, ...JSON.parse(fs.readFileSync(DB_FILE, 'utf8')) };
  }
} catch (err) {
  console.error('[db] could not read db.json, starting empty:', err.message);
}

function flush() {
  const tmp = DB_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
  fs.renameSync(tmp, DB_FILE);
}

function collection(name) {
  return {
    insert(doc) {
      const record = { id: crypto.randomUUID(), createdAt: new Date().toISOString(), ...doc };
      data[name].push(record);
      flush();
      return record;
    },
    find(predicate = () => true) {
      return data[name].filter(predicate);
    },
    findOne(predicate) {
      return data[name].find(predicate) || null;
    },
    findById(id) {
      return data[name].find((d) => d.id === id) || null;
    },
    update(id, changes) {
      const doc = data[name].find((d) => d.id === id);
      if (!doc) return null;
      Object.assign(doc, changes);
      flush();
      return doc;
    },
    remove(id) {
      const idx = data[name].findIndex((d) => d.id === id);
      if (idx === -1) return false;
      data[name].splice(idx, 1);
      flush();
      return true;
    },
  };
}

module.exports = {
  users: collection('users'),
  notes: collection('notes'),
  messages: collection('messages'),
};
