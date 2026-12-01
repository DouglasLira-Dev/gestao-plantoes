/*
  Warnings:

  - You are about to drop the column `carga_horaria` on the `vinculos` table. All the data in the column will be lost.
  - You are about to drop the column `nome_local` on the `vinculos` table. All the data in the column will be lost.
  - You are about to drop the column `valor_plantao_centavos` on the `vinculos` table. All the data in the column will be lost.
  - Added the required column `data_ancora` to the `vinculos` table without a default value. This is not possible if the table is not empty.
  - Added the required column `hora_inicio` to the `vinculos` table without a default value. This is not possible if the table is not empty.
  - Added the required column `horas_descanso` to the `vinculos` table without a default value. This is not possible if the table is not empty.
  - Added the required column `horas_trabalho` to the `vinculos` table without a default value. This is not possible if the table is not empty.
  - Added the required column `nome` to the `vinculos` table without a default value. This is not possible if the table is not empty.
  - Added the required column `valor_plantao` to the `vinculos` table without a default value. This is not possible if the table is not empty.

*/
-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_vinculos" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "usuario_id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "tipo_escala" TEXT NOT NULL,
    "horas_trabalho" INTEGER NOT NULL,
    "horas_descanso" INTEGER NOT NULL,
    "data_ancora" DATETIME NOT NULL,
    "hora_inicio" TEXT NOT NULL,
    "valor_plantao" INTEGER NOT NULL,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "criado_em" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" DATETIME NOT NULL,
    CONSTRAINT "vinculos_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_vinculos" ("ativo", "atualizado_em", "criado_em", "id", "tipo_escala", "usuario_id") SELECT "ativo", "atualizado_em", "criado_em", "id", "tipo_escala", "usuario_id" FROM "vinculos";
DROP TABLE "vinculos";
ALTER TABLE "new_vinculos" RENAME TO "vinculos";
CREATE INDEX "vinculos_usuario_id_idx" ON "vinculos"("usuario_id");
CREATE INDEX "vinculos_usuario_id_ativo_idx" ON "vinculos"("usuario_id", "ativo");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
