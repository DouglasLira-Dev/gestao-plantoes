const app = require('./app');
const env = require('./config/env');

app.listen(env.PORT, () => {
  // eslint-disable-next-line no-console
  console.log(`[server] rodando em http://localhost:${env.PORT} (${env.NODE_ENV})`);
});