import { Router } from 'express';
import { createAdminService, listAdminServices, updateAdminService } from '../Controllers/admin-services.controller.js';
import { requireAdmin } from '../Controllers/admin-auth.controller.js';

const router = Router();

router.use(requireAdmin);
router.get('/', listAdminServices);
router.post('/', createAdminService);
router.put('/:id', updateAdminService);

export default router;
