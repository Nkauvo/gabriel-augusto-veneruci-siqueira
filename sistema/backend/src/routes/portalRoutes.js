const express = require('express');
const portalController = require('../controllers/portalController');
const { requireTutorApiAuth } = require('../middlewares/authMiddleware');

const router = express.Router();

// Rotas públicas de conta do tutor
router.post('/register', portalController.register);
router.post('/login', portalController.login);

// Rotas protegidas do Portal do Tutor
router.use(requireTutorApiAuth);
router.post('/logout', portalController.logout);
router.get('/me', portalController.me);
router.put('/me', portalController.updateProfile);

router.get('/pets', portalController.listPets);
router.post('/pets', portalController.createPet);
router.put('/pets/:id', portalController.updatePet);
router.delete('/pets/:id', portalController.deletePet);

router.get('/agendamentos', portalController.listAgendamentos);
router.post('/agendamentos', portalController.createAgendamento);
router.patch('/agendamentos/:id/data', portalController.updateAgendamentoDate);
router.delete('/agendamentos/:id', portalController.deleteAgendamento);

module.exports = router;
