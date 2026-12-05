import { Router } from 'express';
import { createAdminUser } from '../Controllers/admin-users.controller.js';
import { requireAdmin } from '../Controllers/admin-auth.controller.js';

const router = Router();
router.use(requireAdmin);
router.post('/', createAdminUser);
export default router;
