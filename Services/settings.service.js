import { pool } from '../db.js';

const DEFAULTS = {
  greeting: 'Namaste!!!,Welcome to the Helpdesk.\nHow can I help you today? Pick the topic you are having issues with.',
  menu_prompt: 'Please choose an option.',
  submit_label: 'Submit a Request',
  other_category: 'Other',
  submit_prompt: 'Please write down your query.',
  topics_button: 'View topics',
  options_button: 'View options',
  more_label: 'View more',
  back_label: 'Back',
  end_label: 'End chat',
  ask_another_label: 'Ask another',
  after_answer_prompt: 'What would you like to do next?',
  ended_message: 'Chat ended. Send any message to start again.',
  not_available: 'That option is no longer available.',
  no_options: 'No options available.',
  submenu_prompt: 'Please choose an option for {topic}.',
  welcome_image_url: '',
  ask_query_prompt: 'Sorry for the inconvenience caused.\nPlease type your query regarding {topic} so we can assist you.',
  cancel_label: 'Cancel',
  ticket_confirmation: 'Your message has been escalated.\nTicket number: {ticket}\nCategory: {topic}\nOur team will get back to you.',
  ticket_status_open_message: 'Your ticket {ticket} is now open. Category: {category}.',
  ticket_status_in_progress_message: 'Your ticket {ticket} has been in progress. Category: {category}.',
  ticket_status_resolved_message: 'Your ticket {ticket} has been resolved. Category: {category}.',
  change_language_label: 'Change language',
  english_language_label: 'English',
  hindi_language_label: 'हिन्दी',
  text_only_message: 'Please type your query as a text message.',
  too_long_message: 'Your message is too long. Please shorten it and send again.',
};

export async function getEditableSettings() {
  const { rows } = await pool.query('SELECT key, value, value_hi FROM bot_settings ORDER BY key');
  const values = Object.fromEntries(Object.entries(DEFAULTS).map(([key, value]) => [key, { value, value_hi: '' }]));
  for (const row of rows) values[row.key] = { value: row.value, value_hi: row.value_hi ?? '' };
  return Object.entries(values).map(([key, valuesForKey]) => ({ key, ...valuesForKey }));
}

export async function saveEditableSettings(input, hindiInput = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw Object.assign(new Error('Settings must be an object.'), { status: 400 });
  }
  if (!hindiInput || typeof hindiInput !== 'object' || Array.isArray(hindiInput)) {
    throw Object.assign(new Error('Hindi settings must be an object.'), { status: 400 });
  }
  const entries = Object.entries(input);
  const hindiEntries = Object.entries(hindiInput);
  const { rows: existing } = await pool.query('SELECT key, value_hi FROM bot_settings');
  const allowed = new Set([...Object.keys(DEFAULTS), ...existing.map(({ key }) => key)]);
  if (!entries.length || entries.some(([key, value]) => !allowed.has(key) || typeof value !== 'string' || value.length > 4096)
      || hindiEntries.some(([key, value]) => !allowed.has(key) || typeof value !== 'string' || value.length > 4096)) {
    throw Object.assign(new Error('One or more settings are invalid.'), { status: 400 });
  }
  const keys = entries.map(([key]) => key);
  const values = entries.map(([, value]) => value.trim());
  const existingHindi = new Map(existing.map(({ key, value_hi }) => [key, value_hi ?? '']));
  const hindiValues = keys.map((key) => typeof hindiInput[key] === 'string' ? hindiInput[key].trim() : (existingHindi.get(key) ?? ''));
  await pool.query(
    `INSERT INTO bot_settings (key, value, value_hi)
     SELECT * FROM unnest($1::text[], $2::text[], $3::text[])
     ON CONFLICT (key) DO UPDATE
       SET value = EXCLUDED.value, value_hi = EXCLUDED.value_hi, updated_at = now()`,
    [keys, values, hindiValues]
  );
  cache = null;
  return getEditableSettings();
}

const TTL_MS = 30_000;
let cache = null;
let cachedAt = 0;

function settingsForLanguage(rowsByKey, language) {
  return Object.fromEntries(Object.entries(rowsByKey).map(([key, row]) => [
    key,
    language === 'hi' && row.value_hi?.trim() ? row.value_hi : row.value,
  ]));
}

export async function getSettings(language = 'en') {
  if (cache && Date.now() - cachedAt < TTL_MS) return settingsForLanguage(cache, language);
  try {
    const { rows } = await pool.query('SELECT key, value, value_hi FROM bot_settings');
    cache = Object.fromEntries(Object.entries(DEFAULTS).map(([key, value]) => [key, { value, value_hi: '' }]));
    for (const row of rows) cache[row.key] = { value: row.value, value_hi: row.value_hi ?? '' };
    cachedAt = Date.now();
  } catch (e) {
    console.error('settings load failed', e.message);   // fall back to defaults / last good copy
    cache = cache ?? Object.fromEntries(Object.entries(DEFAULTS).map(([key, value]) => [key, { value, value_hi: '' }]));
  }
  return settingsForLanguage(cache, language);
}

// {name} placeholder; literal "\n" typed in SQL also becomes a line break
// placeholders like {name} and {topic}; a literal "\n" typed in SQL becomes a line break
export function fill(template, vars = {}) {
  let t = template.replaceAll('\\n', '\n');
  for (const [key, val] of Object.entries(vars)) {
    t = val
      ? t.replaceAll(`{${key}}`, val)
      : t.replace(new RegExp(`\\s*\\{${key}\\}`, 'g'), '');
  }
  return t;
}
