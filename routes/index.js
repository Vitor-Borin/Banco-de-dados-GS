const express = require('express');
const router = express.Router();
const { executeQuery } = require('../config/database');
const authController = require('../controllers/authController');
const planController = require('../controllers/planController');

router.get('/health', async (req, res) => {
  try {
    const result = await executeQuery('SELECT 1 FROM DUAL');
    res.json({ 
      status: 'ok', 
      database: 'connected',
      timestamp: new Date().toISOString()
    });
  } catch (err) {
    res.status(500).json({ 
      status: 'error', 
      database: 'disconnected',
      error: err.message 
    });
  }
});

router.post('/auth/register', authController.register);
router.post('/auth/login', authController.login);
router.get('/plans', planController.listPlans);

module.exports = router;

