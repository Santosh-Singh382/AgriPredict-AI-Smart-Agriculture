import { Router } from 'express';
import { protect } from '../middlewares/authMiddleware.js';
import { getDashboard, getPublicStats } from '../controllers/dashboardController.js';

const router = Router();

// Public - real platform stats for the landing page.
router.get('/public/stats', getPublicStats);

// Authenticated - real dashboard widgets (recent activity, notifications, stats).
router.get('/dashboard', protect, getDashboard);

export default router;
