CREATE TABLE IF NOT EXISTS dashboard_admins(
  user_id TEXT PRIMARY KEY REFERENCES users(id),
  granted_at INTEGER NOT NULL,
  granted_by TEXT NOT NULL DEFAULT 'bootstrap'
);
INSERT OR IGNORE INTO dashboard_admins(user_id,granted_at,granted_by)
SELECT id,created_at,'bootstrap'
FROM users
WHERE role='manager'
ORDER BY created_at ASC
LIMIT 1;
