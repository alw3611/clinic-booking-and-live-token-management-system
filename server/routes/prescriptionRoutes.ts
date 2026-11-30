import { Router } from 'express';
import { downloadPrescription } from '../controllers/prescriptionController.js';
import { verifyAuth } from '../middleware/authMiddleware.js';

const router = Router();

router.get('/:id/file', verifyAuth, downloadPrescription);

export default router;
