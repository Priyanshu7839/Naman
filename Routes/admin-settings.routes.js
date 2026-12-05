import { Router } from 'express';
import { getAdminSettings, updateAdminSettings } from '../Controllers/admin-settings.controller.js';
import { requireAdmin } from '../Controllers/admin-auth.controller.js';

const router = Router();
router.use(requireAdmin);
router.get('/', getAdminSettings);
router.put('/', updateAdminSettings);
export default router;
