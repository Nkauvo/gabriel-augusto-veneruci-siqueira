const express = require('express');
const authController = require('../controllers/authController');
const { requireApiAuth } = require('../middlewares/authMiddleware');

const router = express.Router();

router.post('/login', authController.login);
router.post('/logout', requireApiAuth, authController.logout);
router.get('/me', requireApiAuth, authController.me);

module.exports = router;
