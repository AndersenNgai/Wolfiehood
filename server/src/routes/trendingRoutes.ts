import { Router } from 'express';
import { getTrendingStocks } from '../controllers/trendingController';
const router = Router();
router.get('/', getTrendingStocks);
export default router;