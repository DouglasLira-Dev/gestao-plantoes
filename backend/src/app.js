const path = require('path');
const express = require('express');
const cookieParser = require('cookie-parser');
const cors = require('cors');

const env = require('./config/env');
const authRoutes = require('./modules/auth/auth.routes');
const errorMiddleware = require('./shared/middlewares/error.middleware');
const vinculoRoutes = require('./modules/vinculos/vinculo.routes');
const plantaoRoutes = require('./modules/plantoes/plantao.routes');
const financeiroRoutes = require('./modules/financeiro/financeiro.routes');

const app = express();


// Middlewares globais (ordem importa)


// Parse de JSON no body
app.use(express.json());

// Parse de cookies (necessário para o refresh_token)
app.use(cookieParser());

// CORS — credentials: true é obrigatório para o navegador enviar/receber
// o cookie do refresh. O origin precisa ser explícito (não "*") quando
// credentials: true.
app.use(
  cors({
    origin: env.FRONTEND_ORIGIN,
    credentials: true,
  })
);

// Frontend estático (HTML/CSS/JS puro)
app.use(express.static(path.join(__dirname, '../../frontend')));


// Rotas

app.use('/api/auth', authRoutes);
app.use('/api/vinculos', vinculoRoutes);
app.use('/api/plantoes', plantaoRoutes);
app.use('/api/financeiro', financeiroRoutes);


// 404 para rotas de API não encontradas
// (evita que o express.static engula /api/* e devolva index.html)

app.use('/api', (req, res) => {
  return res.status(404).json({
    error: { code: 'ROTA_NAO_ENCONTRADA', message: 'Rota não encontrada.' },
  });
});


// Middleware de erro (sempre por último)

app.use(errorMiddleware);

module.exports = app;