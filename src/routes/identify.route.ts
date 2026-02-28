import { Router } from 'express';
import { identifyController } from '../controllers/identify.controller';

const router = Router();

router.post('/identify', (req, res, next) => identifyController.identify(req, res, next));

export default router;
