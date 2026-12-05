import { Router } from 'express';
import { addContact, getContacts, importContacts } from '../Controllers/admin-contacts.controller.js';
import { requireAdmin } from '../Controllers/admin-auth.controller.js';

const router = Router();

router.use(requireAdmin);
router.get('/', getContacts);
router.post('/', addContact);
router.post('/import', importContacts);

export default router;
