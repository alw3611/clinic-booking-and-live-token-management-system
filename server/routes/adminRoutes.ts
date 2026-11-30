import { Router } from 'express';
import {
  getAdminQueue,
  createCallNextHandler,
  createCompleteConsultationHandler,
  createMarkAbsentHandler,
  createRecallAbsentHandler,
  createWalkinHandler,
  createManualFeeHandler,
  getAuditLogs
} from '../controllers/adminController.js';
import {
  uploadPrescription,
  deletePrescription,
  getAllPrescriptions,
  upload
} from '../controllers/prescriptionController.js';
import { verifyAuth, requireAdmin } from '../middleware/authMiddleware.js';
import { Server as SocketIOServer } from 'socket.io';

export function createAdminRouter(io: SocketIOServer): Router {
  const router = Router();

  // All admin routes strictly require valid JWT and admin role
  router.use(verifyAuth, requireAdmin);

  router.get('/queue', getAdminQueue);
  router.post('/call-next', createCallNextHandler(io));
  router.post('/complete-consultation', createCompleteConsultationHandler(io));
  router.post('/mark-absent', createMarkAbsentHandler(io));
  router.post('/recall-absent', createRecallAbsentHandler(io));
  router.post('/walkin', createWalkinHandler(io));
  router.post('/manual-fee', createManualFeeHandler(io));
  router.get('/audit-logs', getAuditLogs);

  // Prescription management in admin
  router.get('/prescriptions', getAllPrescriptions);
  router.delete('/prescriptions/:id', deletePrescription);
  router.post('/upload-prescription', upload.single('prescriptionFile'), uploadPrescription);

  return router;
}

export default createAdminRouter;
