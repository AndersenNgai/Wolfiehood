import { Router } from 'express';
import { getResearchStock } from '../controllers/researchStockController';
const router = Router();
router.get('/:symbol', getResearchStock);
export default router;