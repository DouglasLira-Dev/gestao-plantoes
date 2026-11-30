const { Router } = require('express');
const controller = require('./auth.controller');
const authMiddleware = require('../../shared/middlewares/auth.middleware');

const router = Router();

router.post('/registro', controller.registrar);
router.post('/login', controller.login);
router.post('/refresh', controller.refresh);
router.post('/logout', controller.logout);
router.get('/me', authMiddleware, controller.me);

module.exports = router;