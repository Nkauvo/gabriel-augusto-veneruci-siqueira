const express = require('express');
const agendamentosController = require('../controllers/agendamentosController');
const { requireApiAuth } = require('../middlewares/authMiddleware');

const router = express.Router();

router.use(requireApiAuth);
router.get('/', agendamentosController.list);
router.get('/:id', agendamentosController.getById);
router.post('/', agendamentosController.create);
router.patch('/:id/data', agendamentosController.updateDate);
router.put('/:id', agendamentosController.update);
router.delete('/:id', agendamentosController.remove);

module.exports = router;
