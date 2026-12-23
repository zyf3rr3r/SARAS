import assert from "node:assert/strict";
import { uploadForm } from "./rehearsal.mjs";
import { skills } from "./workflow-api.mjs";

export async function verifyStaff({ api, password, exams, site, until, command, evaluate, signIn, resize, interruptSession }) {
  const students = [];
  for (const [lab, number] of [
    ["A", "2026-00001"],
    ["B", "2026-00006"],
  ]) {
    const { access_token: token, user } = await api("auth/login", null, { identifier: number, password });
    const [exam] = await api("exams", token);
    assert.equal(exam.id, exams[lab]);
    const scope = { exam_id: exam.id, cycle_id: exam.revalida_cycle_id };
    const { session } = await api("assessment-sessions/start", token, scope, 201);
    const file = await api("submissions", token, uploadForm(exam.id, "word"), 201, session.session_token);
    const result = "results/student/" + user.id + "/";
    const pdf = result + "pdf?" + new URLSearchParams(scope);
    const summary = result + "summary?" + new URLSearchParams(scope);
    const review = "proctor/submissions/" + file.id + "/review";
    const release = "proctor/students/" + user.id + "/release";
    const confirm = "submissions/" + file.id + "/confirm-score";
    await api(pdf, token, undefined, 403);
    await api(confirm, token, {}, 403);
    await api(release, token, scope, 403);
    const path = "submissions/" + file.id;
    const download = path + "/files/" + file.files[0].id;
    await api(path + "/ai-attempts", token, undefined, 403);
    await api(path + "/export-pdf", token, undefined, 403);
    students.push({ number, user, token, scope, review, release, confirm, summary, pdf, path, download });
  }

  const login = async (role, route) => {
    await signIn(role + "@saras.example.test", route);
    const token = await evaluate("localStorage.getItem('saras_token')");
    assert(token);
    assert.equal((await api("auth/me", token)).role, role);
    return token;
  };
  for (const [index, role] of ["proctor", "faculty"].entries()) {
    const student = students[index];
    const other = students[1 - index];
    await api(other.summary, student.token, undefined, 403);
    await api(other.pdf, student.token, undefined, 403);
    const privateRoutes = [other.path, other.path + "/files", other.download, other.download + "/inspect"];
    for (const route of privateRoutes) await api(route, student.token, undefined, 403);
    const token = await login(role, "/proctor");
    await command("Page.navigate", { url: new URL("/proctor/roster", site).href });
    const roster = await until(
      () => evaluate("document.querySelector('main')?.innerText"),
      text => text?.includes(student.number),
      role + " did not reach the assigned roster"
    );
    assert(!roster.includes(other.number));
    const rows = await api("proctor/roster", token);
    assert.equal(rows.length, 5);
    assert(rows.every(row => row.exam_id === student.scope.exam_id));
    assert.equal((await api(student.review, token)).status, "queued");
    await api(other.review, token, undefined, 403);
    for (const route of privateRoutes) await api(route, token, undefined, 403);
    await api(other.release, token, other.scope, 403);
    await api(student.release, token, student.scope, 422);
    console.log(role, "opened assigned roster. Other exam and incomplete release blocked.");
  }

  for (const role of ["admin", "edp", "program_chair", "dean"]) {
    const manages = role === "admin" || role === "edp";
    const token = await login(role, manages ? "/admin" : "/proctor/analytics");
    const audit = await api("admin/audit-logs", token);
    assert(audit.data.length > 0);
    if (manages) {
      const users = await api("admin/users", token);
      assert(students.every(s => users.some(u => u.id === s.user.id)));
    } else {
      await api("admin/users", token, undefined, 403);
      for (const examId of Object.values(exams)) {
        const aggregates = await api("analytics/exam/" + examId + "/by-skill", token);
        assert(skills.every(skill => aggregates[skill].count === 0 && aggregates[skill].avg_score === null));
      }
    }
    const [student] = students;
    await api(student.confirm, token, {}, 403);
    await api(student.release, token, student.scope, 403);
    console.log(role, "signed in, read scoped data and could not confirm or release scores.");
  }

  const [student] = students;
  await signIn(student.number, "/student");
  const replacement = await evaluate("localStorage.getItem('saras_token')");
  await api("auth/me", student.token, undefined, 401);
  const cards = 'section[aria-labelledby=required-work-title] article';
  await until(() => evaluate(`document.querySelectorAll('${cards}').length`), n => n === 4, "Missing student rows");
  await resize(390);
  interruptSession();
  await command("Page.reload", { ignoreCache: true });
  await until(() => evaluate("document.querySelector('main [role=alert] button')?.innerText"),
    label => label === "Retry session check", "Missing session recovery action");
  assert.equal(await evaluate("location.pathname"), "/student");
  assert.equal(await evaluate(`document.querySelectorAll('${cards}').length`), 0);
  assert.equal(await evaluate("document.documentElement.scrollWidth > innerWidth + 1"), false);
  await evaluate("document.querySelector('main [role=alert] button').focus()");
  assert.equal(await evaluate("document.activeElement?.innerText"), "Retry session check");
  await command("Input.dispatchKeyEvent", {
    type: "keyDown", key: "Enter", code: "Enter", text: "\r", unmodifiedText: "\r", windowsVirtualKeyCode: 13,
  });
  await command("Input.dispatchKeyEvent", { type: "keyUp", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 });
  await until(() => evaluate("!document.querySelector('main [role=alert] button')"),
    Boolean, "Session retry did not start", 4000);
  for (const width of [390, 768, 1440]) {
    await resize(width);
    const state = await until(
      () => evaluate(`(() => {
        const rows = Array.from(document.querySelectorAll('${cards}'), el => el.textContent);
        return { rows, overflow: document.documentElement.scrollWidth > innerWidth + 1 };
      })()`),
      value => value?.rows.length === 4 && value.rows.some(x => x.includes("Queued")),
      "The student dashboard did not show the uploaded Word file"
    );
    assert.equal(state.overflow, false);
    assert.equal(state.rows.filter(x => x.includes("No file submitted") && x.includes("Pending")).length, 3);
    assert(state.rows.some(x => x.includes("Queued") && x.includes("Track") && !x.includes("No file submitted")));
  }
  await api("auth/logout", replacement, {});
  await api("auth/me", replacement, undefined, 401);
  console.log("Student dashboard at 390, 768 and 1440 pixels passed. Replaced and logged-out sessions rejected.");
}
