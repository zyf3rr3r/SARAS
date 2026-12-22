import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { cases, demoLogin, request, sample, skills, studentExam } from "./workflow-api.mjs";

const login = await demoLogin();
const students = [];
for (const scenario of cases) {
  const student = await studentExam(login, scenario);
  student.existing = await request(student.token, "submissions");
  if (student.existing.length) {
    assert(process.argv.includes("--resume"), "Use a fresh demo or resume an interrupted fixture run.");
    for (const s of student.existing) {
      assert.equal(s.exam_id, student.scope.exam_id);
      assert(!s.is_officially_released && skills.includes(s.skill_area));
      const { bytes } = sample(s.skill_area, scenario.correct);
      assert.equal(s.files.length, 1);
      assert.equal(s.files[0].file_hash_sha256, createHash("sha256").update(bytes).digest("hex"));
    }
  }
  students.push(student);
}

for (const { token, scope, number, correct, result, existing, user, reviewer } of students) {
  if (existing.length === skills.length) continue;
  if (existing.length) {
    const staff = await login(reviewer);
    const active = await request(staff.token, "assessment-sessions/active");
    const interrupted = active.find(s => s.student_id === user.id && s.exam_id === scope.exam_id);
    if (interrupted) {
      await request(staff.token, "assessment-sessions/" + interrupted.id + "/reset",
        { body: { reason: "Resume interrupted synthetic workflow test" } });
      console.log(number, "proctor reset of interrupted session passed");
    }
  }
  const session = await request(token, "assessment-sessions/start", { body: scope, status: 201 });
  const headers = { "X-Assessment-Session-Token": session.session.session_token };
  assert(session.session.session_token);
  for (const skill of skills) {
    if (existing.some(s => s.skill_area === skill)) continue;
    const { name, bytes } = sample(skill, correct);
    const body = new FormData();
    body.set("exam_id", String(scope.exam_id));
    body.set("skill_area", skill);
    body.set("file", new Blob([bytes]), name);
    const started = Date.now();
    const uploaded = await request(token, "submissions", { body, headers, status: 201 });
    assert.equal(uploaded.skill_area, skill);
    assert.equal(uploaded.status, "queued");
    console.log(number, skill, name, "queued", uploaded.id, Date.now() - started, "ms");
    if (skill === "spreadsheet") {
      await request(token, "submissions", { body, headers, status: 409 });
      console.log(number, "duplicate refused");
    }
  }
  await request(token, "assessment-sessions/complete", { headers, body: {} });
  await request(token, result("pdf"), { status: 403 });
  console.log(number, "session completed, pre-release PDF denied");
}
