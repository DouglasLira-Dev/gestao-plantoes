/**
 * Setup dos testes de integração.
 *
 * IMPORTANTE: este arquivo deve ser importado ANTES de qualquer
 * `require('../src/...')` nos arquivos de teste, para garantir que
 * o .env.test seja carregado e o Prisma use test.db.
 */

// 1. Carrega .env.test ANTES de qualquer outro require
const path = require('path');
require('dotenv').config({
    path: path.resolve(__dirname, '../../.env.test'),
    override: true,  // ← força sobrescrever vars do shell (ex.: CI)
});

// 2. Define NODE_ENV e TZ explicitamente
process.env.NODE_ENV = 'test';
process.env.TZ = 'America/Sao_Paulo';

// 3. Importa app e prisma (já com o env de teste)
const app = require('../../src/app');
const prisma = require('../../src/shared/prisma/client');

// 4. Exporta
module.exports = { app, prisma };