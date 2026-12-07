import { getUserByPhone, setUserLanguage } from './user.service.js';
import { getChildren, getNode, getParentId, getPath } from './node.service.js';
import {
  getActiveSession, createSession, touch, closeSession, setMenu, setAwaitingQuery,
} from './session.service.js';
import { createTicket } from './ticket.service.js';
import { sendText, sendList, sendButtons } from './whatsapp.service.js';
import { getSettings, fill } from './settings.service.js';

const MAX_SHOWN = 5;          // a menu with more children than this is paginated
const PAGE_SIZE = 4;          // children per page when paginated
const ROOT_PAGE = 6;          // leave room for More, Back, Language, and End rows
const MAX_QUERY_CHARS = 1500;

const clamp = (n, lo, hi) => Math.min(Math.max(n, lo), hi);
const localizedNode = (node, language) => language === 'hi' ? {
  ...node,
  title: node.title_hi || node.title,
  description: node.description_hi || node.description,
  prompt: node.prompt_hi || node.prompt,
} : node;

// if the image is rejected, still send the message without it
async function sendButtonsSafe(to, body, buttons, imageUrl) {
  try {
    return await sendButtons(to, body, buttons, { imageUrl });
  } catch (e) {
    if (!imageUrl) throw e;
    console.error('welcome image failed, sending without it', e.message);
    return sendButtons(to, body, buttons);
  }
}

async function askLanguage(user, { welcome = false } = {}) {
  const s = await getSettings('en');
  return sendButtonsSafe(user.phone, 'Choose your language / कृपया अपनी भाषा चुनें', [
    { id: 'language_en', title: s.english_language_label },
    { id: 'language_hi', title: s.hindi_language_label },
  ], welcome ? s.welcome_image_url : '');
}

// FIRST MESSAGE: [first top-level node] [View more] [Submit a Request]
async function showFirst(user, session, { welcome = false } = {}) {
  const s = await getSettings(user.language);
  const top = (await getChildren(null, user.role)).map((node) => localizedNode(node, user.language));
  await setMenu(session.id, null);

  const buttons = [];
  if (top.length) buttons.push({ id: `node_${top[0].id}`, title: top[0].title });
  if (top.length > 1) buttons.push({ id: 'viewmore', title: s.more_label });
  buttons.push({ id: 'other', title: s.submit_label });

  const image = welcome ? s.welcome_image_url : '';
  return sendButtonsSafe(user.phone, fill(s.greeting, { name: user.name }), buttons, image);
}

// "View more": every top-level node except the first one (it has its own button)
async function showRootList(user, session, page = 0) {
  const s = await getSettings(user.language);
  const rest = (await getChildren(null, user.role)).slice(1).map((node) => localizedNode(node, user.language));
  if (!rest.length) return showFirst(user, session);

  await setMenu(session.id, null);
  const p = clamp(page, 0, Math.ceil(rest.length / ROOT_PAGE) - 1);
  const shown = rest.slice(p * ROOT_PAGE, (p + 1) * ROOT_PAGE);
  const hasMore = (p + 1) * ROOT_PAGE < rest.length;

  const rows = shown.map((c) => ({
    id: `node_${c.id}`, title: c.title, description: c.description,
  }));
  if (hasMore) rows.push({ id: `page_root_${p + 1}`, title: s.more_label });
  rows.push({ id: 'back', title: s.back_label });
  rows.push({ id: 'change_language', title: s.change_language_label });
  rows.push({ id: 'end', title: s.end_label });

  return sendList(user.phone, fill(s.menu_prompt), rows, { button: s.topics_button });
}

// a node was tapped: show its children, or if it has none, ask for the query
async function openNode(user, session, node, page = 0) {
  node = localizedNode(node, user.language);
  const s = await getSettings(user.language);
  const all = (await getChildren(node.id, user.role)).map((child) => localizedNode(child, user.language));
  if (!all.length) return askQuery(user, session, node);   // end of the tree

  await setMenu(session.id, node.id);
  const paginate = all.length > MAX_SHOWN;
  const size = paginate ? PAGE_SIZE : all.length;
  const p = clamp(page, 0, paginate ? Math.ceil(all.length / PAGE_SIZE) - 1 : 0);
  const start = p * size;
  const shown = all.slice(start, start + size);
  const hasMore = paginate && start + size < all.length;

  const rows = shown.map((c) => ({
    id: `node_${c.id}`, title: c.title, description: c.description,
  }));
  if (hasMore) rows.push({ id: `page_${node.id}_${p + 1}`, title: s.more_label });
  rows.push({ id: 'back', title: s.back_label });
  rows.push({ id: 'change_language', title: s.change_language_label });
  rows.push({ id: 'end', title: s.end_label });

  const body = fill(node.prompt || s.submenu_prompt, { name: user.name, topic: node.title });
  return sendList(user.phone, body, rows, { button: s.options_button });
}

async function askQuery(user, session, node) {
  const s = await getSettings(user.language);
  const label = (await getPath(node.id, user.language)) ?? node.title;
  await setAwaitingQuery(session.id, node.id, label);
  return sendButtons(
    user.phone,
    fill(node.prompt || s.ask_query_prompt, { name: user.name, topic: node.title }),
    [{ id: 'cancel', title: s.cancel_label }, { id: 'change_language', title: s.change_language_label }]
  );
}

// "Submit a Request": no category, ticket will be filed under "Other"
async function askOther(user, session) {
  const s = await getSettings(user.language);
  await setAwaitingQuery(session.id, null, s.other_category);
  return sendButtons(user.phone, fill(s.submit_prompt), [
    { id: 'cancel', title: s.cancel_label },
    { id: 'change_language', title: s.change_language_label },
  ]);
}

async function goBack(user, session) {
  const currentId = session.current_node_id;
  if (currentId === null) return showFirst(user, session);      // from the "View more" list

  const parentId = await getParentId(currentId);
  if (parentId !== null) {
    const parent = await getNode(parentId, user.role);
    return parent ? openNode(user, session, parent) : showFirst(user, session);
  }
  // current is a top-level node: return to where it was reached from
  const top = await getChildren(null, user.role);
  return top[0]?.id === currentId
    ? showFirst(user, session)
    : showRootList(user, session, 0);
}

export async function handle({ id: waMessageId, from, reply, text, type }) {
  const user = await getUserByPhone(from);
  if (!user) return;                  // unknown number: no reply

  let session = await getActiveSession(user.id);
  const newSession = !session;
  if (!session) {
    session = await createSession(user.id);
  }

  if (reply === 'language_en' || reply === 'language_hi') {
    user.language = reply === 'language_hi' ? 'hi' : 'en';
    await setUserLanguage(user.id, user.language);
    return showFirst(user, session);
  }
  if (reply === 'change_language') return askLanguage(user);
  if (!user.language) return askLanguage(user, { welcome: newSession });
  if (newSession) return showFirst(user, session, { welcome: true });

  await touch(session.id);
  const s = await getSettings(user.language);

  // ---- button taps ----
  if (reply === 'end') {
    await closeSession(session.id, 'user');
    return sendText(user.phone, s.ended_message);
  }
  if (reply === 'cancel') return showFirst(user, session);
  if (reply === 'other') return askOther(user, session);
  if (reply === 'viewmore') return showRootList(user, session, 0);
  if (reply === 'back') return goBack(user, session);

  if (reply?.startsWith('page_')) {              // page_<root|nodeId>_<n>
    const [, which, n] = reply.split('_');
    const page = Number(n);
    if (!Number.isInteger(page) || page < 0) return showFirst(user, session);
    if (which === 'root') return showRootList(user, session, page);
    const id = Number(which);
    const node = Number.isInteger(id) ? await getNode(id, user.role) : null;
    return node ? openNode(user, session, node, page) : showFirst(user, session);
  }

  if (reply?.startsWith('node_')) {
    const id = Number(reply.slice(5));
    const node = Number.isInteger(id) ? await getNode(id, user.role) : null;
    if (!node) {
      await sendText(user.phone, s.not_available);
      return showFirst(user, session);
    }
    return openNode(user, session, node);
  }

  // ---- typed query: raise the ticket ----
  if (session.state === 'awaiting_query') {
    const query = type === 'text' ? (text ?? '').trim() : '';
    if (!query) return sendText(user.phone, s.text_only_message);
    if (query.length > MAX_QUERY_CHARS) return sendText(user.phone, s.too_long_message);

    const category = session.category_label || s.other_category;
    const ticket = await createTicket({
      user,
      categoryId: session.category_id,          // NULL for "Other"
      category,
      queryText: query,
      waMessageId,
    });

    // send first, close after: if sending fails, the retry resends the same ticket
    await sendText(
      user.phone,
      fill(s.ticket_confirmation, { topic: category, ticket: ticket.ticket_no })
    );
    await closeSession(session.id, 'ticket');
    return;
  }

  // anything else typed outside a ticket step: back to the first message
  return showFirst(user, session);
}
