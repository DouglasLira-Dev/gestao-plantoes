-- CreateTable
CREATE TABLE "usuarios" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "nome" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "senha_hash" TEXT NOT NULL,
    "criado_em" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "configuracoes_usuario" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "usuario_id" TEXT NOT NULL,
    "preferencias" TEXT DEFAULT '{}',
    "criado_em" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" DATETIME NOT NULL,
    CONSTRAINT "configuracoes_usuario_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "refresh_tokens" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "usuario_id" TEXT NOT NULL,
    "token_hash" TEXT NOT NULL,
    "expira_em" DATETIME NOT NULL,
    "revogado" BOOLEAN NOT NULL DEFAULT false,
    "criado_em" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "refresh_tokens_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "vinculos" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "usuario_id" TEXT NOT NULL,
    "nome_local" TEXT NOT NULL,
    "tipo_escala" TEXT NOT NULL,
    "valor_plantao_centavos" INTEGER NOT NULL,
    "carga_horaria" INTEGER NOT NULL,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "criado_em" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" DATETIME NOT NULL,
    CONSTRAINT "vinculos_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "plantoes" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "vinculo_id" TEXT NOT NULL,
    "data_hora_inicio" DATETIME NOT NULL,
    "duracao_horas" INTEGER NOT NULL,
    "tipo" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PREVISTO',
    "valor_centavos" INTEGER NOT NULL,
    "observacoes" TEXT,
    "criado_em" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" DATETIME NOT NULL,
    CONSTRAINT "plantoes_vinculo_id_fkey" FOREIGN KEY ("vinculo_id") REFERENCES "vinculos" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "usuarios_email_key" ON "usuarios"("email");

-- CreateIndex
CREATE UNIQUE INDEX "configuracoes_usuario_usuario_id_key" ON "configuracoes_usuario"("usuario_id");

-- CreateIndex
CREATE UNIQUE INDEX "refresh_tokens_token_hash_key" ON "refresh_tokens"("token_hash");

-- CreateIndex
CREATE INDEX "refresh_tokens_usuario_id_idx" ON "refresh_tokens"("usuario_id");

-- CreateIndex
CREATE INDEX "refresh_tokens_expira_em_idx" ON "refresh_tokens"("expira_em");

-- CreateIndex
CREATE INDEX "vinculos_usuario_id_idx" ON "vinculos"("usuario_id");

-- CreateIndex
CREATE INDEX "vinculos_usuario_id_ativo_idx" ON "vinculos"("usuario_id", "ativo");

-- CreateIndex
CREATE INDEX "plantoes_vinculo_id_idx" ON "plantoes"("vinculo_id");

-- CreateIndex
CREATE INDEX "plantoes_data_hora_inicio_idx" ON "plantoes"("data_hora_inicio");

-- CreateIndex
CREATE INDEX "plantoes_status_idx" ON "plantoes"("status");
