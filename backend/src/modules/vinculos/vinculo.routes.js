const { Router } = require('express');
const controller = require('./vinculo.controller');
const authMiddleware = require('../../shared/middlewares/auth.middleware');

const router = Router();

// Todas as rotas de vínculos exigem autenticação
router.use(authMiddleware);

router.get('/', controller.listar);
router.post('/', controller.criar);
router.get('/:id', controller.buscarPorId);
router.put('/:id', controller.atualizar);
router.patch('/:id/ativo', controller.atualizarAtivo);
router.delete('/:id', controller.excluir);

module.exports = router;