/*
  Warnings:

  - Added the required column `data_hora_fim` to the `plantoes` table without a default value. This is not possible if the table is not empty.

*/
-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_plantoes" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "vinculo_id" TEXT NOT NULL,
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
INSERT INTO "new_plantoes" ("atualizado_em", "criado_em", "data_hora_inicio", "duracao_horas", "id", "observacoes", "status", "tipo", "valor_centavos", "vinculo_id") SELECT "atualizado_em", "criado_em", "data_hora_inicio", "duracao_horas", "id", "observacoes", "status", "tipo", "valor_centavos", "vinculo_id" FROM "plantoes";
DROP TABLE "plantoes";
ALTER TABLE "new_plantoes" RENAME TO "plantoes";
CREATE INDEX "plantoes_vinculo_id_idx" ON "plantoes"("vinculo_id");
CREATE INDEX "plantoes_data_hora_inicio_idx" ON "plantoes"("data_hora_inicio");
CREATE INDEX "plantoes_status_idx" ON "plantoes"("status");
CREATE UNIQUE INDEX "plantoes_vinculo_id_data_hora_inicio_key" ON "plantoes"("vinculo_id", "data_hora_inicio");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
