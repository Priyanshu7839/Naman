import 'dotenv/config';
import { Worker } from 'bullmq';
import { connection } from './redis.js';
import { handle } from './Services/bot.service.js';
import { sendText } from './Services/whatsapp.service.js';
import { startIdleJob } from './Jobs/closeidle.js';

const worker = new Worker('wa-inbound', (job) => job.name === 'ticket-status-notification'
  ? sendText(job.data.phone, job.data.message)
  : handle(job.data), {
  connection,
  concurrency: 1,
});

worker.on('failed', (job, err) => console.error('job failed', job?.id, err.message));

startIdleJob();
console.log('worker up');
