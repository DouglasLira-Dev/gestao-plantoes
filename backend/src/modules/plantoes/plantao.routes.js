const { Router } = require("express");
const controller = require("./plantao.controller");
const authMiddleware = require("../../shared/middlewares/auth.middleware");

const router = Router();

router.use(authMiddleware);

router.get("/", controller.listarMes);
router.post("/override", controller.criarOverride);
router.post("/extra", controller.criarExtra);
router.put("/:id", controller.atualizarOverride);
router.patch("/:id/cancelar", controller.cancelar);
router.delete("/:id", controller.excluir);

module.exports = router;