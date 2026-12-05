import { Router } from 'express';
import { changeTicketStatus, getAdminTickets } from '../Controllers/admin-tickets.controller.js';
import { requireAdmin } from '../Controllers/admin-auth.controller.js';

const router = Router();

router.use(requireAdmin);
router.get('/', getAdminTickets);
router.patch('/:id/status', changeTicketStatus);

export default router;
