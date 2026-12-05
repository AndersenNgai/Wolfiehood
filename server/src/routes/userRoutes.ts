// userRoutes.ts
// Deals with things relating to you managing your account
// Like changing passwords, toggling your portfolio sharing status...

import { Router } from 'express';
import { getMe, getAvatar, getAvatarById, updateAccount } from '../controllers/userController';
import { uploadAvatar } from '../middleware/uploadAvatar';
import { enforceLogin } from '../middleware/checkLogin';

const router = Router();

router.get('/me', enforceLogin, getMe);
router.get('/me/avatar', enforceLogin, getAvatar); // See your own avatar (requires login)
router.get('/:id/avatar', getAvatarById); // See anyone's avatar
router.put('/me', enforceLogin, uploadAvatar, updateAccount);

export default router;