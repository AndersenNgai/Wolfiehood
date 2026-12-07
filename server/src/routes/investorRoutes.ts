import { Router } from 'express';
import { findInvestors, getInvestorProfile } from '../controllers/investorController';
const router = Router();
router.get('/', findInvestors);
router.get('/:id', getInvestorProfile);
export default router;