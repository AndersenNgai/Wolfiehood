import { Router } from 'express';
import { executeTrade } from '../controllers/tradesController';
const router = Router();
router.post('/', executeTrade);
export default router;