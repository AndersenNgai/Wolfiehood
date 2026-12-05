import { Router } from 'express';
import { findLists, getList, createList, updateList, deleteList, duplicateList, toggleListLike } from '../controllers/listController';
import { enforceLogin, optionalLogin } from '../middleware/checkLogin';

const router = Router();
router.get('/', optionalLogin, findLists);
router.post('/', enforceLogin, createList);
router.get('/:id', optionalLogin, getList);
router.put('/:id', enforceLogin, updateList);
router.delete('/:id', enforceLogin, deleteList);
router.post('/:id/duplicate', enforceLogin, duplicateList);
router.put('/:id/like', enforceLogin, toggleListLike);

export default router;