ALTER TABLE commands ADD COLUMN device_id TEXT;
CREATE INDEX IF NOT EXISTS idx_commands_device_status ON commands(device_id,status,created_at);
