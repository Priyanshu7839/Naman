import crypto from 'crypto';
import { inboundQueue } from '../queue.js';

const { VERIFY_TOKEN, APP_SECRET } = process.env;

// GET /webhook: one-time handshake from Meta
export function verifyWebhook(req, res) {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  if (mode === 'subscribe' && token === VERIFY_TOKEN) {
    return res.status(200).send(challenge);
  }
  return res.sendStatus(403);
}

function isValidSignature(req) {
  const header = req.get('x-hub-signature-256');
  if (!header || !req.rawBody) return false;

  const expected =
    'sha256=' + crypto.createHmac('sha256', APP_SECRET).update(req.rawBody).digest('hex');

  const a = Buffer.from(header);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// POST /webhook: every incoming message and status update
export async function receiveWebhook(req, res) {
  if (!isValidSignature(req)) return res.sendStatus(401);

  try {
    const entries = req.body?.entry ?? [];
    for (const entry of entries) {
      for (const change of entry.changes ?? []) {
        const messages = change.value?.messages ?? [];   // status updates have no "messages"
        for (const m of messages) {
          await inboundQueue.add(
            'msg',
            {
              id: m.id,
              from: m.from,
              type: m.type,
              text: m.text?.body,
              reply: m.interactive?.list_reply?.id ?? m.interactive?.button_reply?.id,
            },
            {
              jobId: m.id,
              attempts: 3,
              backoff: { type: 'exponential', delay: 2000 },
              removeOnComplete: { age: 86400 },
              removeOnFail: { age: 86400 },
            }
          );
        }
      }
    }
    return res.sendStatus(200);
  } catch (err) {
    console.error('webhook error', err.message);   // never log message bodies
    return res.sendStatus(500);                     // Meta will retry
  }
}