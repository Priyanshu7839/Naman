import { Queue } from 'bullmq';
import { connection } from './redis.js';

export const inboundQueue = new Queue('wa-inbound', { connection });

export function enqueueTicketStatusNotice({ ticketId, status, phone, message }) {
  return inboundQueue.add('ticket-status-notification', { phone, message }, {
    jobId: `ticket-status-${ticketId}-${status}-${Date.now()}`,
    attempts: 3,
    backoff: { type: 'exponential', delay: 2000 },
  });
}
