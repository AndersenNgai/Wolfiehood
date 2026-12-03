// userRoutes.ts
// Deals with things relating to you managing your account
// Like changing passwords, toggling your portfolio sharing status...

import { Router } from 'express';
import { getMe, getAvatar, updateAccount } from '../controllers/userController';
import { uploadAvatar } from '../middleware/uploadAvatar';

const router = Router();

// Every single route here requires you to be logged in. This is enforced in app.ts
router.get('/me', getMe)
router.get('/me/avatar', getAvatar);
router.put('/me', uploadAvatar, updateAccount);

export default router;