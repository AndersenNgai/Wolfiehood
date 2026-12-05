import { Router } from 'express';
import { getPortfolio, resetPortfolio } from '../controllers/portfolioController';
import { requireTables } from '../middleware/requireTables';
const router = Router();
router.get('/', getPortfolio);
router.post('/reset', requireTables('trades'), resetPortfolio);
export default router;