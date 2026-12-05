import { Queue } from 'bullmq';
import { connection } from './redis.js';

export const inboundQueue = new Queue('wa-inbound', { connection });