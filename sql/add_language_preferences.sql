-- Store each member's WhatsApp language choice and editable Hindi bot messages.
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS language text
  CHECK (language IS NULL OR language IN ('en', 'hi'));

ALTER TABLE bot_settings
  ADD COLUMN IF NOT EXISTS value_hi text NOT NULL DEFAULT '';

ALTER TABLE qa_node ADD COLUMN IF NOT EXISTS title_hi varchar(24);
ALTER TABLE qa_node ADD COLUMN IF NOT EXISTS description_hi varchar(72);
ALTER TABLE qa_node ADD COLUMN IF NOT EXISTS prompt_hi text;

INSERT INTO bot_settings (key, value, value_hi) VALUES
  ('change_language_label', 'Change language', 'भाषा बदलें'),
  ('english_language_label', 'English', 'English'),
  ('hindi_language_label', 'हिन्दी', 'हिन्दी')
ON CONFLICT (key) DO NOTHING;

UPDATE bot_settings SET value_hi = 'भाषा बदलें'
 WHERE key = 'change_language_label' AND value_hi = '';
UPDATE bot_settings SET value_hi = 'English'
 WHERE key = 'english_language_label' AND value_hi = '';
UPDATE bot_settings SET value_hi = 'हिन्दी'
 WHERE key = 'hindi_language_label' AND value_hi = '';
