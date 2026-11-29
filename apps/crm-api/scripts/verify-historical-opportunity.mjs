import assert from "node:assert/strict";
import { prisma } from "../dist/src/client.js";
import { OpportunityService } from "../dist/src/services/opportunityService.js";
import { TransitionOpportunitySchema } from "../dist/src/schemas/opportunity.schemas.js";

const actor = { id: 1, role: "SALES_REP" };
const historicalDate = "2024-06-03T00:00:00.000Z";
const closedInput = { stage: "CLOSED", outcome: "WON", outcomeAt: historicalDate, confirmedAmount: "12900", confirmedCurrency: "KES" };
assert.ok(TransitionOpportunitySchema.safeParse(closedInput).success);
assert.equal(TransitionOpportunitySchema.safeParse({ ...closedInput, outcomeAt: "2099-01-01T00:00:00.000Z" }).success, false);
assert.equal(TransitionOpportunitySchema.safeParse({ stage: "PROPOSAL", outcomeAt: historicalDate }).success, false);
assert.equal(TransitionOpportunitySchema.safeParse({ ...closedInput, confirmedAmount: undefined }).success, false);

// Stub persistence so this regression never connects to a database or changes demo data.
const service = new OpportunityService();
let current = { stage: "NEW", estimatedCloseAt: new Date(historicalDate) };
let saved;
service.getById = async () => current;
const updateMany = prisma.opportunity.updateMany;
prisma.opportunity.updateMany = async (args) => { saved = args; return { count: 1 }; };
try {
  await service.transition(actor, 1, { stage: "PROPOSAL" });
  assert.equal(saved.data.stage, "PROPOSAL");
  await service.transition(actor, 1, closedInput);
  assert.equal(saved.data.outcomeAt.toISOString(), historicalDate);
  assert.ok(saved.data.confirmedAt > saved.data.outcomeAt, "recording audit time must not be backdated");
  await service.transition(actor, 1, { ...closedInput, outcomeAt: undefined });
  assert.ok(Date.now() - saved.data.outcomeAt.getTime() < 1000);
  await assert.rejects(service.transition(actor, 1, { stage: "NEW" }), /INVALID_STAGE_TRANSITION/);
  current = { stage: "CLOSED" };
  await assert.rejects(service.transition(actor, 1, { stage: "PROPOSAL" }), /INVALID_STAGE_TRANSITION/);
  console.log("PASS: old estimated dates allow forward stages; historical closure, audit timestamps, validation and no reopening");
} finally {
  prisma.opportunity.updateMany = updateMany;
  await prisma.$disconnect();
}
