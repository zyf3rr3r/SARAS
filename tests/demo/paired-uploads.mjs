import assert from "node:assert/strict";
import { uploadForm } from "./rehearsal.mjs";
import { skills } from "./workflow-api.mjs";

export async function pairedUploads({ client, exams, password }) {
  const students = [];
  for (const [lab, identifier] of [["A", "2026-00001"], ["B", "2026-00006"]]) {
    const api = client(0);
    const { access_token: token, user } = await api("auth/login", null, { identifier, password });
    assert.equal(user.student_id, identifier);
    const [exam] = await api("exams", token);
    assert.equal(exam.id, exams[lab]);
    const scope = { exam_id: exam.id, cycle_id: exam.revalida_cycle_id };
    const { session } = await api("assessment-sessions/start", token, scope, 201);
    const uploads = [];
    for (const skill of skills) {
      const form = uploadForm(exam.id, skill, lab === "A");
      const item = await api("submissions", token, form, 201, session.session_token);
      assert.equal(item.status, "queued");
      assert.equal(item.skill_area, skill);
      uploads.push(item);
    }
    students.push({ scope, token, user, uploads });
  }
  return students;
}
