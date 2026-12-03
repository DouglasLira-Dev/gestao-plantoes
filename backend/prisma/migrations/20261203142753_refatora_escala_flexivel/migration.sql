-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_plantoes" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "vinculo_id" TEXT,
    "vinculo_nome_avulso" TEXT,
    "data_hora_inicio" DATETIME NOT NULL,
    "data_hora_fim" DATETIME NOT NULL,
    "duracao_horas" INTEGER NOT NULL,
    "tipo" TEXT NOT NULL,
    "origem" TEXT NOT NULL DEFAULT 'REGULAR',
    "status" TEXT NOT NULL DEFAULT 'PREVISTO',
    "valor_centavos" INTEGER NOT NULL,
    "observacoes" TEXT,
    "criado_em" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" DATETIME NOT NULL,
    CONSTRAINT "plantoes_vinculo_id_fkey" FOREIGN KEY ("vinculo_id") REFERENCES "vinculos" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_plantoes" ("atualizado_em", "criado_em", "data_hora_fim", "data_hora_inicio", "duracao_horas", "id", "observacoes", "origem", "status", "tipo", "valor_centavos", "vinculo_id") SELECT "atualizado_em", "criado_em", "data_hora_fim", "data_hora_inicio", "duracao_horas", "id", "observacoes", "origem", "status", "tipo", "valor_centavos", "vinculo_id" FROM "plantoes";
DROP TABLE "plantoes";
ALTER TABLE "new_plantoes" RENAME TO "plantoes";
CREATE INDEX "plantoes_vinculo_id_idx" ON "plantoes"("vinculo_id");
CREATE INDEX "plantoes_data_hora_inicio_idx" ON "plantoes"("data_hora_inicio");
CREATE INDEX "plantoes_status_idx" ON "plantoes"("status");
CREATE UNIQUE INDEX "plantoes_vinculo_id_data_hora_inicio_key" ON "plantoes"("vinculo_id", "data_hora_inicio");
CREATE TABLE "new_vinculos" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "usuario_id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "tipo_escala" TEXT NOT NULL,
    "horas_trabalho" INTEGER,
    "horas_descanso" INTEGER,
    "hora_inicio" TEXT NOT NULL,
    "hora_fim" TEXT,
    "data_ancora" DATETIME NOT NULL,
    "dias_semana" TEXT,
    "datas_especificas" TEXT,
    "valor_plantao" INTEGER NOT NULL,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "criado_em" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" DATETIME NOT NULL,
    CONSTRAINT "vinculos_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_vinculos" ("ativo", "atualizado_em", "criado_em", "data_ancora", "hora_inicio", "horas_descanso", "horas_trabalho", "id", "nome", "tipo_escala", "usuario_id", "valor_plantao") SELECT "ativo", "atualizado_em", "criado_em", "data_ancora", "hora_inicio", "horas_descanso", "horas_trabalho", "id", "nome", "tipo_escala", "usuario_id", "valor_plantao" FROM "vinculos";
DROP TABLE "vinculos";
ALTER TABLE "new_vinculos" RENAME TO "vinculos";
CREATE INDEX "vinculos_usuario_id_idx" ON "vinculos"("usuario_id");
CREATE INDEX "vinculos_usuario_id_ativo_idx" ON "vinculos"("usuario_id", "ativo");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
