import assert from "node:assert/strict";
import test from "node:test";
import { filterApplications } from "./applicationsData.js";

const applications = [
  { id: "1", company: "Safaricom", jobTitle: "Frontend Developer", status: "Applied" },
  { id: "2", company: "Kenya Airways", jobTitle: "React Engineer", status: "Interview" },
  { id: "3", company: "Twiga Foods", jobTitle: "Backend Developer", status: "Rejected" },
];

test("filters applications by company or job title regardless of case", () => {
  assert.deepEqual(filterApplications(applications, "SAFARI", "All").map(({ id }) => id), ["1"]);
  assert.deepEqual(filterApplications(applications, "react", "All").map(({ id }) => id), ["2"]);
});

test("filters applications by status and combines with search", () => {
  assert.deepEqual(filterApplications(applications, "", "Interview").map(({ id }) => id), ["2"]);
  assert.deepEqual(filterApplications(applications, "developer", "Applied").map(({ id }) => id), ["1"]);
  assert.deepEqual(filterApplications(applications, "developer", "All").map(({ id }) => id), ["1", "3"]);
});
