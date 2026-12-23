"""
Build Publication-Grade UML Sequence Diagrams for SARAS:
  - Figure 8. Sequence Diagram – Student
      Covers: student deliverable upload, automated file validation, deterministic parsing, and AI rubric draft generation.
  - Figure 9. Sequence Diagram – Admin & Proctor
      Combines: proctor score audit/overrides, grade release, and admin rubric configuration into one administrative sequence.
"""

import os
import subprocess
import shutil

def get_student_sequence_svg():
    """
    Figure 8. Sequence Diagram – Student
    Lifelines:
      X_STUDENT = 85
      X_APP     = 250
      X_GATEWAY = 420
      X_QUEUE   = 590
      X_EVAL    = 760
      X_AI      = 930
      X_DB      = 1110
    """
    return '''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 1260" width="1200" height="1260" style="background:#FFFFFF; font-family: 'Segoe UI', Arial, -apple-system, BlinkMacSystemFont, Roboto, sans-serif;">
  <defs>
    <!-- Arrow Markers -->
    <marker id="arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#1E293B" />
    </marker>
    <marker id="arr-open" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 1 2 L 8 5 L 1 8" fill="none" stroke="#1E293B" stroke-width="1.4" />
    </marker>
  </defs>

  <!-- ===================================================================== -->
  <!-- TOP HEADER                                                            -->
  <!-- ===================================================================== -->
  <text x="65" y="44" fill="#000000" font-size="22" font-weight="800" letter-spacing="-0.3">2.8 Sequence Diagram – Student</text>

  <!-- ===================================================================== -->
  <!-- LIFELINE HEADERS & ICONS                                              -->
  <!-- ===================================================================== -->

  <!-- Lifeline 1: Student (Stick Figure) -->
  <g id="actor-student" transform="translate(85, 85)">
    <circle cx="0" cy="18" r="7.5" fill="#FFFFFF" stroke="#0F172A" stroke-width="1.5" />
    <path d="M 0 25.5 L 0 45" stroke="#0F172A" stroke-width="1.5" />
    <path d="M -13 33 L 13 33" stroke="#0F172A" stroke-width="1.5" />
    <path d="M 0 45 L -10 60" stroke="#0F172A" stroke-width="1.5" />
    <path d="M 0 45 L 10 60" stroke="#0F172A" stroke-width="1.5" />
    <text x="0" y="74" text-anchor="middle" fill="#0F172A" font-size="11" font-weight="700">Student</text>
  </g>

  <!-- Lifeline 2: SARAS Web App -->
  <g id="box-webapp" transform="translate(200, 115)">
    <rect x="0" y="0" width="100" height="42" rx="7" fill="#DCEBFC" stroke="#5B9BD5" stroke-width="1.2" />
    <text x="50" y="18" text-anchor="middle" fill="#0F172A" font-size="10.5" font-weight="700">SARAS</text>
    <text x="50" y="31" text-anchor="middle" fill="#0F172A" font-size="10.5" font-weight="700">Web App</text>
  </g>

  <!-- Lifeline 3: API Gateway & Ingestion -->
  <g id="box-gateway" transform="translate(365, 115)">
    <rect x="0" y="0" width="110" height="42" rx="7" fill="#DCEBFC" stroke="#5B9BD5" stroke-width="1.2" />
    <text x="55" y="18" text-anchor="middle" fill="#0F172A" font-size="10" font-weight="700">API Gateway &amp;</text>
    <text x="55" y="31" text-anchor="middle" fill="#0F172A" font-size="10" font-weight="700">Ingestion</text>
  </g>

  <!-- Lifeline 4: Queue & Orchestrator -->
  <g id="box-queue" transform="translate(535, 115)">
    <rect x="0" y="0" width="110" height="42" rx="7" fill="#DCEBFC" stroke="#5B9BD5" stroke-width="1.2" />
    <text x="55" y="18" text-anchor="middle" fill="#0F172A" font-size="10" font-weight="700">Queue &amp;</text>
    <text x="55" y="31" text-anchor="middle" fill="#0F172A" font-size="10" font-weight="700">Orchestrator</text>
  </g>

  <!-- Lifeline 5: Deterministic Evaluator -->
  <g id="box-eval" transform="translate(702, 115)">
    <rect x="0" y="0" width="116" height="42" rx="7" fill="#DCEBFC" stroke="#5B9BD5" stroke-width="1.2" />
    <text x="58" y="18" text-anchor="middle" fill="#0F172A" font-size="9.5" font-weight="700">Deterministic</text>
    <text x="58" y="31" text-anchor="middle" fill="#0F172A" font-size="9.5" font-weight="700">Evaluator</text>
  </g>

  <!-- Lifeline 6: AI Advisory Engine -->
  <g id="box-ai" transform="translate(875, 115)">
    <rect x="0" y="0" width="110" height="42" rx="7" fill="#DCEBFC" stroke="#5B9BD5" stroke-width="1.2" />
    <text x="55" y="18" text-anchor="middle" fill="#0F172A" font-size="10" font-weight="700">AI Advisory</text>
    <text x="55" y="31" text-anchor="middle" fill="#0F172A" font-size="10" font-weight="700">Engine</text>
  </g>

  <!-- Lifeline 7: Database (Cylinder) -->
  <g id="box-database" transform="translate(1080, 107)">
    <ellipse cx="30" cy="9" rx="27" ry="8" fill="#DCEBFC" stroke="#5B9BD5" stroke-width="1.2" />
    <path d="M 3 9 L 3 40 A 27 8 0 0 0 57 40 L 57 9" fill="#DCEBFC" stroke="#5B9BD5" stroke-width="1.2" />
    <path d="M 3 40 A 27 8 0 0 0 57 40" fill="none" stroke="#5B9BD5" stroke-width="1.2" />
    <text x="30" y="60" text-anchor="middle" fill="#0F172A" font-size="11" font-weight="700">Database</text>
  </g>

  <!-- ===================================================================== -->
  <!-- VERTICAL LIFELINES (DASHED LINES)                                     -->
  <!-- ===================================================================== -->
  <!-- Lifelines: x = 85, 250, 420, 590, 760, 930, 1110 -->
  <line x1="85" y1="168" x2="85" y2="1205" stroke="#64748B" stroke-width="1" stroke-dasharray="4,4" />
  <line x1="250" y1="157" x2="250" y2="1205" stroke="#64748B" stroke-width="1" stroke-dasharray="4,4" />
  <line x1="420" y1="157" x2="420" y2="1205" stroke="#64748B" stroke-width="1" stroke-dasharray="4,4" />
  <line x1="590" y1="157" x2="590" y2="1205" stroke="#64748B" stroke-width="1" stroke-dasharray="4,4" />
  <line x1="760" y1="157" x2="760" y2="1205" stroke="#64748B" stroke-width="1" stroke-dasharray="4,4" />
  <line x1="930" y1="157" x2="930" y2="1205" stroke="#64748B" stroke-width="1" stroke-dasharray="4,4" />
  <line x1="1110" y1="168" x2="1110" y2="1205" stroke="#64748B" stroke-width="1" stroke-dasharray="4,4" />

  <!-- ===================================================================== -->
  <!-- ACTIVATION BARS                                                       -->
  <!-- ===================================================================== -->
  <!-- Student activation bar -->
  <rect x="80" y="190" width="10" height="995" fill="#F8FAFC" stroke="#64748B" stroke-width="1" />
  <!-- Web App activation bar -->
  <rect x="245" y="190" width="10" height="115" fill="#FFFFFF" stroke="#64748B" stroke-width="1" />
  <rect x="245" y="325" width="10" height="260" fill="#FFFFFF" stroke="#64748B" stroke-width="1" />
  <rect x="245" y="1135" width="10" height="48" fill="#FFFFFF" stroke="#64748B" stroke-width="1" />
  <!-- API Gateway activation bar -->
  <rect x="415" y="215" width="10" height="85" fill="#FFFFFF" stroke="#64748B" stroke-width="1" />
  <rect x="415" y="380" width="10" height="175" fill="#FFFFFF" stroke="#64748B" stroke-width="1" />
  <!-- Queue & Orchestrator activation bar -->
  <rect x="585" y="490" width="10" height="660" fill="#FFFFFF" stroke="#64748B" stroke-width="1" />
  <!-- Deterministic Evaluator activation bar -->
  <rect x="755" y="620" width="10" height="240" fill="#FFFFFF" stroke="#64748B" stroke-width="1" />
  <!-- AI Advisory Engine activation bar -->
  <rect x="925" y="935" width="10" height="75" fill="#FFFFFF" stroke="#64748B" stroke-width="1" />

  <!-- ===================================================================== -->
  <!-- PHASE 1: INGRESS & TASK SELECTION                                     -->
  <!-- ===================================================================== -->
  <!-- 1. Select active Revalida session -->
  <text x="98" y="189" fill="#1E293B" font-size="8.6" font-weight="600">1. Select active Revalida session</text>
  <line x1="90" y1="195" x2="245" y2="195" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />

  <!-- 2. Fetch exam parameters & starter files -->
  <text x="260" y="214" fill="#1E293B" font-size="8.4" font-weight="600">2. Fetch exam parameters &amp; starter files</text>
  <line x1="255" y1="220" x2="415" y2="220" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />

  <!-- 3. Query authorized exam & rubric criteria -->
  <text x="430" y="239" fill="#1E293B" font-size="8.4" font-weight="600">3. Query authorized exam &amp; rubric criteria</text>
  <line x1="425" y1="245" x2="1110" y2="245" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />
  <!-- Note: exams table -->
  <g id="note-exams" transform="translate(1020, 234)">
    <rect x="0" y="0" width="125" height="20" fill="#FFF9DB" stroke="#D79B00" stroke-width="0.8" />
    <text x="62" y="13" text-anchor="middle" fill="#7B341E" font-size="7.4" font-weight="600">exams, rubrics tables</text>
  </g>

  <!-- Return: Exam metadata & rubric schema -->
  <text x="440" y="269" fill="#334155" font-size="8.2">Exam metadata &amp; rubric schema returned</text>
  <line x1="1110" y1="275" x2="425" y2="275" stroke="#1E293B" stroke-width="1.2" stroke-dasharray="4,3" marker-end="url(#arr-open)" />

  <text x="260" y="289" fill="#334155" font-size="8.2">Render starter files &amp; instructions</text>
  <line x1="415" y1="295" x2="255" y2="295" stroke="#1E293B" stroke-width="1.2" stroke-dasharray="4,3" marker-end="url(#arr-open)" />

  <!-- ===================================================================== -->
  <!-- PHASE 2: DELIVERABLE UPLOAD & CLIENT/SERVER PRE-VALIDATION            -->
  <!-- ===================================================================== -->
  <!-- 4. Upload practical deliverable -->
  <text x="98" y="322" fill="#1E293B" font-size="8.5" font-weight="600">4. Upload deliverable</text>
  <text x="98" y="332" fill="#475569" font-size="7.6">(.docx, .xlsx, code, .sql)</text>
  <line x1="90" y1="337" x2="245" y2="337" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />

  <!-- 5. Client pre-validation -->
  <text x="260" y="352" fill="#1E293B" font-size="8.2" font-weight="600">5. Client pre-validation</text>
  <text x="260" y="362" fill="#475569" font-size="7.6">(format allowlist &amp; size &le; 50MB)</text>
  <path d="M 255 368 L 285 368 L 285 380 L 255 380" fill="none" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />

  <!-- 6. Submit deliverable payload -->
  <text x="260" y="394" fill="#1E293B" font-size="8.4" font-weight="600">6. Submit deliverable payload (POST /submissions)</text>
  <line x1="255" y1="400" x2="415" y2="400" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />

  <!-- 7. Validate session window & attempt eligibility -->
  <text x="430" y="416" fill="#1E293B" font-size="8.4" font-weight="600">7. Validate session window &amp; attempt eligibility</text>
  <line x1="425" y1="422" x2="1110" y2="422" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />
  <!-- Note: submissions table -->
  <g id="note-submissions" transform="translate(1035, 411)">
    <rect x="0" y="0" width="110" height="20" fill="#FFF9DB" stroke="#D79B00" stroke-width="0.8" />
    <text x="55" y="13" text-anchor="middle" fill="#7B341E" font-size="7.4" font-weight="600">submissions table</text>
  </g>

  <!-- opt container: File Storage & Queue Dispatch -->
  <rect x="55" y="440" width="1100" height="92" fill="none" stroke="#94A3B8" stroke-width="1" />
  <rect x="55" y="440" width="36" height="20" fill="#E2E8F0" stroke="#94A3B8" stroke-width="1" />
  <text x="73" y="454" text-anchor="middle" fill="#0F172A" font-size="9" font-weight="800">opt</text>
  <text x="100" y="454" fill="#0F172A" font-size="9.5" font-weight="700">File Storage &amp; Queue Ingestion</text>

  <!-- 8a. Store raw file blob in private directory -->
  <text x="430" y="468" fill="#1E293B" font-size="8.2" font-weight="600">8a. Store raw file blob in private directory</text>
  <line x1="425" y1="474" x2="1110" y2="474" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />
  <!-- Note: private storage -->
  <g id="note-storage" transform="translate(995, 463)">
    <rect x="0" y="0" width="150" height="20" fill="#FFF9DB" stroke="#D79B00" stroke-width="0.8" />
    <text x="75" y="13" text-anchor="middle" fill="#7B341E" font-size="7.2" font-weight="600">storage/app/submissions/{id}</text>
  </g>

  <!-- 8b. Dispatch ProcessGradingJob to queue -->
  <text x="430" y="496" fill="#1E293B" font-size="8.3" font-weight="600">8b. Dispatch grading job to Redis queue</text>
  <line x1="425" y1="502" x2="585" y2="502" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />

  <!-- 9. HTTP 202 Accepted & tracking reference -->
  <text x="260" y="542" fill="#1E293B" font-size="8.4" font-weight="600">9. HTTP 202 Accepted &amp; tracking reference</text>
  <line x1="415" y1="548" x2="255" y2="548" stroke="#1E293B" stroke-width="1.2" stroke-dasharray="4,3" marker-end="url(#arr-open)" />

  <!-- 10. Display submission queued & reference ID -->
  <text x="98" y="563" fill="#1E293B" font-size="8.3" font-weight="600">10. Display submission queued</text>
  <text x="98" y="573" fill="#475569" font-size="7.6">&amp; tracking reference ID</text>
  <line x1="245" y1="578" x2="90" y2="578" stroke="#1E293B" stroke-width="1.2" stroke-dasharray="4,3" marker-end="url(#arr-open)" />

  <!-- ===================================================================== -->
  <!-- PHASE 3: BACKGROUND WORKER & DETERMINISTIC PARSING                    -->
  <!-- ===================================================================== -->
  <!-- 11. Dequeue job & acquire record lock -->
  <text x="600" y="594" fill="#1E293B" font-size="8.4" font-weight="600">11. Dequeue grading job &amp; acquire record lock (status = checking)</text>
  <line x1="595" y1="600" x2="1110" y2="600" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />
  <!-- Note: row lock -->
  <g id="note-lock" transform="translate(1040, 589)">
    <rect x="0" y="0" width="105" height="20" fill="#FFF9DB" stroke="#D79B00" stroke-width="0.8" />
    <text x="52" y="13" text-anchor="middle" fill="#7B341E" font-size="7.2" font-weight="600">exclusive row lock</text>
  </g>

  <!-- 12. Dispatch deliverable blob for inspection -->
  <text x="600" y="621" fill="#1E293B" font-size="8.4" font-weight="600">12. Dispatch deliverable blob for domain parsing</text>
  <line x1="595" y1="627" x2="755" y2="627" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />

  <!-- alt container: Skill Domain Deterministic Parsing -->
  <rect x="55" y="642" width="1100" height="225" fill="none" stroke="#94A3B8" stroke-width="1" />
  <rect x="55" y="642" width="36" height="20" fill="#E2E8F0" stroke="#94A3B8" stroke-width="1" />
  <text x="73" y="656" text-anchor="middle" fill="#0F172A" font-size="9" font-weight="800">alt</text>
  <text x="100" y="656" fill="#0F172A" font-size="9.5" font-weight="700">Skill Domain Deterministic Parsing</text>

  <!-- Word Processing (.docx) -->
  <text x="110" y="674" fill="#0F172A" font-size="8.8" font-weight="700">Word Processing (.docx)</text>
  <line x1="765" y1="676" x2="1110" y2="676" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />
  <text x="775" y="670" fill="#334155" font-size="8.1">Validate AST heading tree, margins &amp; paragraph quotas</text>
  <g id="note-word" transform="translate(1015, 666)">
    <rect x="0" y="0" width="130" height="20" fill="#FFF9DB" stroke="#D79B00" stroke-width="0.8" />
    <text x="65" y="13" text-anchor="middle" fill="#7B341E" font-size="7.2">word_deterministic_checks</text>
  </g>

  <!-- Divider 1 -->
  <line x1="55" y1="696" x2="1155" y2="696" stroke="#94A3B8" stroke-width="0.8" stroke-dasharray="4,4" />

  <!-- Spreadsheet (.xlsx) -->
  <text x="110" y="718" fill="#0F172A" font-size="8.8" font-weight="700">Spreadsheet (.xlsx)</text>
  <line x1="765" y1="720" x2="1110" y2="720" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />
  <text x="775" y="714" fill="#334155" font-size="8.1">Parse formula syntax (SUM, IF, VLOOKUP) &amp; chart objects</text>
  <g id="note-xlsx" transform="translate(1005, 710)">
    <rect x="0" y="0" width="140" height="20" fill="#FFF9DB" stroke="#D79B00" stroke-width="0.8" />
    <text x="70" y="13" text-anchor="middle" fill="#7B341E" font-size="7.2">spreadsheet_deterministic_checks</text>
  </g>

  <!-- Divider 2 -->
  <line x1="55" y1="740" x2="1155" y2="740" stroke="#94A3B8" stroke-width="0.8" stroke-dasharray="4,4" />

  <!-- Programming (Code) -->
  <text x="110" y="762" fill="#0F172A" font-size="8.8" font-weight="700">Programming (Code)</text>
  <line x1="765" y1="764" x2="1110" y2="764" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />
  <text x="775" y="758" fill="#334155" font-size="8.1">Dispatch to Judge0 sandbox &amp; execute automated unit tests</text>
  <g id="note-code" transform="translate(1015, 754)">
    <rect x="0" y="0" width="130" height="20" fill="#FFF9DB" stroke="#D79B00" stroke-width="0.8" />
    <text x="65" y="13" text-anchor="middle" fill="#7B341E" font-size="7.2">code_deterministic_checks</text>
  </g>

  <!-- Divider 3 -->
  <line x1="55" y1="784" x2="1155" y2="784" stroke="#94A3B8" stroke-width="0.8" stroke-dasharray="4,4" />

  <!-- Database (SQL) -->
  <text x="110" y="806" fill="#0F172A" font-size="8.8" font-weight="700">Database (SQL)</text>
  <line x1="765" y1="808" x2="1110" y2="808" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />
  <text x="775" y="802" fill="#334155" font-size="8.1">Verify DDL schema, foreign key integrity &amp; test query outputs</text>
  <g id="note-sql" transform="translate(1020, 798)">
    <rect x="0" y="0" width="125" height="20" fill="#FFF9DB" stroke="#D79B00" stroke-width="0.8" />
    <text x="62" y="13" text-anchor="middle" fill="#7B341E" font-size="7.2">sql_deterministic_checks</text>
  </g>

  <!-- 13. Return deterministic check summary -->
  <text x="600" y="838" fill="#334155" font-size="8.2">13. Return check summary &amp;</text>
  <text x="600" y="848" fill="#475569" font-size="7.6">metric pass ratio</text>
  <line x1="755" y1="854" x2="595" y2="854" stroke="#1E293B" stroke-width="1.2" stroke-dasharray="4,3" marker-end="url(#arr-open)" />

  <!-- 14. Update submission status to "checked" -->
  <text x="600" y="879" fill="#1E293B" font-size="8.4" font-weight="600">14. Update submission status to "checked"</text>
  <line x1="595" y1="885" x2="1110" y2="885" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />

  <!-- ===================================================================== -->
  <!-- PHASE 4: AI RUBRIC ADVISORY DRAFT GENERATION                          -->
  <!-- ===================================================================== -->
  <!-- 15. Synthesize prompt -->
  <text x="600" y="904" fill="#1E293B" font-size="8.2" font-weight="600">15. Synthesize prompt</text>
  <text x="600" y="914" fill="#475569" font-size="7.6">(rubric criteria + code/doc extract + check metrics)</text>
  <path d="M 595 918 L 625 918 L 625 930 L 595 930" fill="none" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />

  <!-- 16. Request advisory evaluation -->
  <text x="600" y="942" fill="#1E293B" font-size="8.4" font-weight="600">16. Request AI advisory evaluation (POST /api/generate)</text>
  <line x1="595" y1="948" x2="925" y2="948" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />

  <!-- alt container: Advisory Inference & Heuristic Failover -->
  <rect x="55" y="960" width="1100" height="105" fill="none" stroke="#94A3B8" stroke-width="1" />
  <rect x="55" y="960" width="36" height="20" fill="#E2E8F0" stroke="#94A3B8" stroke-width="1" />
  <text x="73" y="974" text-anchor="middle" fill="#0F172A" font-size="9" font-weight="800">alt</text>
  <text x="100" y="974" fill="#0F172A" font-size="9.5" font-weight="700">Advisory Inference &amp; Heuristic Failover</text>

  <!-- LLM Inference Success -->
  <text x="110" y="990" fill="#0F172A" font-size="8.8" font-weight="700">[Ollama Daemon Responsive]</text>
  <text x="940" y="978" fill="#334155" font-size="8.0">Llama 3.1 / Qwen 2.5 evaluates rubric criteria</text>
  <path d="M 935 982 L 965 982 L 965 994 L 935 994" fill="none" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />
  <text x="600" y="1004" fill="#334155" font-size="8.2">Return structured JSON (advisory scores, confidence, remarks)</text>
  <line x1="925" y1="1010" x2="595" y2="1010" stroke="#1E293B" stroke-width="1.2" stroke-dasharray="4,3" marker-end="url(#arr-open)" />

  <!-- Divider 1 -->
  <line x1="55" y1="1025" x2="1155" y2="1025" stroke="#94A3B8" stroke-width="0.8" stroke-dasharray="4,4" />

  <!-- Heuristic Fallback -->
  <text x="110" y="1048" fill="#0F172A" font-size="8.8" font-weight="700">[Timeout / Daemon Offline]</text>
  <text x="600" y="1048" fill="#C2410C" font-size="8.2" font-weight="600">Deterministic Heuristic Failover: Score = 60 + (Passed_Checks / Total_Checks &times; 35)</text>

  <!-- 17. Record AI advisory ratings -->
  <text x="600" y="1083" fill="#1E293B" font-size="8.4" font-weight="600">17. Record AI advisory ratings &amp; criterion remarks</text>
  <line x1="595" y1="1089" x2="1110" y2="1089" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />
  <!-- Note: ai_assessments table -->
  <g id="note-ai-assess" transform="translate(1030, 1078)">
    <rect x="0" y="0" width="115" height="20" fill="#FFF9DB" stroke="#D79B00" stroke-width="0.8" />
    <text x="57" y="13" text-anchor="middle" fill="#7B341E" font-size="7.2" font-weight="600">ai_assessments table</text>
  </g>

  <!-- 18. Commit provisional composite score -->
  <text x="600" y="1111" fill="#1E293B" font-size="8.4" font-weight="600">18. Commit provisional composite score (status = provisional)</text>
  <line x1="595" y1="1117" x2="1110" y2="1117" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />
  <!-- Note: final_scores provisional -->
  <g id="note-provisional" transform="translate(1015, 1106)">
    <rect x="0" y="0" width="135" height="20" fill="#FFF9DB" stroke="#D79B00" stroke-width="0.8" />
    <text x="67" y="13" text-anchor="middle" fill="#7B341E" font-size="7.2" font-weight="600">final_scores (provisional)</text>
  </g>

  <!-- ===================================================================== -->
  <!-- PHASE 5: STATUS NOTIFICATION & TELEMETRY                              -->
  <!-- ===================================================================== -->
  <!-- 19. Publish evaluation state update event -->
  <text x="260" y="1139" fill="#1E293B" font-size="8.4" font-weight="600">19. Publish evaluation state update (status = provisional)</text>
  <line x1="585" y1="1145" x2="255" y2="1145" stroke="#1E293B" stroke-width="1.2" stroke-dasharray="4,3" marker-end="url(#arr-open)" />

  <!-- 20. Display "Provisional Grading Complete" -->
  <text x="98" y="1160" fill="#1E293B" font-size="8.3" font-weight="600">20. Display provisional status</text>
  <text x="98" y="1170" fill="#475569" font-size="7.6">(pending proctor review)</text>
  <line x1="245" y1="1175" x2="90" y2="1175" stroke="#1E293B" stroke-width="1.2" stroke-dasharray="4,3" marker-end="url(#arr-open)" />

  <!-- ===================================================================== -->
  <!-- BOTTOM FIGURE CAPTION                                                 -->
  <!-- ===================================================================== -->
  <text x="600" y="1235" text-anchor="middle" fill="#000000" font-size="17" font-weight="700" font-style="italic">Figure 8. Sequence Diagram – Student</text>
</svg>'''

def get_admin_proctor_sequence_svg():
    """
    Figure 9. Sequence Diagram – Admin & Proctor
    Lifelines:
      X_ADMIN   = 75
      X_PROCTOR = 205
      X_PORTAL  = 385
      X_SVC     = 565
      X_ENGINE  = 755
      X_NOTIF   = 935
      X_DB      = 1125
    """
    return '''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1220 1260" width="1220" height="1260" style="background:#FFFFFF; font-family: 'Segoe UI', Arial, -apple-system, BlinkMacSystemFont, Roboto, sans-serif;">
  <defs>
    <!-- Arrow Markers -->
    <marker id="arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#1E293B" />
    </marker>
    <marker id="arr-open" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 1 2 L 8 5 L 1 8" fill="none" stroke="#1E293B" stroke-width="1.4" />
    </marker>
  </defs>

  <!-- ===================================================================== -->
  <!-- TOP HEADER                                                            -->
  <!-- ===================================================================== -->
  <text x="65" y="44" fill="#000000" font-size="22" font-weight="800" letter-spacing="-0.3">2.9 Sequence Diagram – Admin &amp; Proctor</text>

  <!-- ===================================================================== -->
  <!-- LIFELINE HEADERS & ICONS                                              -->
  <!-- ===================================================================== -->

  <!-- Lifeline 1: Admin (Stick Figure) -->
  <g id="actor-admin" transform="translate(75, 85)">
    <circle cx="0" cy="18" r="7.5" fill="#FFFFFF" stroke="#0F172A" stroke-width="1.5" />
    <path d="M 0 25.5 L 0 45" stroke="#0F172A" stroke-width="1.5" />
    <path d="M -13 33 L 13 33" stroke="#0F172A" stroke-width="1.5" />
    <path d="M 0 45 L -10 60" stroke="#0F172A" stroke-width="1.5" />
    <path d="M 0 45 L 10 60" stroke="#0F172A" stroke-width="1.5" />
    <text x="0" y="74" text-anchor="middle" fill="#0F172A" font-size="11" font-weight="700">Admin</text>
  </g>

  <!-- Lifeline 2: Proctor (Stick Figure) -->
  <g id="actor-proctor" transform="translate(205, 85)">
    <circle cx="0" cy="18" r="7.5" fill="#FFFFFF" stroke="#0F172A" stroke-width="1.5" />
    <path d="M 0 25.5 L 0 45" stroke="#0F172A" stroke-width="1.5" />
    <path d="M -13 33 L 13 33" stroke="#0F172A" stroke-width="1.5" />
    <path d="M 0 45 L -10 60" stroke="#0F172A" stroke-width="1.5" />
    <path d="M 0 45 L 10 60" stroke="#0F172A" stroke-width="1.5" />
    <text x="0" y="74" text-anchor="middle" fill="#0F172A" font-size="11" font-weight="700">Proctor</text>
  </g>

  <!-- Lifeline 3: SARAS Web Portal -->
  <g id="box-portal" transform="translate(330, 115)">
    <rect x="0" y="0" width="110" height="42" rx="7" fill="#DCEBFC" stroke="#5B9BD5" stroke-width="1.2" />
    <text x="55" y="18" text-anchor="middle" fill="#0F172A" font-size="10.5" font-weight="700">SARAS</text>
    <text x="55" y="31" text-anchor="middle" fill="#0F172A" font-size="10.5" font-weight="700">Web Portal</text>
  </g>

  <!-- Lifeline 4: Admin & Proctor Service -->
  <g id="box-svc" transform="translate(502, 115)">
    <rect x="0" y="0" width="125" height="42" rx="7" fill="#DCEBFC" stroke="#5B9BD5" stroke-width="1.2" />
    <text x="62" y="18" text-anchor="middle" fill="#0F172A" font-size="9.5" font-weight="700">Admin &amp; Proctor</text>
    <text x="62" y="31" text-anchor="middle" fill="#0F172A" font-size="9.5" font-weight="700">Service</text>
  </g>

  <!-- Lifeline 5: Rubric & Score Engine -->
  <g id="box-engine" transform="translate(692, 115)">
    <rect x="0" y="0" width="125" height="42" rx="7" fill="#DCEBFC" stroke="#5B9BD5" stroke-width="1.2" />
    <text x="62" y="18" text-anchor="middle" fill="#0F172A" font-size="9.5" font-weight="700">Rubric &amp; Score</text>
    <text x="62" y="31" text-anchor="middle" fill="#0F172A" font-size="9.5" font-weight="700">Engine</text>
  </g>

  <!-- Lifeline 6: Notification Module -->
  <g id="box-notification" transform="translate(880, 115)">
    <rect x="0" y="0" width="110" height="42" rx="7" fill="#DCEBFC" stroke="#5B9BD5" stroke-width="1.2" />
    <text x="55" y="18" text-anchor="middle" fill="#0F172A" font-size="10" font-weight="700">Notification</text>
    <text x="55" y="31" text-anchor="middle" fill="#0F172A" font-size="10" font-weight="700">Module</text>
  </g>

  <!-- Lifeline 7: Database (Cylinder) -->
  <g id="box-database" transform="translate(1095, 107)">
    <ellipse cx="30" cy="9" rx="27" ry="8" fill="#DCEBFC" stroke="#5B9BD5" stroke-width="1.2" />
    <path d="M 3 9 L 3 40 A 27 8 0 0 0 57 40 L 57 9" fill="#DCEBFC" stroke="#5B9BD5" stroke-width="1.2" />
    <path d="M 3 40 A 27 8 0 0 0 57 40" fill="none" stroke="#5B9BD5" stroke-width="1.2" />
    <text x="30" y="60" text-anchor="middle" fill="#0F172A" font-size="11" font-weight="700">Database</text>
  </g>

  <!-- ===================================================================== -->
  <!-- VERTICAL LIFELINES (DASHED LINES)                                     -->
  <!-- ===================================================================== -->
  <!-- Lifelines: x = 75, 205, 385, 565, 755, 935, 1125 -->
  <line x1="75" y1="168" x2="75" y2="1210" stroke="#64748B" stroke-width="1" stroke-dasharray="4,4" />
  <line x1="205" y1="168" x2="205" y2="1210" stroke="#64748B" stroke-width="1" stroke-dasharray="4,4" />
  <line x1="385" y1="157" x2="385" y2="1210" stroke="#64748B" stroke-width="1" stroke-dasharray="4,4" />
  <line x1="565" y1="157" x2="565" y2="1210" stroke="#64748B" stroke-width="1" stroke-dasharray="4,4" />
  <line x1="755" y1="157" x2="755" y2="1210" stroke="#64748B" stroke-width="1" stroke-dasharray="4,4" />
  <line x1="935" y1="157" x2="935" y2="1210" stroke="#64748B" stroke-width="1" stroke-dasharray="4,4" />
  <line x1="1125" y1="168" x2="1125" y2="1210" stroke="#64748B" stroke-width="1" stroke-dasharray="4,4" />

  <!-- ===================================================================== -->
  <!-- ACTIVATION BARS                                                       -->
  <!-- ===================================================================== -->
  <!-- Admin activation bar -->
  <rect x="70" y="190" width="10" height="365" fill="#F8FAFC" stroke="#64748B" stroke-width="1" />
  <!-- Proctor activation bar -->
  <rect x="200" y="575" width="10" height="630" fill="#F8FAFC" stroke="#64748B" stroke-width="1" />
  <!-- Web Portal activation bar -->
  <rect x="380" y="190" width="10" height="365" fill="#FFFFFF" stroke="#64748B" stroke-width="1" />
  <rect x="380" y="575" width="10" height="630" fill="#FFFFFF" stroke="#64748B" stroke-width="1" />
  <!-- Admin & Proctor Service activation bar -->
  <rect x="560" y="215" width="10" height="320" fill="#FFFFFF" stroke="#64748B" stroke-width="1" />
  <rect x="560" y="600" width="10" height="580" fill="#FFFFFF" stroke="#64748B" stroke-width="1" />
  <!-- Rubric & Score Engine activation bar -->
  <rect x="750" y="295" width="10" height="155" fill="#FFFFFF" stroke="#64748B" stroke-width="1" />
  <rect x="750" y="730" width="10" height="70" fill="#FFFFFF" stroke="#64748B" stroke-width="1" />
  <!-- Notification Module activation bar -->
  <rect x="930" y="1110" width="10" height="40" fill="#FFFFFF" stroke="#64748B" stroke-width="1" />

  <!-- ===================================================================== -->
  <!-- PHASE 1: ADMIN EXAM AUTHORING & RUBRIC CONFIGURATION                  -->
  <!-- ===================================================================== -->
  <!-- 1. Authenticate & open Admin Console -->
  <text x="90" y="189" fill="#1E293B" font-size="8.6" font-weight="600">1. Authenticate &amp; open Admin Console</text>
  <line x1="80" y1="195" x2="380" y2="195" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />

  <!-- 2. Define Revalida exam session -->
  <text x="395" y="212" fill="#1E293B" font-size="8.3" font-weight="600">2. Define Revalida exam session</text>
  <text x="395" y="222" fill="#475569" font-size="7.5">(schedules, passing score, attempts)</text>
  <line x1="390" y1="227" x2="560" y2="227" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />

  <!-- 3. Initialize examination entity -->
  <text x="575" y="243" fill="#1E293B" font-size="8.4" font-weight="600">3. Initialize examination entity</text>
  <line x1="570" y1="249" x2="1125" y2="249" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />
  <!-- Note: exams table -->
  <g id="note-exams" transform="translate(1060, 238)">
    <rect x="0" y="0" width="90" height="20" fill="#FFF9DB" stroke="#D79B00" stroke-width="0.8" />
    <text x="45" y="13" text-anchor="middle" fill="#7B341E" font-size="7.4" font-weight="600">exams table</text>
  </g>

  <!-- alt container: Rubric Configuration by Competency Domain -->
  <rect x="55" y="270" width="1120" height="205" fill="none" stroke="#94A3B8" stroke-width="1" />
  <rect x="55" y="270" width="36" height="20" fill="#E2E8F0" stroke="#94A3B8" stroke-width="1" />
  <text x="73" y="284" text-anchor="middle" fill="#0F172A" font-size="9" font-weight="800">alt</text>
  <text x="100" y="284" fill="#0F172A" font-size="9.5" font-weight="700">Rubric Configuration by Competency Domain</text>

  <!-- Word Processing Rubric -->
  <text x="90" y="302" fill="#0F172A" font-size="8.8" font-weight="700">Word Processing</text>
  <line x1="570" y1="306" x2="750" y2="306" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />
  <text x="575" y="300" fill="#334155" font-size="7.9">Configure headings, margins &amp; layout</text>
  <line x1="760" y1="306" x2="1125" y2="306" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />
  <text x="770" y="300" fill="#334155" font-size="8.0">Commit word rubric criteria</text>
  <g id="note-rubric-word" transform="translate(1025, 296)">
    <rect x="0" y="0" width="125" height="20" fill="#FFF9DB" stroke="#D79B00" stroke-width="0.8" />
    <text x="62" y="13" text-anchor="middle" fill="#7B341E" font-size="7.2">word_rubric_criteria</text>
  </g>

  <!-- Divider 1 -->
  <line x1="55" y1="326" x2="1175" y2="326" stroke="#94A3B8" stroke-width="0.8" stroke-dasharray="4,4" />

  <!-- Spreadsheet Rubric -->
  <text x="90" y="346" fill="#0F172A" font-size="8.8" font-weight="700">Spreadsheet</text>
  <line x1="570" y1="350" x2="750" y2="350" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />
  <text x="575" y="344" fill="#334155" font-size="7.9">Configure formulas &amp; chart rules</text>
  <line x1="760" y1="350" x2="1125" y2="350" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />
  <text x="770" y="344" fill="#334155" font-size="8.0">Commit spreadsheet rubric criteria</text>
  <g id="note-rubric-xlsx" transform="translate(1010, 340)">
    <rect x="0" y="0" width="140" height="20" fill="#FFF9DB" stroke="#D79B00" stroke-width="0.8" />
    <text x="70" y="13" text-anchor="middle" fill="#7B341E" font-size="7.2">spreadsheet_rubric_criteria</text>
  </g>

  <!-- Divider 2 -->
  <line x1="55" y1="370" x2="1175" y2="370" stroke="#94A3B8" stroke-width="0.8" stroke-dasharray="4,4" />

  <!-- Programming Rubric -->
  <text x="90" y="390" fill="#0F172A" font-size="8.8" font-weight="700">Programming (Judge0)</text>
  <line x1="570" y1="394" x2="750" y2="394" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />
  <text x="575" y="388" fill="#334155" font-size="7.9">Upload test cases &amp; logic weights</text>
  <line x1="760" y1="394" x2="1125" y2="394" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />
  <text x="770" y="388" fill="#334155" font-size="8.0">Commit code test suite &amp; criteria</text>
  <g id="note-rubric-code" transform="translate(1025, 384)">
    <rect x="0" y="0" width="125" height="20" fill="#FFF9DB" stroke="#D79B00" stroke-width="0.8" />
    <text x="62" y="13" text-anchor="middle" fill="#7B341E" font-size="7.2">code_rubric_criteria</text>
  </g>

  <!-- Divider 3 -->
  <line x1="55" y1="414" x2="1175" y2="414" stroke="#94A3B8" stroke-width="0.8" stroke-dasharray="4,4" />

  <!-- Database SQL Rubric -->
  <text x="90" y="434" fill="#0F172A" font-size="8.8" font-weight="700">Database (SQL)</text>
  <line x1="570" y1="438" x2="750" y2="438" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />
  <text x="575" y="432" fill="#334155" font-size="7.9">Upload DDL constraints &amp; queries</text>
  <line x1="760" y1="438" x2="1125" y2="438" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />
  <text x="770" y="432" fill="#334155" font-size="8.0">Commit SQL verification criteria</text>
  <g id="note-rubric-sql" transform="translate(1025, 428)">
    <rect x="0" y="0" width="125" height="20" fill="#FFF9DB" stroke="#D79B00" stroke-width="0.8" />
    <text x="62" y="13" text-anchor="middle" fill="#7B341E" font-size="7.2">sql_rubric_criteria</text>
  </g>

  <!-- 4. Assign proctors to laboratory rooms & cohorts -->
  <text x="575" y="489" fill="#1E293B" font-size="8.4" font-weight="600">4. Assign proctors to laboratory rooms &amp; cohorts</text>
  <line x1="570" y1="495" x2="1125" y2="495" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />
  <!-- Note: proctor_assignments table -->
  <g id="note-proctor-assign" transform="translate(1005, 484)">
    <rect x="0" y="0" width="145" height="20" fill="#FFF9DB" stroke="#D79B00" stroke-width="0.8" />
    <text x="72" y="13" text-anchor="middle" fill="#7B341E" font-size="7.2" font-weight="600">proctor_assignments table</text>
  </g>

  <!-- 5. Publish examination session -->
  <text x="395" y="519" fill="#1E293B" font-size="8.4" font-weight="600">5. Publish examination session (status = active)</text>
  <line x1="560" y1="525" x2="390" y2="525" stroke="#1E293B" stroke-width="1.2" stroke-dasharray="4,3" marker-end="url(#arr-open)" />

  <text x="90" y="541" fill="#334155" font-size="8.1">Display "Exam Published &amp; Ready for Ingress"</text>
  <line x1="380" y1="547" x2="80" y2="547" stroke="#1E293B" stroke-width="1.2" stroke-dasharray="4,3" marker-end="url(#arr-open)" />

  <!-- ===================================================================== -->
  <!-- PHASE 2: PROCTOR LIVE MONITORING & GRADING QUEUE INGRESS              -->
  <!-- ===================================================================== -->
  <!-- 6. Authenticate & access Proctor Portal -->
  <text x="215" y="574" fill="#1E293B" font-size="8.6" font-weight="600">6. Open Proctor Portal</text>
  <line x1="210" y1="580" x2="380" y2="580" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />

  <!-- 7. Request assigned laboratory room submissions -->
  <text x="395" y="597" fill="#1E293B" font-size="8.2" font-weight="600">7. Request assigned room</text>
  <text x="395" y="607" fill="#475569" font-size="7.5">examinee submissions</text>
  <line x1="390" y1="612" x2="560" y2="612" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />

  <!-- 8. Query pending review queue -->
  <text x="575" y="627" fill="#1E293B" font-size="8.4" font-weight="600">8. Query pending review queue (status = provisional)</text>
  <line x1="570" y1="633" x2="1125" y2="633" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />
  <!-- Note: submissions table -->
  <g id="note-queue-sub" transform="translate(1015, 622)">
    <rect x="0" y="0" width="135" height="20" fill="#FFF9DB" stroke="#D79B00" stroke-width="0.8" />
    <text x="67" y="13" text-anchor="middle" fill="#7B341E" font-size="7.2" font-weight="600">submissions (provisional)</text>
  </g>

  <!-- 9. Return queue list -->
  <text x="575" y="657" fill="#334155" font-size="8.2">9. Return queue list with preliminary deterministic &amp; AI scores</text>
  <line x1="1125" y1="663" x2="570" y2="663" stroke="#1E293B" stroke-width="1.2" stroke-dasharray="4,3" marker-end="url(#arr-open)" />

  <text x="395" y="677" fill="#334155" font-size="8.2">Render review queue telemetry table</text>
  <line x1="560" y1="683" x2="390" y2="683" stroke="#1E293B" stroke-width="1.2" stroke-dasharray="4,3" marker-end="url(#arr-open)" />

  <!-- 10. Select examinee submission to audit -->
  <text x="215" y="705" fill="#1E293B" font-size="8.4" font-weight="600">10. Select examinee submission to audit</text>
  <line x1="210" y1="711" x2="380" y2="711" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />

  <!-- 11. Retrieve submission package -->
  <text x="395" y="730" fill="#1E293B" font-size="8.4" font-weight="600">11. Retrieve submission package (student file, test assertions, AI draft)</text>
  <line x1="390" y1="736" x2="750" y2="736" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />

  <!-- 12. Fetch student files, deterministic metrics & AI remarks -->
  <text x="765" y="755" fill="#1E293B" font-size="8.2" font-weight="600">12. Fetch student files, deterministic metrics &amp; AI remarks</text>
  <line x1="760" y1="761" x2="1125" y2="761" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />
  <!-- Note: submission artifacts -->
  <g id="note-artifacts" transform="translate(1030, 750)">
    <rect x="0" y="0" width="120" height="20" fill="#FFF9DB" stroke="#D79B00" stroke-width="0.8" />
    <text x="60" y="13" text-anchor="middle" fill="#7B341E" font-size="7.2">submission_artifacts</text>
  </g>

  <!-- 13. Render unified audit sheet -->
  <text x="395" y="784" fill="#334155" font-size="8.2">13. Render unified audit sheet with code/doc diff, test logs &amp; AI rationale</text>
  <line x1="750" y1="790" x2="390" y2="790" stroke="#1E293B" stroke-width="1.2" stroke-dasharray="4,3" marker-end="url(#arr-open)" />

  <text x="215" y="804" fill="#334155" font-size="8.2">Proctor inspects submission metrics</text>
  <line x1="380" y1="810" x2="210" y2="810" stroke="#1E293B" stroke-width="1.2" stroke-dasharray="4,3" marker-end="url(#arr-open)" />

  <!-- ===================================================================== -->
  <!-- PHASE 3: PROCTOR AUDIT, MANUAL OVERRIDE & AUTHORITATIVE RELEASE       -->
  <!-- ===================================================================== -->
  <!-- alt container: Human-in-the-Loop Proctor Audit Decision -->
  <rect x="55" y="830" width="1120" height="215" fill="none" stroke="#94A3B8" stroke-width="1" />
  <rect x="55" y="830" width="36" height="20" fill="#E2E8F0" stroke="#94A3B8" stroke-width="1" />
  <text x="73" y="844" text-anchor="middle" fill="#0F172A" font-size="9" font-weight="800">alt</text>
  <text x="100" y="844" fill="#0F172A" font-size="9.5" font-weight="700">Human-in-the-Loop Proctor Audit Decision</text>

  <!-- Branch A: Score Confirmation -->
  <text x="90" y="864" fill="#0F172A" font-size="8.8" font-weight="700">[Confirm Provisional]</text>
  <line x1="210" y1="868" x2="380" y2="868" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />
  <text x="215" y="862" fill="#334155" font-size="7.8">Accept automated recommendation</text>
  <line x1="390" y1="868" x2="560" y2="868" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />
  <text x="395" y="862" fill="#334155" font-size="8.0">Confirm provisional score</text>
  <line x1="570" y1="868" x2="1125" y2="868" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />
  <text x="575" y="862" fill="#334155" font-size="8.0">Set status = confirmed in final_scores</text>
  <g id="note-score-confirm" transform="translate(1015, 858)">
    <rect x="0" y="0" width="135" height="20" fill="#FFF9DB" stroke="#D79B00" stroke-width="0.8" />
    <text x="67" y="13" text-anchor="middle" fill="#7B341E" font-size="7.2">final_scores (confirmed)</text>
  </g>

  <!-- Divider 1 -->
  <line x1="55" y1="895" x2="1175" y2="895" stroke="#94A3B8" stroke-width="0.8" stroke-dasharray="4,4" />

  <!-- Branch B: Manual Override -->
  <text x="90" y="924" fill="#0F172A" font-size="8.8" font-weight="700">[Manual Override]</text>
  <line x1="210" y1="928" x2="380" y2="928" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />
  <text x="215" y="922" fill="#334155" font-size="7.8">Apply score override &amp; feedback</text>
  <line x1="390" y1="928" x2="560" y2="928" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />
  <text x="395" y="922" fill="#334155" font-size="8.0">Submit score override</text>
  <line x1="570" y1="928" x2="1125" y2="928" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />
  <text x="575" y="922" fill="#334155" font-size="8.0">Record override delta &amp; proctor audit</text>
  <g id="note-score-override" transform="translate(1005, 918)">
    <rect x="0" y="0" width="145" height="20" fill="#FFF9DB" stroke="#D79B00" stroke-width="0.8" />
    <text x="72" y="13" text-anchor="middle" fill="#7B341E" font-size="7.2">score_overrides &amp; audit_logs</text>
  </g>

  <!-- Divider 2 -->
  <line x1="55" y1="955" x2="1175" y2="955" stroke="#94A3B8" stroke-width="0.8" stroke-dasharray="4,4" />

  <!-- Branch C: Disqualification -->
  <text x="90" y="984" fill="#0F172A" font-size="8.8" font-weight="700">[Disqualification]</text>
  <line x1="210" y1="988" x2="380" y2="988" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />
  <text x="215" y="982" fill="#334155" font-size="7.8">Flag academic infraction</text>
  <line x1="390" y1="988" x2="560" y2="988" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />
  <text x="395" y="982" fill="#334155" font-size="8.0">Submit infraction report</text>
  <line x1="570" y1="988" x2="1125" y2="988" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />
  <text x="575" y="982" fill="#334155" font-size="8.0">Set status = disqualified (score = 0)</text>
  <g id="note-score-disqualify" transform="translate(1035, 978)">
    <rect x="0" y="0" width="115" height="20" fill="#FFF9DB" stroke="#D79B00" stroke-width="0.8" />
    <text x="57" y="13" text-anchor="middle" fill="#7B341E" font-size="7.2">infractions table</text>
  </g>

  <!-- 14. Authorize official grade release -->
  <line x1="210" y1="1065" x2="380" y2="1065" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />
  <text x="215" y="1059" fill="#1E293B" font-size="8.2" font-weight="600">14. Authorize grade release</text>
  <line x1="390" y1="1065" x2="560" y2="1065" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />
  <text x="395" y="1059" fill="#1E293B" font-size="8.2" font-weight="600">POST /grades/release</text>

  <!-- 15. Lock final score record & archive grade sheet -->
  <text x="575" y="1084" fill="#1E293B" font-size="8.4" font-weight="600">15. Lock final score record &amp; archive grade sheet (status = graded)</text>
  <line x1="570" y1="1090" x2="1125" y2="1090" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />
  <!-- Note: final_scores graded -->
  <g id="note-score-graded" transform="translate(1005, 1080)">
    <rect x="0" y="0" width="145" height="20" fill="#FFF9DB" stroke="#D79B00" stroke-width="0.8" />
    <text x="72" y="13" text-anchor="middle" fill="#7B341E" font-size="7.2" font-weight="600">final_scores (graded/locked)</text>
  </g>

  <!-- 16. Trigger score release notification event -->
  <text x="575" y="1109" fill="#1E293B" font-size="8.4" font-weight="600">16. Trigger score release notification event</text>
  <line x1="570" y1="1115" x2="930" y2="1115" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />

  <!-- 17. Disseminate email alerts & PDF grade report -->
  <text x="945" y="1128" fill="#1E293B" font-size="8.1" font-weight="600">17. Store notifications &amp;</text>
  <text x="945" y="1138" fill="#475569" font-size="7.5">dispatch email alerts</text>
  <line x1="935" y1="1144" x2="1125" y2="1144" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />
  <!-- Note: notifications table -->
  <g id="note-notif" transform="translate(1040, 1134)">
    <rect x="0" y="0" width="110" height="20" fill="#FFF9DB" stroke="#D79B00" stroke-width="0.8" />
    <text x="55" y="13" text-anchor="middle" fill="#7B341E" font-size="7.2">notifications table</text>
  </g>

  <!-- 18. Display grade release confirmation -->
  <text x="395" y="1164" fill="#334155" font-size="8.4">18. Display grade release confirmation &amp; export cohort analytics</text>
  <line x1="560" y1="1170" x2="390" y2="1170" stroke="#1E293B" stroke-width="1.2" stroke-dasharray="4,3" marker-end="url(#arr-open)" />

  <text x="215" y="1189" fill="#334155" font-size="8.2">Proctor / Admin views official release receipt</text>
  <line x1="380" y1="1195" x2="210" y2="1195" stroke="#1E293B" stroke-width="1.2" stroke-dasharray="4,3" marker-end="url(#arr-open)" />

  <!-- ===================================================================== -->
  <!-- BOTTOM FIGURE CAPTION                                                 -->
  <!-- ===================================================================== -->
  <text x="610" y="1235" text-anchor="middle" fill="#000000" font-size="17" font-weight="700" font-style="italic">Figure 9. Sequence Diagram – Admin &amp; Proctor</text>
</svg>'''

def main():
    workspace = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
    artifact_dir = r"C:\Users\gabri\.gemini\antigravity\brain\019730a2-c3cd-4276-9cd4-dc91b104680a"

    # Files
    svg_student_path = os.path.join(workspace, "saras-sequence-diagram-student.svg")
    png_student_path = os.path.join(workspace, "saras-sequence-diagram-student.png")
    svg_admin_proctor_path = os.path.join(workspace, "saras-sequence-diagram-admin-proctor.svg")
    png_admin_proctor_path = os.path.join(workspace, "saras-sequence-diagram-admin-proctor.png")
    
    viewer_html = os.path.join(workspace, "saras-sequence-viewer.html")
    temp_student_html = os.path.join(workspace, "render_sequence_student.html")
    temp_admin_html = os.path.join(workspace, "render_sequence_admin.html")

    # 1. Generate SVGs
    svg_student = get_student_sequence_svg()
    svg_admin = get_admin_proctor_sequence_svg()

    with open(svg_student_path, "w", encoding="utf-8") as f:
        f.write(svg_student)
    with open(svg_admin_proctor_path, "w", encoding="utf-8") as f:
        f.write(svg_admin)
    print(f"[OK] Saved Student SVG: {svg_student_path}")
    print(f"[OK] Saved Admin/Proctor SVG: {svg_admin_proctor_path}")

    # 2. Write temp HTML files
    for path, content, w, h in [
        (temp_student_html, svg_student, 1200, 1260),
        (temp_admin_html, svg_admin, 1220, 1260)
    ]:
        html_code = f'''<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    * {{ box-sizing: border-box; margin: 0; padding: 0; }}
    body {{
      background-color: #FFFFFF;
      width: {w}px;
      height: {h}px;
      overflow: hidden;
    }}
  </style>
</head>
<body>
{content}
</body>
</html>'''
        with open(path, "w", encoding="utf-8") as f:
            f.write(html_code)

    # 3. Render High-Res PNGs via Chrome
    chrome_exe = r"C:\Program Files\Google\Chrome\Application\chrome.exe"
    if not os.path.exists(chrome_exe):
        chrome_exe = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"

    jobs = [
        (temp_student_html, png_student_path, 1200, 1260),
        (temp_admin_html, png_admin_proctor_path, 1220, 1260)
    ]
    for temp_h, out_png, w, h in jobs:
        cmd = [
            chrome_exe,
            "--headless=new",
            "--disable-gpu",
            "--hide-scrollbars",
            f"--screenshot={out_png}",
            f"--window-size={w},{h}",
            "--force-device-scale-factor=2.0",
            f"file:///{os.path.abspath(temp_h)}"
        ]
        res = subprocess.run(cmd, capture_output=True, text=True)
        if os.path.exists(out_png):
            size_kb = os.path.getsize(out_png) / 1024
            print(f"[SUCCESS] Rendered PNG: {out_png} ({size_kb:.1f} KB)")
        else:
            print("[ERROR] PNG rendering failed:", res.stderr)

    # Copy to artifacts directory
    if os.path.exists(artifact_dir):
        for f in [png_student_path, svg_student_path, png_admin_proctor_path, svg_admin_proctor_path]:
            shutil.copy2(f, os.path.join(artifact_dir, os.path.basename(f)))
        print(f"[SUCCESS] Copied sequence diagrams to brain artifacts: {artifact_dir}")

    # 4. Interactive HTML Viewer with Tab Switching
    interactive_viewer = f'''<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>SARAS Sequence Diagrams — Figure 8 (Student) &amp; Figure 9 (Admin &amp; Proctor)</title>
  <style>
    body {{
      margin: 0;
      padding: 20px;
      background: #F1F5F9;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      display: flex;
      flex-direction: column;
      align-items: center;
    }}
    .toolbar {{
      background: #FFFFFF;
      padding: 12px 24px;
      border-radius: 10px;
      box-shadow: 0 2px 8px rgba(0,0,0,0.08);
      margin-bottom: 20px;
      display: flex;
      gap: 14px;
      align-items: center;
      flex-wrap: wrap;
    }}
    .tab-btn {{
      background: #E2E8F0;
      color: #1E293B;
      border: none;
      padding: 8px 18px;
      border-radius: 6px;
      font-size: 13.5px;
      font-weight: 700;
      cursor: pointer;
      transition: all 0.2s;
    }}
    .tab-btn.active {{
      background: #2563EB;
      color: #FFFFFF;
    }}
    .btn {{
      background: #0F172A;
      color: #FFFFFF;
      text-decoration: none;
      padding: 8px 16px;
      border-radius: 6px;
      font-size: 13px;
      font-weight: 600;
    }}
    .canvas-card {{
      background: #FFFFFF;
      padding: 24px;
      border-radius: 12px;
      box-shadow: 0 4px 20px rgba(0,0,0,0.08);
      max-width: 1100px;
      width: 100%;
    }}
    svg {{
      width: 100%;
      height: auto;
      display: block;
    }}
    .view-pane {{
      display: none;
    }}
    .view-pane.active {{
      display: block;
    }}
  </style>
</head>
<body>
  <div class="toolbar">
    <button class="tab-btn active" onclick="switchTab('student')">Figure 8. Sequence Diagram – Student</button>
    <button class="tab-btn" onclick="switchTab('admin')">Figure 9. Sequence Diagram – Admin &amp; Proctor</button>
    <a href="./saras-sequence-diagram-student.png" download="Figure_8_Sequence_Diagram_Student.png" class="btn">Download Figure 8 (PNG)</a>
    <a href="./saras-sequence-diagram-admin-proctor.png" download="Figure_9_Sequence_Diagram_Admin_Proctor.png" class="btn" style="background:#2563EB;">Download Figure 9 (PNG)</a>
  </div>
  <div class="canvas-card">
    <div id="pane-student" class="view-pane active">
      {svg_student}
    </div>
    <div id="pane-admin" class="view-pane">
      {svg_admin}
    </div>
  </div>

  <script>
    function switchTab(mode) {{
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.view-pane').forEach(p => p.classList.remove('active'));
      if (mode === 'student') {{
        document.querySelectorAll('.tab-btn')[0].classList.add('active');
        document.getElementById('pane-student').classList.add('active');
      }} else {{
        document.querySelectorAll('.tab-btn')[1].classList.add('active');
        document.getElementById('pane-admin').classList.add('active');
      }}
    }}
  </script>
</body>
</html>'''
    with open(viewer_html, "w", encoding="utf-8") as f:
        f.write(interactive_viewer)
    print(f"[OK] Saved interactive viewer: {viewer_html}")

if __name__ == "__main__":
    main()
