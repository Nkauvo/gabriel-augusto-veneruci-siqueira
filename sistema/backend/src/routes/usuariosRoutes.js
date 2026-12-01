const express = require('express');
const usuariosController = require('../controllers/usuariosController');
const { requireApiAuth } = require('../middlewares/authMiddleware');

const router = express.Router();

router.use(requireApiAuth);
router.get('/', usuariosController.list);
router.post('/', usuariosController.create);
router.put('/:id', usuariosController.update);
router.delete('/:id', usuariosController.remove);

module.exports = router;
