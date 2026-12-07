-- WhatsApp helpdesk bot: schema (PostgreSQL 14+)
-- Run: docker exec -i wa-postgres psql -U postgres < schema.sql
-- Safe to re-run on an existing database: nothing is dropped or overwritten.
-- Use MOCK data only while testing on free tiers or local Docker.

-- 1. users: allowlisted officials. Unknown numbers get no reply.
CREATE TABLE IF NOT EXISTS users (
  id      serial PRIMARY KEY,
  phone   text UNIQUE NOT NULL,            -- digits only, no "+", e.g. 919876543210
  name    text,                            -- used for {name} in the greeting
  role    smallint NOT NULL DEFAULT 1,     -- access level; compared with qa_node.min_role
  active  boolean NOT NULL DEFAULT true,
  language text CHECK (language IS NULL OR language IN ('en', 'hi')) -- NULL until member chooses a language
);
ALTER TABLE users ADD COLUMN IF NOT EXISTS language text CHECK (language IS NULL OR language IN ('en', 'hi'));

-- 2. qa_node: a question tree. Nodes with children are menus; a ticketing leaf has no children.
CREATE TABLE IF NOT EXISTS qa_node (
  id          serial PRIMARY KEY,
  parent_id   int REFERENCES qa_node(id),  -- NULL = top-level menu
  title       varchar(24) NOT NULL,        -- WhatsApp list row title limit
  title_hi    varchar(24),                 -- optional Hindi WhatsApp label
  description varchar(72),                 -- WhatsApp list row description limit
  description_hi varchar(72),              -- optional Hindi menu description
  answer      text,                        -- optional legacy/static answer; ticketing services use prompts instead
  prompt      text,                        -- optional menu or leaf prompt (max 1024 chars; supports {name} and {topic})
  prompt_hi   text,                        -- optional Hindi counterpart to prompt
  position    smallint NOT NULL DEFAULT 0, -- display order inside the parent
  min_role    smallint NOT NULL DEFAULT 1, -- minimum users.role allowed to see it
  status      text NOT NULL DEFAULT 'approved',  -- draft / approved / retired
  CHECK (id <> parent_id)
);
CREATE INDEX IF NOT EXISTS qa_node_parent_pos_idx ON qa_node (parent_id, position);
-- for databases created before the prompt column existed
ALTER TABLE qa_node ADD COLUMN IF NOT EXISTS prompt text;
ALTER TABLE qa_node ADD COLUMN IF NOT EXISTS title_hi varchar(24);
ALTER TABLE qa_node ADD COLUMN IF NOT EXISTS description_hi varchar(72);
ALTER TABLE qa_node ADD COLUMN IF NOT EXISTS prompt_hi text;

-- 3. sessions: one row per chat. Tracks where the user is in the tree.
CREATE TABLE IF NOT EXISTS sessions (
  id              serial PRIMARY KEY,
  user_id         int NOT NULL REFERENCES users(id),
  current_node_id int REFERENCES qa_node(id),            -- NULL = at the top menu
  status          text NOT NULL DEFAULT 'active',        -- active / closed
  closed_reason   text,                                  -- user / timeout
  last_activity   timestamptz NOT NULL DEFAULT now(),
  state           text NOT NULL DEFAULT 'menu',          -- menu / awaiting_query
  category_id     int REFERENCES qa_node(id),            -- end-of-tree node tapped, while waiting for the typed query
  category_label  text                                   -- full path of that node, or 'Other'
);
CREATE INDEX IF NOT EXISTS sessions_user_status_idx ON sessions (user_id, status);
-- at most one active session per user, even if messages arrive in parallel
CREATE UNIQUE INDEX IF NOT EXISTS one_active_session ON sessions (user_id) WHERE status = 'active';

-- 4. audit_log: who was served which answer and when. IDs only, never message text.
CREATE TABLE IF NOT EXISTS audit_log (
  id         bigserial PRIMARY KEY,
  user_id    int REFERENCES users(id),
  node_id    int REFERENCES qa_node(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 5. tickets: one row per escalated query (category button + typed text + phone).
--    Ticket number shown to the user is 'TKT-' || lpad(id::text, 6, '0').
CREATE TABLE IF NOT EXISTS tickets (
  id            serial PRIMARY KEY,
  user_id       int NOT NULL REFERENCES users(id),
  phone         text NOT NULL,
  category_id   int REFERENCES qa_node(id),
  category      text NOT NULL,                   -- title of the button the user tapped
  query_text    text NOT NULL,                   -- what the user typed (encrypt before production)
  status        text NOT NULL DEFAULT 'open',    -- open / in_progress / resolved
  wa_message_id text UNIQUE,                     -- stops duplicate tickets when a job is retried
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS tickets_status_idx ON tickets (status, created_at);

-- for databases created before these sessions columns existed
ALTER TABLE sessions ADD COLUMN IF NOT EXISTS state text NOT NULL DEFAULT 'menu';
ALTER TABLE sessions ADD COLUMN IF NOT EXISTS category_id int REFERENCES qa_node(id);
ALTER TABLE sessions ADD COLUMN IF NOT EXISTS category_label text;

-- 6. bot_settings: editable greeting, button labels and messages.
--    Changes go live within ~30 seconds, no restart needed.
CREATE TABLE IF NOT EXISTS bot_settings (
  key        text PRIMARY KEY,
  value      text NOT NULL,
  value_hi   text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE bot_settings ADD COLUMN IF NOT EXISTS value_hi text NOT NULL DEFAULT '';

-- 7. admin_users: accounts allowed to sign in to the admin frontend.
-- Passwords are stored as scrypt password hashes, never as plaintext.
CREATE TABLE IF NOT EXISTS admin_users (
  id            serial PRIMARY KEY,
  name          text NOT NULL,
  email         text NOT NULL,
  password_hash text NOT NULL,
  active        boolean NOT NULL DEFAULT true,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS admin_users_email_lower_idx
  ON admin_users (lower(email));

INSERT INTO bot_settings (key, value) VALUES
  ('greeting',            E'Hello {name}, welcome to the Helpdesk.\nHow can I help you today?'),
  ('change_language_label', 'Change language'),
  ('english_language_label', 'English'),
  ('hindi_language_label',   'हिन्दी'),
  ('menu_prompt',         'Please choose an option.'),
  ('submenu_prompt',      'Please choose an option for {topic}.'),  -- {topic} = title of the menu the user opened
  ('welcome_image_url',   ''),                 -- public https JPEG/PNG sent once at the start of a chat; empty = no image
  ('topics_button',       'View topics'),      -- max 20 chars
  ('options_button',      'View options'),     -- max 20 chars
  ('more_label',          'View more'),        -- max 24 chars
  ('back_label',          'Back'),             -- max 24 chars
  ('end_label',           'End chat'),         -- max 20 chars (also a list row, max 24)
  ('ask_another_label',   'Ask another'),      -- max 20 chars
  ('after_answer_prompt', 'What would you like to do next?'),
  ('ended_message',       'Chat ended. Send any message to start again.'),
  ('not_available',       'That option is no longer available.'),
  ('no_options',          'No options available.'),
  ('ask_query_prompt',    'Please type your query regarding {topic}.'),
  ('cancel_label',        'Cancel'),           -- max 20 chars
  ('ticket_confirmation', E'Your message has been escalated.\nTicket number: {ticket}\nCategory: {topic}\nOur team will get back to you.'),
  ('ticket_status_open_message', 'Your ticket {ticket} is now open. Category: {category}.'),
  ('ticket_status_in_progress_message', 'Your ticket {ticket} has been in progress. Category: {category}.'),
  ('ticket_status_resolved_message', 'Your ticket {ticket} has been resolved. Category: {category}.'),
  ('submit_label',        'Submit a Request'),  -- max 20 chars (3rd button on the first message)
  ('other_category',      'Other'),             -- category saved for Submit a Request tickets
  ('submit_prompt',       'Please write down your query.'),
  ('text_only_message',   'Please type your query as a text message.'),
  ('too_long_message',    'Your message is too long. Please shorten it and send again.')
ON CONFLICT (key) DO NOTHING;

UPDATE bot_settings SET value_hi = 'भाषा बदलें'
 WHERE key = 'change_language_label' AND value_hi = '';
UPDATE bot_settings SET value_hi = 'English'
 WHERE key = 'english_language_label' AND value_hi = '';
UPDATE bot_settings SET value_hi = 'हिन्दी'
 WHERE key = 'hindi_language_label' AND value_hi = '';

-- ---------------------------------------------------------------
-- Seed data for testing
-- ---------------------------------------------------------------

-- Inserted only when the users table is empty.
-- Replace 91XXXXXXXXXX with YOUR number (digits only, with country code)
-- and add it as a recipient on Meta's test number.
INSERT INTO users (phone, name, role)
SELECT '91XXXXXXXXXX', 'Test user', 1
WHERE NOT EXISTS (SELECT 1 FROM users);

INSERT INTO qa_node (id, parent_id, title, description, answer, position, min_role) VALUES
  (1, NULL, 'Leave',         'Leave related questions', NULL,                       1, 1),
  (2, 1,    'Casual leave',  NULL,                      '12 days per year.',        1, 1),
  (3, 1,    'Earned leave',  NULL,                      'Apply via the portal.',    2, 1),
  (4, NULL, 'Transfers',     NULL,                      'Status is on the portal.', 2, 1),
  (5, NULL, 'Restricted',    NULL,                      'Role 2 only answer.',      3, 2)
ON CONFLICT (id) DO NOTHING;

-- keep the id sequence ahead of the manually inserted ids
SELECT setval('qa_node_id_seq', (SELECT MAX(id) FROM qa_node));

-- ---------------------------------------------------------------
-- Changing the bot's texts later (run in psql, not part of setup)
-- ---------------------------------------------------------------
-- docker exec -it wa-postgres psql -U postgres
--
-- Greeting ({name} = users.name, \n = new line):
--   INSERT INTO bot_settings (key, value)
--   VALUES ('greeting', E'Namaste {name}!\nHow can I help you today?')
--   ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now();
--
-- Button after every answer:
--   UPDATE bot_settings SET value = 'Next question', updated_at = now()
--   WHERE key = 'ask_another_label';
--
-- See everything currently set:
--   SELECT key, value FROM bot_settings ORDER BY key;
