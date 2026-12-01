const express = require('express');
const dashboardController = require('../controllers/dashboardController');
const { requireApiAuth } = require('../middlewares/authMiddleware');

const router = express.Router();

router.use(requireApiAuth);
router.get('/summary', dashboardController.summary);

module.exports = router;
