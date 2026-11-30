// /api/v1/users routes.
// This file was written with help from Claude Code.
import { Router } from 'express';
import { UserController } from '../controllers/UserController.js';
import { authenticate } from '../middleware/authenticate.js';

const router = Router();
const controller = new UserController();

router.use(authenticate);
router.get('/me', (req, res) => controller.getMe(req, res));
router.patch('/me', (req, res) => controller.updateMe(req, res));
router.delete('/me', (req, res) => controller.deleteMe(req, res));

export default router;
