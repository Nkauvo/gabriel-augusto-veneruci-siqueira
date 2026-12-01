const express = require('express');
const tutoresController = require('../controllers/tutoresController');
const { requireApiAuth } = require('../middlewares/authMiddleware');

const router = express.Router();

router.use(requireApiAuth);
router.get('/', tutoresController.list);
router.get('/:id', tutoresController.getById);
router.post('/', tutoresController.create);
router.put('/:id', tutoresController.update);
router.delete('/:id', tutoresController.remove);

module.exports = router;
