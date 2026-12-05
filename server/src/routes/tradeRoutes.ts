import { Router } from 'express';
import { executeTrade, getTradeHistory } from '../controllers/tradesController';
import { requireTables } from '../middleware/requireTables';
const router = Router();
router.get('/', getTradeHistory);
router.post('/', requireTables('stocks', 'prices', 'holdings'), executeTrade);
export default router;