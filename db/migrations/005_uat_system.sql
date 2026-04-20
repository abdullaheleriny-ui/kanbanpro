-- UAT System: Client Access & Feedback
ALTER TABLE cards ADD COLUMN IF NOT EXISTS uat_status VARCHAR(20) DEFAULT NULL;
ALTER TABLE comments ADD COLUMN IF NOT EXISTS type VARCHAR(20) DEFAULT 'comment';
CREATE INDEX IF NOT EXISTS idx_cards_uat_status ON cards(uat_status);
CREATE INDEX IF NOT EXISTS idx_comments_type ON comments(type);
