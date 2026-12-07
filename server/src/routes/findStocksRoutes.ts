import { Router } from 'express';
import { findStocks } from '../controllers/findStocksController';
const router = Router();
router.get('/', findStocks);
export default router;