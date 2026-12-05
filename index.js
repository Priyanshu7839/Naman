import 'dotenv/config';                       // must be the first import
import express from 'express';
import webhookRoutes from './Routes/webhook.routes.js';
import adminAuthRoutes from './Routes/admin-auth.routes.js';
import adminContactsRoutes from './Routes/admin-contacts.routes.js';
import adminServicesRoutes from './Routes/admin-services.routes.js';
import adminTicketsRoutes from './Routes/admin-tickets.routes.js';
import adminSettingsRoutes from './Routes/admin-settings.routes.js';
import adminUsersRoutes from './Routes/admin-users.routes.js';

const app = express();
const allowedAdminOrigins = new Set(
  (process.env.ADMIN_FRONTEND_ORIGINS || 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)
);

app.use(express.json({ limit: '6mb', verify: (req, _res, buf) => { req.rawBody = buf; } }));
app.use(webhookRoutes);
app.use('/api/admin', (_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});
app.use('/api/admin', (req, res, next) => {
  const origin = req.get('Origin');
  if (origin && !allowedAdminOrigins.has(origin)) {
    return res.status(403).json({ error: 'This origin is not allowed.' });
  }
  if (origin) {
    res.set('Access-Control-Allow-Origin', origin);
    res.set('Access-Control-Allow-Credentials', 'true');
    res.vary('Origin');
  }
  if (req.method === 'OPTIONS') {
    res.set('Access-Control-Allow-Methods', 'GET, HEAD, POST, PUT, PATCH, DELETE, OPTIONS');
    const requestedHeaders = req.get('Access-Control-Request-Headers');
    res.set('Access-Control-Allow-Headers', requestedHeaders || 'Content-Type');
    res.vary('Access-Control-Request-Headers');
    return res.status(204).end();
  }
  return next();
});
app.use('/api/admin/auth', adminAuthRoutes);
app.use('/api/admin/contacts', adminContactsRoutes);
app.use('/api/admin/services', adminServicesRoutes);
app.use('/api/admin/tickets', adminTicketsRoutes);
app.use('/api/admin/settings', adminSettingsRoutes);
app.use('/api/admin/users', adminUsersRoutes);
app.get('/health', (_req, res) => res.send('ok'));

app.listen(process.env.PORT || 3000, '0.0.0.0', () => console.log('webhook up'));
