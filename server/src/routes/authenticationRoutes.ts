// authenticationRoutes.ts

import { Router } from 'express';
import { login, logout, register } from '../controllers/authenticationController';
import { uploadAvatar } from '../middleware/uploadAvatar';

const router = Router();

router.post('/register', uploadAvatar, register);
router.post('/login', login);
router.post('/logout', logout);

export default router;