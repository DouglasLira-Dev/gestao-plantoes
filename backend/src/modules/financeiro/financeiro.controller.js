const service = require("./financeiro.service");

async function resumoMes(req, res, next) {
  try {
    const { mes } = req.query;
    if (!mes) {
      return res.status(400).json({
        error: {
          code: "VALIDACAO",
          message: "Dados inválidos.",
          detalhes: [{ campo: "mes", mensagem: "mes é obrigatório" }],
        },
      });
    }
    const resumo = await service.resumoMes(req.usuario.id, mes);
    return res.status(200).json({ resumo });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  resumoMes,
};