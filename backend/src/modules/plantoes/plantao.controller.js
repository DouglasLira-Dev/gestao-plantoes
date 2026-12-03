const service = require("./plantao.service");
const { listarMesSchema, validar } = require("./plantao.validation");

function validacaoFalhou(res, erro) {
  return res.status(400).json({
    error: { code: "VALIDACAO", message: "Dados inválidos.", detalhes: erro },
  });
}

async function listarMes(req, res, next) {
  try {
    const v = validar(listarMesSchema, req.query);
    if (!v.sucesso) return validacaoFalhou(res, v.erro);

    const resultado = await service.listarMes(req.usuario.id, v.dados.mes);
    return res.status(200).json(resultado);
  } catch (err) {
    return next(err);
  }
}

async function criarOverride(req, res, next) {
  try {
    const plantao = await service.criarOverride(req.usuario.id, req.body);
    return res.status(201).json({ plantao });
  } catch (err) {
    return next(err);
  }
}

async function atualizarOverride(req, res, next) {
  try {
    const plantao = await service.atualizarOverride(
      req.usuario.id,
      req.params.id,
      req.body
    );
    return res.status(200).json({ plantao });
  } catch (err) {
    return next(err);
  }
}

async function criarExtra(req, res, next) {
  try {
    const plantao = await service.criarExtra(req.usuario.id, req.body);
    return res.status(201).json({ plantao });
  } catch (err) {
    return next(err);
  }
}

async function cancelar(req, res, next) {
  try {
    const plantao = await service.cancelar(req.usuario.id, req.params.id);
    return res.status(200).json({ plantao });
  } catch (err) {
    return next(err);
  }
}

async function excluir(req, res, next) {
  try {
    const resultado = await service.excluir(req.usuario.id, req.params.id);
    return res.status(200).json(resultado);
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listarMes,
  criarOverride,
  atualizarOverride,
  criarExtra,
  cancelar,
  excluir,
};