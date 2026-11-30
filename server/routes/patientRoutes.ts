import { Router } from 'express';
import {
  getAvailableTokens,
  createBookTokenHandler,
  getMyQueueStatus,
  getMyPrescriptions
} from '../controllers/queueController.js';
import { verifyAuth } from '../middleware/authMiddleware.js';
import { Server as SocketIOServer } from 'socket.io';

export function createPatientRouter(io: SocketIOServer): Router {
  const router = Router();

  // Public/Patient can check availability
  router.get('/available-tokens', getAvailableTokens);

  // Protected patient routes
  router.post('/book-token', verifyAuth, createBookTokenHandler(io));
  router.get('/my-queue-status', verifyAuth, getMyQueueStatus);
  router.get('/my-prescriptions', verifyAuth, getMyPrescriptions);

  return router;
}

export default createPatientRouter;
