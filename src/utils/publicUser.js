// Never send password hashes (or lock counters) back to the client.
module.exports = function publicUser(u) {
  return { id: u.id, username: u.username, email: u.email, role: u.role, createdAt: u.createdAt };
};
