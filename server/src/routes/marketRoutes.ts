// marketRoutes.ts
// Use case 2.7

import { Router } from 'express';
import { getMarketOverview } from '../controllers/marketController';
const router = Router();
router.get('/', getMarketOverview); // No login required
export default router;