const service = require('./vinculo.service');

/**
 * Controller de Vínculos.
 * Só traduz HTTP ↔ service. Regra de negócio fica no service.
 * Erros de domínio são lançados pelo service e capturados pelo middleware.
 */

async function listar(req, res, next) {
  try {
    const apenasAtivos = req.query.apenasAtivos === 'true';
    const vinculos = await service.listar(req.usuario.id, { apenasAtivos });
    return res.status(200).json({ vinculos });
  } catch (err) {
    return next(err);
  }
}

async function buscarPorId(req, res, next) {
  try {
    const vinculo = await service.buscarPorId(req.usuario.id, req.params.id);
    return res.status(200).json({ vinculo });
  } catch (err) {
    return next(err);
  }
}

async function criar(req, res, next) {
  try {
    const vinculo = await service.criar(req.usuario.id, req.body);
    return res.status(201).json({ vinculo });
  } catch (err) {
    return next(err);
  }
}

async function atualizar(req, res, next) {
  try {
    const vinculo = await service.atualizar(req.usuario.id, req.params.id, req.body);
    return res.status(200).json({ vinculo });
  } catch (err) {
    return next(err);
  }
}

async function atualizarAtivo(req, res, next) {
  try {
    const vinculo = await service.atualizarAtivo(
      req.usuario.id,
      req.params.id,
      req.body?.ativo
    );
    return res.status(200).json({ vinculo });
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
  listar,
  buscarPorId,
  criar,
  atualizar,
  atualizarAtivo,
  excluir,
};