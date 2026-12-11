import assert from "node:assert/strict";
import test from "node:test";
import { threadComplianceLine } from "./sms.ts";

test("threads say native sms until A2P is marked", () => {
  assert.match(threadComplianceLine(false), /open your phone/);
  assert.match(threadComplianceLine(true), /registered for A2P/);
});