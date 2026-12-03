const { Router } = require("express");
const controller = require("./financeiro.controller");
const authMiddleware = require("../../shared/middlewares/auth.middleware");

const router = Router();

router.use(authMiddleware);

router.get("/", controller.resumoMes);

module.exports = router;