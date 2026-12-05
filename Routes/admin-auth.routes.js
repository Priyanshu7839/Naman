import { Router } from 'express';
import { currentAdmin, loginAdmin, logoutAdmin, requireAdmin } from '../Controllers/admin-auth.controller.js';

const router = Router();

router.post('/login', loginAdmin);
router.get('/me', requireAdmin, currentAdmin);
router.post('/logout', logoutAdmin);

export default router;
