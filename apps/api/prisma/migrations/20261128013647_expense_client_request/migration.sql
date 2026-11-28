-- AlterTable
ALTER TABLE "Expense" ADD COLUMN     "clientRequestId" UUID,
ADD COLUMN     "requestHash" CHAR(64);

-- CreateIndex
CREATE UNIQUE INDEX "Expense_createdById_clientRequestId_key" ON "Expense"("createdById", "clientRequestId");


-- O identificador do envio e o resumo do pedido andam juntos.
ALTER TABLE "Expense" ADD CONSTRAINT "Expense_request_complete"
  CHECK (("clientRequestId" IS NULL) = ("requestHash" IS NULL));
