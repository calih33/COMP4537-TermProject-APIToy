// /api/v1/health-events routes. All require a logged-in user and only touch that user's events.
// This file was written with help from Claude Code.
import { Router } from 'express';
import { HealthEventController } from '../controllers/HealthEventController.js';
import { authenticate } from '../middleware/authenticate.js';

const router = Router();
const controller = new HealthEventController();

router.use(authenticate);
router.get('/', (req, res) => controller.list(req, res));
router.post('/', (req, res) => controller.create(req, res));
router.get('/:id', (req, res) => controller.get(req, res));
router.put('/:id', (req, res) => controller.update(req, res));
router.delete('/:id', (req, res) => controller.remove(req, res));

export default router;
