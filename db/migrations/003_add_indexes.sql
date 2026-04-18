-- Performance indexes for frequently queried columns
CREATE INDEX IF NOT EXISTS idx_cards_due_date ON cards(due_date);
CREATE INDEX IF NOT EXISTS idx_card_labels_card_id ON card_labels(card_id);
CREATE INDEX IF NOT EXISTS idx_card_labels_label_id ON card_labels(label_id);
CREATE INDEX IF NOT EXISTS idx_card_assignments_card_id ON card_assignments(card_id);
CREATE INDEX IF NOT EXISTS idx_card_assignments_user_id ON card_assignments(user_id);
CREATE INDEX IF NOT EXISTS idx_comments_card_id ON comments(card_id);
CREATE INDEX IF NOT EXISTS idx_checklists_card_id ON checklists(card_id);
CREATE INDEX IF NOT EXISTS idx_checklist_items_checklist_id ON checklist_items(checklist_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_is_read ON notifications(is_read);
CREATE INDEX IF NOT EXISTS idx_activities_board_id_created_at ON activities(board_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_activities_card_id ON activities(card_id);
CREATE INDEX IF NOT EXISTS idx_custom_fields_board_id ON custom_fields(board_id);
CREATE INDEX IF NOT EXISTS idx_custom_field_values_card_id ON custom_field_values(card_id);
CREATE INDEX IF NOT EXISTS idx_lists_board_id_position ON lists(board_id, position);
CREATE INDEX IF NOT EXISTS idx_cards_list_id_position ON cards(list_id, position);
