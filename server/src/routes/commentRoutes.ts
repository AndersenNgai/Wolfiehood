import { Router } from 'express';
import { createComment, deleteComment, editComment, getComments, toggleCommentLike } from '../controllers/commentController';
import { enforceLogin, optionalLogin } from '../middleware/checkLogin';

const router = Router();
router.get('/', optionalLogin, getComments);
router.post('/', enforceLogin, createComment);
router.put('/:id', enforceLogin, editComment);
router.delete('/:id', enforceLogin, deleteComment);
router.put('/:id/like', enforceLogin, toggleCommentLike);

export default router;