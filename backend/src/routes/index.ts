import evidenceRoutes from './evidence.routes';
import communityRoutes from './community.routes';
import { Router } from 'express';
import { pool } from '../config/database';
import authRoutes from './auth.routes';
import wasteRoutes from './waste.routes';
import userRoutes from './user.routes';
import adminRoutes from './admin.routes';
import partnersRoutes from './partners.routes';
import deliveryRoutes from './delivery.routes';
import pickupRoutes from './pickup.routes';
import collectorRoutes from './collector.routes';
import recyclingRoutes from './recycling.routes';

const router = Router();

router.get('/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.status(200).json({
      status: 'ok',
      database: 'connected',
      timestamp: new Date().toISOString(),
      service: 'econexus-backend',
    });
  } catch (error) {
    res.status(503).json({
      status: 'degraded',
      database: 'disconnected',
      timestamp: new Date().toISOString(),
      service: 'econexus-backend',
    });
  }
});

router.use('/verification', evidenceRoutes);
router.use('/community', communityRoutes);
router.use('/auth', authRoutes);
router.use('/waste', wasteRoutes);
router.use('/users', userRoutes);
router.use('/admin', adminRoutes);
router.use('/partners',partnersRoutes);
router.use('/delivery', deliveryRoutes);
router.use('/pickup', pickupRoutes);
router.use('/collector', collectorRoutes);
router.use('/recycling', recyclingRoutes);

export default router;
