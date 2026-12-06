-- Add editable WhatsApp messages sent after an administrator changes a ticket status.
INSERT INTO bot_settings (key, value) VALUES
  ('ticket_status_open_message', 'Your ticket {ticket} is now open. Category: {category}.'),
  ('ticket_status_in_progress_message', 'Your ticket {ticket} has been in progress. Category: {category}.'),
  ('ticket_status_resolved_message', 'Your ticket {ticket} has been resolved. Category: {category}.')
ON CONFLICT (key) DO NOTHING;
