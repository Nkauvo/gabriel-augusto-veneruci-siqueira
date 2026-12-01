const express = require('express');
const petsController = require('../controllers/petsController');
const { requireApiAuth } = require('../middlewares/authMiddleware');

const router = express.Router();

router.use(requireApiAuth);
router.get('/', petsController.list);
router.get('/:id', petsController.getById);
router.post('/', petsController.create);
router.put('/:id', petsController.update);
router.delete('/:id', petsController.remove);

module.exports = router;
