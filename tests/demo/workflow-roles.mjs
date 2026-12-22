import assert from "node:assert/strict";
import { cases, demoLogin, request, skills, studentExam } from "./workflow-api.mjs";

const login = await demoLogin();
const students = [];
for (const c of cases) {
  const s = await studentExam(login, c);
  const files = await request(s.token, "submissions");
  assert.deepEqual(files.map(f => f.skill_area).sort(), [...skills].sort());
  for (const file of files) {
    assert.equal(file.student_id, s.user.id);
    assert.equal(file.exam_id, s.scope.exam_id);
    assert.equal(file.final_score, null);
    assert.equal(file.ai_assessment, null);
    assert.deepEqual(file.criterion_scores, []);
    assert.deepEqual(file.deterministic_checks, []);
  }
  s.word = files.find(f => f.skill_area === "word").id;
  await request(s.token, "rubrics", { status: 403 });
  await request(s.token, "submissions/" + s.word + "/ai-attempts", { status: 403 });
  await request(s.token, "submissions/" + s.word + "/confirm-score", { status: 403, body: {} });
  await request(s.token, s.release, { status: 403, body: s.scope });
  students.push(s);
  console.log("Student", s.number, "four submissions, hidden scores, rubric and internal AI access blocked");
}

for (const s of students) {
  const other = students.find(o => o !== s);
  await request(s.token, other.result("summary"), { status: 403 });
  await request(s.token, other.result("pdf"), { status: 403 });
  const { token, user } = await login(s.reviewer);
  const roster = await request(token, "proctor/roster");
  assert(roster.some(row => row.student_user_id === s.user.id && row.proctor_user_id === user.id));
  assert(!roster.some(row => row.student_user_id === other.user.id));
  await request(token, "proctor/submissions/" + other.word + "/review", { status: 403 });
  await request(token, other.release, { status: 403, body: other.scope });
  await request(token, s.release, { status: 422, body: s.scope });
  console.log(s.reviewer, "assigned roster only, cross-exam review and release denied, premature release blocked");
}

const roles = ["admin", "edp", "dean", "program_chair"];
for (const role of roles) {
  const { token } = await login(role);
  const audit = await request(token, "admin/audit-logs");
  assert(audit.data.length > 0);
  const exams = await request(token, "exams");
  for (const s of students) assert(exams.some(e => e.id === s.scope.exam_id));
  if (role === "admin" || role === "edp") {
    const users = await request(token, "admin/users");
    for (const name of [...roles, "student", "proctor", "faculty"]) assert(users.some(u => u.role === name));
    const rooms = await request(token, "admin/room-assignments");
    for (const s of students) {
      assert(rooms.some(r => r.student_user_id === s.user.id && r.proctor.role === s.reviewer && r.room.name === "Demo Lab " + s.lab));
    }
    const health = await request(token, "system/health");
    for (const engine of ["database", "docx_xlsx_parser", "ollama_ai", "programming_sandbox", "database_sandbox"]) {
      assert.equal(health.engines[engine], "online", engine);
    }
  } else {
    await request(token, "admin/users", { status: 403 });
    for (const s of students) {
      const data = await request(token, "analytics/exam/" + s.scope.exam_id + "/by-skill");
      assert(skills.every(skill => data[skill].count === 0 && data[skill].avg_score === null),
        "Expected a fresh demo without released scores.");
    }
  }
  const target = students[0];
  await request(token, "submissions/" + target.word + "/confirm-score", { status: 403, body: {} });
  await request(token, target.release, { status: 403, body: target.scope });
  console.log(role, "audit and assigned views passed, academic confirmation and release denied");
}
