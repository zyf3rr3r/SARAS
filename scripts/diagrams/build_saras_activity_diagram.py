"""
Build Publication-Grade UML Activity Diagram for SARAS
Skill-Based Automated Revalida Assessment System
Generates:
  - saras-activity-diagram.svg
  - saras-activity-diagram.png (High-Res 300 DPI equivalent)
  - saras-activity-viewer.html (Interactive Pan/Zoom Viewer)
"""

import os
import subprocess
import shutil

SVG_CONTENT = '''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1780 1330" width="1780" height="1330" style="background:#FFFFFF; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
  <defs>
    <!-- Soft Drop Shadows -->
    <filter id="shadow-card" x="-4%" y="-3%" width="108%" height="108%" filterUnits="userSpaceOnUse">
      <feDropShadow dx="0" dy="2" stdDeviation="3" flood-color="#0F172A" flood-opacity="0.06" />
      <feDropShadow dx="0" dy="1" stdDeviation="1" flood-color="#0F172A" flood-opacity="0.04" />
    </filter>
    <filter id="shadow-decision" x="-10%" y="-10%" width="120%" height="120%" filterUnits="userSpaceOnUse">
      <feDropShadow dx="0" dy="2" stdDeviation="2.5" flood-color="#0F172A" flood-opacity="0.08" />
    </filter>

    <!-- Arrow Markers -->
    <marker id="arrow-slate" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#334155" />
    </marker>
    <marker id="arrow-blue" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#1D4ED8" />
    </marker>
    <marker id="arrow-emerald" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#047857" />
    </marker>
    <marker id="arrow-purple" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#7E22CE" />
    </marker>
    <marker id="arrow-amber" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#B45309" />
    </marker>
    <marker id="arrow-red" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#DC2626" />
    </marker>
  </defs>

  <!-- ===================================================================== -->
  <!-- TITLE BLOCK (ACADEMIC RESEARCH PAPER HEADER)                          -->
  <!-- ===================================================================== -->
  <g transform="translate(50, 40)">
    <text x="0" y="0" fill="#0F172A" font-size="22" font-weight="800" letter-spacing="-0.5">3.2 System Operational Flow &amp; Assessment Pipeline</text>
    <text x="0" y="24" fill="#475569" font-size="13" font-weight="600">Figure 3.2. UML Activity Diagram — Skill-Based Automated Revalida Assessment System (SARAS)</text>
    <rect x="1440" y="-18" width="240" height="30" rx="6" fill="#F1F5F9" stroke="#CBD5E1" stroke-width="1"/>
    <text x="1560" y="2" text-anchor="middle" fill="#334155" font-size="11" font-weight="700">UML 2.5 ACTIVITY DIAGRAM</text>
  </g>

  <!-- ===================================================================== -->
  <!-- SWIMLANES (6 Partitions of 275px each, starting at x = 50)           -->
  <!-- ===================================================================== -->

  <!-- Lane 1: Student -->
  <g transform="translate(50, 85)">
    <rect x="0" y="0" width="275" height="1130" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="1.2" />
    <rect x="0" y="0" width="275" height="42" fill="#1E3A8A" />
    <circle cx="24" cy="21" r="9" fill="#3B82F6" />
    <circle cx="24" cy="18" r="4" fill="#FFFFFF" />
    <path d="M 17 27 C 17 23, 31 23, 31 27 Z" fill="#FFFFFF" />
    <text x="44" y="26" fill="#FFFFFF" font-size="12" font-weight="800" letter-spacing="0.5">STUDENT (EXAMINEE)</text>
  </g>

  <!-- Lane 2: Web Client & API Gateway -->
  <g transform="translate(325, 85)">
    <rect x="0" y="0" width="275" height="1130" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="1.2" />
    <rect x="0" y="0" width="275" height="42" fill="#0369A1" />
    <rect x="16" y="13" width="16" height="16" rx="3" fill="#38BDF8" />
    <path d="M 20 21 L 28 21 M 24 17 L 24 25" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round" />
    <text x="42" y="26" fill="#FFFFFF" font-size="12" font-weight="800" letter-spacing="0.5">WEB CLIENT &amp; API GATEWAY</text>
  </g>

  <!-- Lane 3: Job Queue & Orchestrator -->
  <g transform="translate(600, 85)">
    <rect x="0" y="0" width="275" height="1130" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="1.2" />
    <rect x="0" y="0" width="275" height="42" fill="#4338CA" />
    <circle cx="24" cy="21" r="8" fill="#818CF8" />
    <path d="M 21 21 L 27 21 M 24 18 L 24 24" stroke="#FFFFFF" stroke-width="1.6" />
    <text x="42" y="26" fill="#FFFFFF" font-size="12" font-weight="800" letter-spacing="0.5">QUEUE &amp; ORCHESTRATOR</text>
  </g>

  <!-- Lane 4: Deterministic Evaluator Engine -->
  <g transform="translate(875, 85)">
    <rect x="0" y="0" width="275" height="1130" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="1.2" />
    <rect x="0" y="0" width="275" height="42" fill="#047857" />
    <rect x="16" y="13" width="16" height="16" rx="3" fill="#34D399" />
    <path d="M 19 21 L 23 25 L 29 17" fill="none" stroke="#064E3B" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    <text x="42" y="26" fill="#FFFFFF" font-size="12" font-weight="800" letter-spacing="0.5">DETERMINISTIC EVALUATOR</text>
  </g>

  <!-- Lane 5: AI / LLM Advisory Service -->
  <g transform="translate(1150, 85)">
    <rect x="0" y="0" width="275" height="1130" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="1.2" />
    <rect x="0" y="0" width="275" height="42" fill="#7E22CE" />
    <circle cx="24" cy="21" r="8" fill="#C084FC" />
    <text x="24" y="25" text-anchor="middle" fill="#FFFFFF" font-size="10" font-weight="900">AI</text>
    <text x="42" y="26" fill="#FFFFFF" font-size="12" font-weight="800" letter-spacing="0.5">AI / LLM ADVISORY SERVICE</text>
  </g>

  <!-- Lane 6: Faculty Evaluator -->
  <g transform="translate(1425, 85)">
    <rect x="0" y="0" width="275" height="1130" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="1.2" />
    <rect x="0" y="0" width="275" height="42" fill="#B45309" />
    <circle cx="24" cy="21" r="9" fill="#FBBF24" />
    <circle cx="24" cy="18" r="4" fill="#78350F" />
    <path d="M 17 27 C 17 23, 31 23, 31 27 Z" fill="#78350F" />
    <text x="42" y="26" fill="#FFFFFF" font-size="12" font-weight="800" letter-spacing="0.5">FACULTY (HUMAN-IN-THE-LOOP)</text>
  </g>

  <!-- ===================================================================== -->
  <!-- PHASE 1: EXAMINATION INITIALIZATION (ROW 1: y ≈ 145 - 215)            -->
  <!-- ===================================================================== -->

  <!-- Faculty: 1. Configure Examination -->
  <g id="act-f1" transform="translate(1445, 145)">
    <rect x="0" y="0" width="235" height="54" rx="8" fill="#FFFBEB" stroke="#F59E0B" stroke-width="1.4" filter="url(#shadow-card)" />
    <text x="14" y="20" fill="#92400E" font-size="11" font-weight="800">1. Configure Examination</text>
    <text x="14" y="36" fill="#78350F" font-size="9.5">Set skill domains, deadlines, rubric</text>
    <text x="14" y="48" fill="#78350F" font-size="9.5">weights &amp; starter file templates</text>
  </g>

  <!-- Student: Initial State Node -->
  <g id="init-student" transform="translate(187, 145)">
    <circle cx="0" cy="0" r="14" fill="#0F172A" />
    <circle cx="0" cy="0" r="9" fill="#1E293B" />
  </g>

  <!-- Student: 2. Authenticate & View Portal -->
  <g id="act-s1" transform="translate(70, 175)">
    <rect x="0" y="0" width="235" height="48" rx="8" fill="#EFF6FF" stroke="#3B82F6" stroke-width="1.4" filter="url(#shadow-card)" />
    <text x="14" y="19" fill="#1E40AF" font-size="11" font-weight="800">2. Authenticate &amp; View Portal</text>
    <text x="14" y="35" fill="#334155" font-size="9.5">JWT login; inspect active Revalida</text>
  </g>

  <!-- ===================================================================== -->
  <!-- PHASE 2: TASK PREPARATION & MONITORING (ROW 2: y ≈ 235 - 295)         -->
  <!-- ===================================================================== -->

  <!-- Student: 3. Inspect Task & Criteria -->
  <g id="act-s2" transform="translate(70, 240)">
    <rect x="0" y="0" width="235" height="50" rx="8" fill="#FFFFFF" stroke="#93C5FD" stroke-width="1.3" filter="url(#shadow-card)" />
    <text x="14" y="20" fill="#1E40AF" font-size="11" font-weight="800">3. Inspect Task &amp; Criteria</text>
    <text x="14" y="36" fill="#334155" font-size="9.5">Download starter template file</text>
    <text x="14" y="48" fill="#334155" font-size="9.5">&amp; examine weighted rubric benchmarks</text>
  </g>

  <!-- Faculty: 4. Live Exam Monitoring -->
  <g id="act-f1b" transform="translate(1445, 240)">
    <rect x="0" y="0" width="235" height="50" rx="8" fill="#FFFBEB" stroke="#FDE68A" stroke-width="1.3" filter="url(#shadow-card)" />
    <text x="14" y="20" fill="#92400E" font-size="11" font-weight="800">4. Live Session Monitoring</text>
    <text x="14" y="36" fill="#78350F" font-size="9.5">Track examinee room assignments</text>
    <text x="14" y="48" fill="#78350F" font-size="9.5">&amp; active submission progress</text>
  </g>

  <!-- ===================================================================== -->
  <!-- PHASE 3: DELIVERABLE UPLOAD & PRE-VALIDATION (ROW 3: y ≈ 315 - 440)    -->
  <!-- ===================================================================== -->

  <!-- Student: 5. Upload Practical Deliverable -->
  <g id="act-s3" transform="translate(70, 315)">
    <rect x="0" y="0" width="235" height="52" rx="8" fill="#EFF6FF" stroke="#2563EB" stroke-width="1.5" filter="url(#shadow-card)" />
    <text x="14" y="20" fill="#1D4ED8" font-size="11" font-weight="800">5. Upload Practical Deliverable</text>
    <text x="14" y="36" fill="#334155" font-size="9.5">Submit .docx, .xlsx, .sql, or code</text>
    <text x="14" y="48" fill="#334155" font-size="9.5">via drag-and-drop submission UI</text>
  </g>

  <!-- Web Client: 6. Client-Side Format Check -->
  <g id="act-w1" transform="translate(345, 315)">
    <rect x="0" y="0" width="235" height="52" rx="8" fill="#F0FDF4" stroke="#059669" stroke-width="1.4" filter="url(#shadow-card)" />
    <text x="14" y="20" fill="#065F46" font-size="11" font-weight="800">6. Client-Side Format Check</text>
    <text x="14" y="36" fill="#334155" font-size="9.5">Validate file extension &amp; MIME type</text>
    <text x="14" y="48" fill="#334155" font-size="9.5">Check payload size limit (≤ 50 MB)</text>
  </g>

  <!-- Decision 1: Format Valid? -->
  <g id="dec-1" transform="translate(462, 410)">
    <polygon points="0,-24 55,0 0,24 -55,0" fill="#FEF3C7" stroke="#D97706" stroke-width="1.6" filter="url(#shadow-decision)" />
    <text x="0" y="-3" text-anchor="middle" fill="#92400E" font-size="9.5" font-weight="800">Format &amp; Size</text>
    <text x="0" y="9" text-anchor="middle" fill="#92400E" font-size="9.5" font-weight="800">Valid?</text>
  </g>

  <!-- ===================================================================== -->
  <!-- PHASE 4: SERVER INGESTION & ELIGIBILITY (ROW 4: y ≈ 460 - 580)        -->
  <!-- ===================================================================== -->

  <!-- Web Server: 7. Server Policy & State Check -->
  <g id="act-w2" transform="translate(345, 465)">
    <rect x="0" y="0" width="235" height="52" rx="8" fill="#F0F9FF" stroke="#0284C7" stroke-width="1.4" filter="url(#shadow-card)" />
    <text x="14" y="20" fill="#0369A1" font-size="11" font-weight="800">7. Server Policy Verification</text>
    <text x="14" y="36" fill="#334155" font-size="9.5">• Exam is ACTIVE &amp; deadline valid</text>
    <text x="14" y="48" fill="#334155" font-size="9.5">• Skill enabled &amp; attempt not locked</text>
  </g>

  <!-- Decision 2: Submission Eligible? -->
  <g id="dec-2" transform="translate(462, 555)">
    <polygon points="0,-24 55,0 0,24 -55,0" fill="#FEF3C7" stroke="#D97706" stroke-width="1.6" filter="url(#shadow-decision)" />
    <text x="0" y="-3" text-anchor="middle" fill="#92400E" font-size="9.5" font-weight="800">Submission</text>
    <text x="0" y="9" text-anchor="middle" fill="#92400E" font-size="9.5" font-weight="800">Eligible?</text>
  </g>

  <!-- ===================================================================== -->
  <!-- PHASE 5: QUEUE DISPATCH & WORKER ACQUISITION (ROW 5: y ≈ 610 - 750)   -->
  <!-- ===================================================================== -->

  <!-- Web Server: 8. Ingest File & Create Record -->
  <g id="act-w3" transform="translate(345, 610)">
    <rect x="0" y="0" width="235" height="52" rx="8" fill="#F8FAFC" stroke="#475569" stroke-width="1.4" filter="url(#shadow-card)" />
    <text x="14" y="20" fill="#0F172A" font-size="11" font-weight="800">8. Ingest File &amp; Store Blob</text>
    <text x="14" y="36" fill="#334155" font-size="9.5">Persist blob in private storage</text>
    <text x="14" y="48" fill="#334155" font-size="9.5">Commit record (`status = submitted`)</text>
  </g>

  <!-- Queue: 9. Enqueue Evaluation Job -->
  <g id="act-q1" transform="translate(620, 610)">
    <rect x="0" y="0" width="235" height="52" rx="8" fill="#EEF2FF" stroke="#4F46E5" stroke-width="1.4" filter="url(#shadow-card)" />
    <text x="14" y="20" fill="#3730A3" font-size="11" font-weight="800">9. Enqueue Evaluation Job</text>
    <text x="14" y="36" fill="#334155" font-size="9.5">Dispatch `ProcessGradingJob`</text>
    <text x="14" y="48" fill="#334155" font-size="9.5">to Redis queue (`status = queued`)</text>
  </g>

  <!-- Student: 10. Real-Time Telemetry Tracking -->
  <g id="act-s4" transform="translate(70, 610)">
    <rect x="0" y="0" width="235" height="52" rx="8" fill="#F8FAFC" stroke="#93C5FD" stroke-width="1.3" filter="url(#shadow-card)" />
    <text x="14" y="20" fill="#1E40AF" font-size="11" font-weight="800">10. Track Pipeline Progress</text>
    <text x="14" y="36" fill="#334155" font-size="9.5">Poll `/grading/{id}/status`</text>
    <text x="14" y="48" fill="#334155" font-size="9.5">submitted → queued → checking</text>
  </g>

  <!-- Queue: 11. Worker Dequeue & Lock -->
  <g id="act-q2" transform="translate(620, 690)">
    <rect x="0" y="0" width="235" height="48" rx="8" fill="#F5F3FF" stroke="#6D28D9" stroke-width="1.4" filter="url(#shadow-card)" />
    <text x="14" y="19" fill="#5B21B6" font-size="11" font-weight="800">11. Worker Dequeue &amp; Lock</text>
    <text x="14" y="35" fill="#334155" font-size="9.5">Acquire job: `status = checking`</text>
  </g>

  <!-- Evaluator: 12. DETERMINISTIC CHECK ENGINE -->
  <g id="act-eval-box" transform="translate(890, 610)">
    <rect x="0" y="0" width="245" height="152" rx="8" fill="#F0FDF4" stroke="#059669" stroke-width="1.5" filter="url(#shadow-card)" />
    <rect x="0" y="0" width="245" height="28" rx="8" fill="#047857" />
    <rect x="0" y="22" width="245" height="6" fill="#047857" />
    <text x="12" y="19" fill="#FFFFFF" font-size="10.5" font-weight="800">12. DETERMINISTIC CHECK ENGINE</text>

    <!-- Sub check 1: Word -->
    <g transform="translate(10, 36)">
      <rect x="0" y="0" width="225" height="24" rx="4" fill="#FFFFFF" stroke="#A7F3D0" stroke-width="1" />
      <text x="8" y="16" fill="#065F46" font-size="9.5" font-weight="700">Word (DOCX):</text>
      <text x="85" y="16" fill="#334155" font-size="9.2">Headings, word/para count</text>
    </g>

    <!-- Sub check 2: Excel -->
    <g transform="translate(10, 64)">
      <rect x="0" y="0" width="225" height="24" rx="4" fill="#FFFFFF" stroke="#A7F3D0" stroke-width="1" />
      <text x="8" y="16" fill="#065F46" font-size="9.5" font-weight="700">Excel (XLSX):</text>
      <text x="85" y="16" fill="#334155" font-size="9.2">Formulas, rows, charts</text>
    </g>

    <!-- Sub check 3: Prog -->
    <g transform="translate(10, 92)">
      <rect x="0" y="0" width="225" height="24" rx="4" fill="#FFFFFF" stroke="#A7F3D0" stroke-width="1" />
      <text x="8" y="16" fill="#065F46" font-size="9.5" font-weight="700">Code (Judge0):</text>
      <text x="85" y="16" fill="#334155" font-size="9.2">Syntax, AST, test cases</text>
    </g>

    <!-- Sub check 4: DB -->
    <g transform="translate(10, 120)">
      <rect x="0" y="0" width="225" height="24" rx="4" fill="#FFFFFF" stroke="#A7F3D0" stroke-width="1" />
      <text x="8" y="16" fill="#065F46" font-size="9.5" font-weight="700">DB (SQL):</text>
      <text x="85" y="16" fill="#334155" font-size="9.2">DDL schema, FKs, SELECT</text>
    </g>
  </g>

  <!-- ===================================================================== -->
  <!-- PHASE 6: DETERMINISTIC PERSISTENCE & AI DISPATCH (ROW 6: y ≈ 780-840) -->
  <!-- ===================================================================== -->

  <!-- Evaluator: 13. Persist Deterministic Metrics -->
  <g id="act-e1" transform="translate(890, 780)">
    <rect x="0" y="0" width="245" height="48" rx="8" fill="#FFFFFF" stroke="#059669" stroke-width="1.3" filter="url(#shadow-card)" />
    <text x="14" y="19" fill="#065F46" font-size="11" font-weight="800">13. Store Deterministic Metrics</text>
    <text x="14" y="35" fill="#334155" font-size="9.5">Persist checks in DB (`status = checked`)</text>
  </g>

  <!-- Queue: 14. Synthesize AI Context -->
  <g id="act-q3" transform="translate(620, 780)">
    <rect x="0" y="0" width="235" height="48" rx="8" fill="#F5F3FF" stroke="#7E22CE" stroke-width="1.4" filter="url(#shadow-card)" />
    <text x="14" y="19" fill="#6B21A8" font-size="11" font-weight="800">14. Synthesize Context Payload</text>
    <text x="14" y="35" fill="#334155" font-size="9.5">Bundle rubric + content + checks (`ai_grading`)</text>
  </g>

  <!-- ===================================================================== -->
  <!-- PHASE 7: AI EVALUATION & HEURISTIC FALLBACK (ROW 7: y ≈ 855 - 945)    -->
  <!-- ===================================================================== -->

  <!-- Decision 3: Ollama Available? -->
  <g id="dec-3" transform="translate(737, 875)">
    <polygon points="0,-24 55,0 0,24 -55,0" fill="#FEF3C7" stroke="#D97706" stroke-width="1.6" filter="url(#shadow-decision)" />
    <text x="0" y="-3" text-anchor="middle" fill="#92400E" font-size="9.5" font-weight="800">Ollama / LLM</text>
    <text x="0" y="9" text-anchor="middle" fill="#92400E" font-size="9.5" font-weight="800">Available?</text>
  </g>

  <!-- AI Service: 15A. Domain LLM Inference -->
  <g id="act-a1" transform="translate(1165, 850)">
    <rect x="0" y="0" width="245" height="50" rx="8" fill="#FAF5FF" stroke="#9333EA" stroke-width="1.4" filter="url(#shadow-card)" />
    <text x="14" y="19" fill="#6B21A8" font-size="11" font-weight="800">15A. Domain LLM Inference</text>
    <text x="14" y="34" fill="#334155" font-size="9.2">• Llama 3.1 (Word / Narrative)</text>
    <text x="14" y="45" fill="#334155" font-size="9.2">• Qwen 2.5 Coder (Programming &amp; SQL)</text>
  </g>

  <!-- AI Service: 16A. Structured AI Score Output -->
  <g id="act-a2" transform="translate(1165, 920)">
    <rect x="0" y="0" width="245" height="48" rx="8" fill="#FFFFFF" stroke="#C084FC" stroke-width="1.3" filter="url(#shadow-card)" />
    <text x="14" y="19" fill="#6B21A8" font-size="11" font-weight="800">16A. Structured Advisory Score</text>
    <text x="14" y="34" fill="#334155" font-size="9.2">Output JSON: score, confidence &amp;</text>
    <text x="14" y="45" fill="#334155" font-size="9.2">criterion-level diagnostic feedback</text>
  </g>

  <!-- Queue Fallback: 15B. Heuristic Fallback Engine -->
  <g id="act-fallback" transform="translate(620, 930)">
    <rect x="0" y="0" width="235" height="48" rx="8" fill="#FFFBEB" stroke="#D97706" stroke-width="1.4" filter="url(#shadow-card)" />
    <text x="14" y="19" fill="#B45309" font-size="11" font-weight="800">15B. Heuristic Fallback Engine</text>
    <text x="14" y="34" fill="#78350F" font-size="9.2">Calculate score from passed check ratio</text>
    <text x="14" y="45" fill="#78350F" font-size="9.2">Guarantees zero evaluation downtime</text>
  </g>

  <!-- ===================================================================== -->
  <!-- PHASE 8: PROVISIONAL GRADE COMMIT & REVIEW QUEUE (y ≈ 995 - 1060)     -->
  <!-- ===================================================================== -->

  <!-- Queue: 17. Commit Provisional Grade -->
  <g id="act-q4" transform="translate(620, 1000)">
    <rect x="0" y="0" width="235" height="48" rx="8" fill="#EEF2FF" stroke="#4F46E5" stroke-width="1.4" filter="url(#shadow-card)" />
    <text x="14" y="19" fill="#3730A3" font-size="11" font-weight="800">17. Commit Provisional Grade</text>
    <text x="14" y="34" fill="#334155" font-size="9.2">Record `FinalScore` (`status = provisional`)</text>
    <text x="14" y="45" fill="#334155" font-size="9.2">Route submission to Faculty Review Queue</text>
  </g>

  <!-- Faculty: 18. Human Audit & Inspection -->
  <g id="act-f2" transform="translate(1445, 1000)">
    <rect x="0" y="0" width="235" height="48" rx="8" fill="#FFFBEB" stroke="#D97706" stroke-width="1.4" filter="url(#shadow-card)" />
    <text x="14" y="19" fill="#92400E" font-size="11" font-weight="800">18. Faculty Audit &amp; Inspection</text>
    <text x="14" y="34" fill="#78350F" font-size="9.2">Inspect files, deterministic findings</text>
    <text x="14" y="45" fill="#78350F" font-size="9.2">&amp; advisory AI recommendations</text>
  </g>

  <!-- ===================================================================== -->
  <!-- PHASE 9: FACULTY OVERRIDE & SCORE CONFIRMATION (y ≈ 1070 - 1160)      -->
  <!-- ===================================================================== -->

  <!-- Decision 4: Faculty Review Decision? -->
  <g id="dec-4" transform="translate(1562, 1075)">
    <polygon points="0,-22 55,0 0,22 -55,0" fill="#FEF3C7" stroke="#D97706" stroke-width="1.6" filter="url(#shadow-decision)" />
    <text x="0" y="-3" text-anchor="middle" fill="#92400E" font-size="9.2" font-weight="800">Faculty Review</text>
    <text x="0" y="8" text-anchor="middle" fill="#92400E" font-size="9.2" font-weight="800">Decision?</text>
  </g>

  <!-- Branch A: Confirm Score -->
  <g id="act-f3" transform="translate(1440, 1120)">
    <rect x="0" y="0" width="112" height="38" rx="6" fill="#F0FDF4" stroke="#16A34A" stroke-width="1.3" />
    <text x="56" y="16" text-anchor="middle" fill="#15803D" font-size="9.8" font-weight="800">Confirm Score</text>
    <text x="56" y="29" text-anchor="middle" fill="#334155" font-size="8.8">`status = confirmed`</text>
  </g>

  <!-- Branch B: Override Score -->
  <g id="act-f4" transform="translate(1568, 1120)">
    <rect x="0" y="0" width="112" height="38" rx="6" fill="#FEF2F2" stroke="#EF4444" stroke-width="1.3" />
    <text x="56" y="16" text-anchor="middle" fill="#B91C1C" font-size="9.8" font-weight="800">Override Score</text>
    <text x="56" y="29" text-anchor="middle" fill="#334155" font-size="8.8">Adjust &amp; add notes</text>
  </g>

  <!-- Faculty: 19. Release Official Grade -->
  <g id="act-f5" transform="translate(1445, 1175)">
    <rect x="0" y="0" width="235" height="42" rx="8" fill="#0F172A" stroke="#334155" stroke-width="1.4" filter="url(#shadow-card)" />
    <text x="117" y="18" text-anchor="middle" fill="#38BDF8" font-size="11" font-weight="800">19. Release Official Grade</text>
    <text x="117" y="32" text-anchor="middle" fill="#F8FAFC" font-size="9.2">Commit `status = graded`, trigger notification</text>
  </g>

  <!-- Student: 20. Inspect Final Rubric Breakdown -->
  <g id="act-s5" transform="translate(70, 1175)">
    <rect x="0" y="0" width="235" height="42" rx="8" fill="#EFF6FF" stroke="#2563EB" stroke-width="1.4" filter="url(#shadow-card)" />
    <text x="14" y="18" fill="#1D4ED8" font-size="11" font-weight="800">20. Review Score &amp; Feedback</text>
    <text x="14" y="32" fill="#334155" font-size="9.2">Inspect criterion marks &amp; export grade PDF</text>
  </g>

  <!-- Student: Final Bullseye Node -->
  <g id="final-student" transform="translate(187, 1235)">
    <circle cx="0" cy="0" r="13" fill="#FFFFFF" stroke="#0F172A" stroke-width="2.5" />
    <circle cx="0" cy="0" r="7" fill="#0F172A" />
  </g>

  <!-- ===================================================================== -->
  <!-- CONNECTORS & DATA FLOW ARROWS (CLEAN & NON-OVERLAPPING)               -->
  <!-- ===================================================================== -->

  <!-- Initial Node -> Student Act S1 -->
  <path d="M 187 159 L 187 175" fill="none" stroke="#1E293B" stroke-width="2" marker-end="url(#arrow-slate)" />

  <!-- Student Act S1 -> Student Act S2 -->
  <path d="M 187 223 L 187 240" fill="none" stroke="#1D4ED8" stroke-width="2" marker-end="url(#arrow-blue)" />

  <!-- Faculty Setup F1 -> DB Configuration Path (Dashed) -->
  <path d="M 1445 172 L 325 172 L 325 185" fill="none" stroke="#B45309" stroke-width="1.5" stroke-dasharray="4,4" marker-end="url(#arrow-amber)" />
  <rect x="790" y="163" width="180" height="18" rx="3" fill="#FFFFFF" stroke="#FDE68A" stroke-width="1" />
  <text x="880" y="176" text-anchor="middle" fill="#92400E" font-size="8.8" font-weight="700">Persist Rubrics &amp; Exam Policy</text>

  <!-- Student Act S2 -> Student Act S3 -->
  <path d="M 187 290 L 187 315" fill="none" stroke="#1D4ED8" stroke-width="2" marker-end="url(#arrow-blue)" />

  <!-- Faculty Act F1 -> Faculty Monitoring F1b -->
  <path d="M 1562 199 L 1562 240" fill="none" stroke="#B45309" stroke-width="1.8" marker-end="url(#arrow-amber)" />

  <!-- Faculty Monitoring F1b -> Review Queue F2 (Long dashed vertical guide) -->
  <path d="M 1562 290 L 1562 990" fill="none" stroke="#FDE68A" stroke-width="1.6" stroke-dasharray="4,4" />
  <rect x="1510" y="550" width="105" height="18" rx="3" fill="#FFFFFF" stroke="#FDE68A" stroke-width="1" />
  <text x="1562" y="562" text-anchor="middle" fill="#92400E" font-size="8.2" font-weight="700">Await Submissions</text>

  <!-- Student Act S3 -> Web Client Act W1 -->
  <path d="M 305 341 L 345 341" fill="none" stroke="#1D4ED8" stroke-width="2" marker-end="url(#arrow-blue)" />
  <rect x="307" y="329" width="34" height="14" rx="2" fill="#FFFFFF" />
  <text x="324" y="339" text-anchor="middle" fill="#1D4ED8" font-size="8" font-weight="700">Upload</text>

  <!-- Web Client Act W1 -> Decision 1 -->
  <path d="M 462 367 L 462 386" fill="none" stroke="#0284C7" stroke-width="2" marker-end="url(#arrow-slate)" />

  <!-- Decision 1 -> [No: Invalid] Loopback to Student Re-Upload -->
  <path d="M 407 410 L 320 410 L 320 355 L 305 355" fill="none" stroke="#DC2626" stroke-width="1.8" marker-end="url(#arrow-red)" />
  <rect x="315" y="401" width="90" height="16" rx="3" fill="#FFFFFF" stroke="#FECACA" stroke-width="1"/>
  <text x="360" y="412" text-anchor="middle" fill="#DC2626" font-size="8.2" font-weight="800">[No: Invalid Size/Ext]</text>

  <!-- Decision 1 -> [Yes: Valid] Web Server Act W2 -->
  <path d="M 462 434 L 462 465" fill="none" stroke="#059669" stroke-width="2" marker-end="url(#arrow-emerald)" />
  <rect x="466" y="438" width="48" height="16" rx="3" fill="#FFFFFF" stroke="#A7F3D0" stroke-width="1"/>
  <text x="490" y="449" text-anchor="middle" fill="#047857" font-size="8.5" font-weight="800">[Yes: Valid]</text>

  <!-- Web Server Act W2 -> Decision 2 -->
  <path d="M 462 517 L 462 531" fill="none" stroke="#0284C7" stroke-width="2" marker-end="url(#arrow-slate)" />

  <!-- Decision 2 -> [No: Locked/Late] Reject route -->
  <path d="M 407 555 L 320 555 L 320 365 L 305 365" fill="none" stroke="#DC2626" stroke-width="1.6" stroke-dasharray="3,3" marker-end="url(#arrow-red)" />
  <rect x="320" y="546" width="82" height="16" rx="3" fill="#FFFFFF" stroke="#FECACA" stroke-width="1"/>
  <text x="361" y="557" text-anchor="middle" fill="#DC2626" font-size="8.2" font-weight="800">[No: Locked/Late]</text>

  <!-- Decision 2 -> [Yes: Eligible] Persist Act W3 -->
  <path d="M 462 579 L 462 610" fill="none" stroke="#059669" stroke-width="2" marker-end="url(#arrow-emerald)" />
  <rect x="466" y="583" width="56" height="16" rx="3" fill="#FFFFFF" stroke="#A7F3D0" stroke-width="1"/>
  <text x="494" y="594" text-anchor="middle" fill="#047857" font-size="8.5" font-weight="800">[Yes: Eligible]</text>

  <!-- Web Server Act W3 -> Queue Act Q1 -->
  <path d="M 580 636 L 620 636" fill="none" stroke="#4F46E5" stroke-width="2" marker-end="url(#arrow-slate)" />
  <rect x="583" y="625" width="34" height="14" rx="2" fill="#FFFFFF" />
  <text x="600" y="635" text-anchor="middle" fill="#4338CA" font-size="8" font-weight="700">Enqueue</text>

  <!-- Web Server Act W3 -> Student Telemetry Act S4 -->
  <path d="M 345 636 L 305 636" fill="none" stroke="#1D4ED8" stroke-width="1.8" stroke-dasharray="4,4" marker-end="url(#arrow-blue)" />
  <rect x="310" y="625" width="30" height="14" rx="2" fill="#FFFFFF" />
  <text x="325" y="635" text-anchor="middle" fill="#1D4ED8" font-size="8" font-weight="700">Track</text>

  <!-- Student Telemetry S4 -> Student Final Result S5 (Dashed vertical waiting flow) -->
  <path d="M 187 662 L 187 1165" fill="none" stroke="#93C5FD" stroke-width="1.6" stroke-dasharray="4,4" />
  <rect x="130" y="910" width="115" height="18" rx="3" fill="#FFFFFF" stroke="#BFDBFE" stroke-width="1" />
  <text x="187" y="922" text-anchor="middle" fill="#1E40AF" font-size="8.2" font-weight="700">Awaiting Evaluation</text>

  <!-- Queue Act Q1 -> Queue Act Q2 -->
  <path d="M 737 662 L 737 690" fill="none" stroke="#4F46E5" stroke-width="2" marker-end="url(#arrow-slate)" />

  <!-- Queue Act Q2 -> Evaluator Engine Box -->
  <path d="M 855 714 L 890 714" fill="none" stroke="#059669" stroke-width="2" marker-end="url(#arrow-emerald)" />
  <rect x="857" y="702" width="30" height="14" rx="2" fill="#FFFFFF" />
  <text x="872" y="712" text-anchor="middle" fill="#047857" font-size="8" font-weight="700">Parse</text>

  <!-- Evaluator Box -> Evaluator Act E1 -->
  <path d="M 1012 762 L 1012 780" fill="none" stroke="#059669" stroke-width="2" marker-end="url(#arrow-emerald)" />

  <!-- Evaluator Act E1 -> Queue Act Q3 -->
  <path d="M 890 804 L 855 804" fill="none" stroke="#7E22CE" stroke-width="2" marker-end="url(#arrow-purple)" />
  <rect x="858" y="793" width="28" height="14" rx="2" fill="#FFFFFF" />
  <text x="872" y="803" text-anchor="middle" fill="#7E22CE" font-size="8" font-weight="700">Done</text>

  <!-- Queue Act Q3 -> Decision 3 -->
  <path d="M 737 828 L 737 851" fill="none" stroke="#7E22CE" stroke-width="2" marker-end="url(#arrow-purple)" />

  <!-- Decision 3 -> [Yes: Available] AI Inference A1 -->
  <path d="M 792 875 L 1165 875" fill="none" stroke="#9333EA" stroke-width="2" marker-end="url(#arrow-purple)" />
  <rect x="915" y="865" width="80" height="16" rx="3" fill="#FFFFFF" stroke="#E9D5FF" stroke-width="1"/>
  <text x="955" y="876" text-anchor="middle" fill="#7E22CE" font-size="8.5" font-weight="800">[Yes: Available]</text>

  <!-- AI Service Act A1 -> AI Service Act A2 -->
  <path d="M 1287 900 L 1287 920" fill="none" stroke="#9333EA" stroke-width="2" marker-end="url(#arrow-purple)" />

  <!-- Decision 3 -> [No / Error] Fallback Engine -->
  <path d="M 737 899 L 737 930" fill="none" stroke="#D97706" stroke-width="2" marker-end="url(#arrow-amber)" />
  <rect x="742" y="907" width="94" height="16" rx="3" fill="#FFFFFF" stroke="#FDE68A" stroke-width="1"/>
  <text x="789" y="918" text-anchor="middle" fill="#B45309" font-size="8.2" font-weight="800">[No / Offline: Fallback]</text>

  <!-- Fallback Engine -> Queue Act Q4 -->
  <path d="M 737 978 L 737 1000" fill="none" stroke="#D97706" stroke-width="2" marker-end="url(#arrow-amber)" />

  <!-- AI Service Act A2 -> Queue Act Q4 (Route under Lane 4) -->
  <path d="M 1165 944 L 865 944 L 865 1015 L 855 1015" fill="none" stroke="#9333EA" stroke-width="2" marker-end="url(#arrow-purple)" />
  <rect x="965" y="934" width="95" height="16" rx="3" fill="#FFFFFF" stroke="#E9D5FF" stroke-width="1" />
  <text x="1012" y="945" text-anchor="middle" fill="#7E22CE" font-size="8.5" font-weight="700">AI Scoring Output</text>

  <!-- Queue Act Q4 -> Faculty Act F2 (Review Queue Entry) -->
  <path d="M 855 1024 L 1445 1024" fill="none" stroke="#B45309" stroke-width="2" marker-end="url(#arrow-amber)" />
  <rect x="1090" y="1014" width="125" height="18" rx="3" fill="#FFFFFF" stroke="#FDE68A" stroke-width="1" />
  <text x="1152" y="1026" text-anchor="middle" fill="#92400E" font-size="8.5" font-weight="800">Provisional Score Ready</text>

  <!-- Faculty Act F2 -> Decision 4 -->
  <path d="M 1562 1048 L 1562 1053" fill="none" stroke="#B45309" stroke-width="2" marker-end="url(#arrow-amber)" />

  <!-- Decision 4 -> Branch A (Confirm) -->
  <path d="M 1507 1075 L 1496 1075 L 1496 1120" fill="none" stroke="#16A34A" stroke-width="1.8" marker-end="url(#arrow-emerald)" />
  <rect x="1454" y="1088" width="50" height="16" rx="3" fill="#FFFFFF" stroke="#BBF7D0" stroke-width="1"/>
  <text x="1479" y="1099" text-anchor="middle" fill="#15803D" font-size="8.2" font-weight="800">[Accept]</text>

  <!-- Decision 4 -> Branch B (Override) -->
  <path d="M 1617 1075 L 1624 1075 L 1624 1120" fill="none" stroke="#DC2626" stroke-width="1.8" marker-end="url(#arrow-red)" />
  <rect x="1630" y="1088" width="52" height="16" rx="3" fill="#FFFFFF" stroke="#FECACA" stroke-width="1"/>
  <text x="1656" y="1099" text-anchor="middle" fill="#B91C1C" font-size="8.2" font-weight="800">[Override]</text>

  <!-- Branch A & B -> Finalize Act F5 -->
  <path d="M 1496 1158 L 1496 1175" fill="none" stroke="#334155" stroke-width="1.8" marker-end="url(#arrow-slate)" />
  <path d="M 1624 1158 L 1624 1175" fill="none" stroke="#334155" stroke-width="1.8" marker-end="url(#arrow-slate)" />

  <!-- Finalize Act F5 -> Student Act S5 (Horizontal release route) -->
  <path d="M 1445 1196 L 305 1196" fill="none" stroke="#1D4ED8" stroke-width="2.2" marker-end="url(#arrow-blue)" />
  <rect x="745" y="1186" width="275" height="18" rx="3" fill="#FFFFFF" stroke="#BFDBFE" stroke-width="1" />
  <text x="882" y="1199" text-anchor="middle" fill="#1D4ED8" font-size="9" font-weight="800">Official Grade Released &amp; Notifications Dispatched</text>

  <!-- Student Act S5 -> Final Node -->
  <path d="M 187 1217 L 187 1222" fill="none" stroke="#1E293B" stroke-width="2.5" marker-end="url(#arrow-slate)" />

  <!-- ===================================================================== -->
  <!-- BOTTOM PANEL: ACADEMIC NOTATION LEGEND & SPECIFICATIONS               -->
  <!-- ===================================================================== -->
  <g transform="translate(50, 1225)">
    <rect x="0" y="0" width="1650" height="75" rx="8" fill="#0F172A" />

    <!-- Legend Title -->
    <text x="20" y="20" fill="#38BDF8" font-size="10.5" font-weight="800" letter-spacing="0.5">UML 2.5 NOTATION LEGEND &amp; GOVERNANCE SPECIFICATIONS:</text>

    <!-- Legend Item 1: Initial/Final Node -->
    <g transform="translate(20, 28)">
      <circle cx="8" cy="14" r="6" fill="#38BDF8" />
      <text x="20" y="18" fill="#F8FAFC" font-size="9" font-weight="600">Initial Node</text>
      <circle cx="95" cy="14" r="7" fill="#0F172A" stroke="#38BDF8" stroke-width="1.6" />
      <circle cx="95" cy="14" r="4" fill="#38BDF8" />
      <text x="108" y="18" fill="#F8FAFC" font-size="9" font-weight="600">Activity Final</text>
    </g>

    <!-- Legend Item 2: Action State -->
    <g transform="translate(225, 28)">
      <rect x="0" y="5" width="20" height="16" rx="3" fill="#1E293B" stroke="#94A3B8" stroke-width="1.2" />
      <text x="26" y="18" fill="#F8FAFC" font-size="9" font-weight="600">Action State</text>
    </g>

    <!-- Legend Item 3: Decision Node -->
    <g transform="translate(350, 28)">
      <polygon points="8,5 16,13 8,21 0,13" fill="#FEF3C7" stroke="#D97706" stroke-width="1.2" />
      <text x="22" y="18" fill="#F8FAFC" font-size="9" font-weight="600">Decision Node</text>
    </g>

    <!-- Legend Item 4: Human in the Loop Gate -->
    <g transform="translate(500, 28)">
      <rect x="0" y="4" width="20" height="18" rx="3" fill="#B45309" />
      <text x="26" y="18" fill="#FDE68A" font-size="9" font-weight="700">Human-in-the-Loop Gate:</text>
      <text x="155" y="18" fill="#CBD5E1" font-size="9">Faculty retains 100% authoritative override and score finalization control</text>
    </g>

    <!-- Legend Item 5: Deterministic Integrity -->
    <g transform="translate(20, 52)">
      <text x="0" y="12" fill="#34D399" font-size="9" font-weight="700">Deterministic Engine:</text>
      <text x="115" y="12" fill="#E2E8F0" font-size="8.8">Structural AST, formula checking &amp; Judge0 isolated sandbox execution (Objective Points)</text>
    </g>

    <!-- Legend Item 6: Graceful Degradation -->
    <g transform="translate(500, 52)">
      <text x="0" y="12" fill="#FBBF24" font-size="9.5" font-weight="700">Fault Tolerance Strategy:</text>
      <text x="140" y="12" fill="#E2E8F0" font-size="8.8">Local LLM timeout / offline state triggers automated heuristic fallback (Zero Pipeline Lockup)</text>
    </g>
  </g>
</svg>'''

def main():
    workspace = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
    svg_path = os.path.join(workspace, "saras-activity-diagram.svg")
    png_path = os.path.join(workspace, "saras-activity-diagram.png")
    temp_html = os.path.join(workspace, "render_activity_figure.html")
    viewer_html = os.path.join(workspace, "saras-activity-viewer.html")
    artifact_dir = r"C:\Users\gabri\.gemini\antigravity\brain\019730a2-c3cd-4276-9cd4-dc91b104680a"

    # 1. Save SVG
    with open(svg_path, "w", encoding="utf-8") as f:
        f.write(SVG_CONTENT)
    print(f"[OK] Saved SVG: {svg_path} ({len(SVG_CONTENT)} bytes)")

    # 2. Save HTML for Chrome Headless rendering
    html_render = f'''<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    * {{ box-sizing: border-box; margin: 0; padding: 0; }}
    body {{
      background-color: #FFFFFF;
      width: 1780px;
      height: 1330px;
      overflow: hidden;
    }}
  </style>
</head>
<body>
{SVG_CONTENT}
</body>
</html>'''
    with open(temp_html, "w", encoding="utf-8") as f:
        f.write(html_render)

    # 3. Render High-Res PNG via Chrome
    chrome_exe = r"C:\Program Files\Google\Chrome\Application\chrome.exe"
    if not os.path.exists(chrome_exe):
        chrome_exe = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"

    cmd = [
        chrome_exe,
        "--headless=new",
        "--disable-gpu",
        "--hide-scrollbars",
        f"--screenshot={png_path}",
        "--window-size=1780,1330",
        "--force-device-scale-factor=2.0",  # High-density 300 DPI equivalent
        f"file:///{os.path.abspath(temp_html)}"
    ]
    res = subprocess.run(cmd, capture_output=True, text=True)

    if os.path.exists(png_path):
        size_kb = os.path.getsize(png_path) / 1024
        print(f"[SUCCESS] Rendered PNG: {png_path} ({size_kb:.1f} KB)")
        if os.path.exists(artifact_dir):
            shutil.copy2(png_path, os.path.join(artifact_dir, "saras-activity-diagram.png"))
            shutil.copy2(svg_path, os.path.join(artifact_dir, "saras-activity-diagram.svg"))
            print(f"[SUCCESS] Copied artifacts to brain dir: {artifact_dir}")
    else:
        print("[ERROR] PNG generation failed:", res.stderr)

    # 4. Create Standalone Interactive HTML Viewer
    interactive_viewer = f'''<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>SARAS Activity Diagram — Interactive Research Viewer</title>
  <style>
    :root {{
      --bg: #0F172A;
      --card-bg: #1E293B;
      --text: #F8FAFC;
      --accent: #38BDF8;
    }}
    * {{ box-sizing: border-box; margin: 0; padding: 0; }}
    body {{
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
      background: var(--bg);
      color: var(--text);
      display: flex;
      flex-direction: column;
      height: 100vh;
      overflow: hidden;
    }}
    header {{
      background: var(--card-bg);
      padding: 12px 24px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-bottom: 1px solid #334155;
    }}
    .title-group h1 {{
      font-size: 16px;
      font-weight: 700;
      color: #F8FAFC;
    }}
    .title-group p {{
      font-size: 12px;
      color: #94A3B8;
    }}
    .controls {{
      display: flex;
      gap: 10px;
    }}
    button, a.btn {{
      background: #334155;
      color: #F8FAFC;
      border: 1px solid #475569;
      padding: 6px 14px;
      border-radius: 6px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      text-decoration: none;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      transition: background 0.15s ease;
    }}
    button:hover, a.btn:hover {{
      background: #475569;
    }}
    .btn-primary {{
      background: #0284C7;
      border-color: #38BDF8;
    }}
    .btn-primary:hover {{
      background: #0369A1;
    }}
    main {{
      flex: 1;
      overflow: auto;
      display: flex;
      justify-content: center;
      align-items: center;
      background: #475569;
      padding: 24px;
    }}
    .canvas-container {{
      background: #FFFFFF;
      box-shadow: 0 10px 25px -5px rgba(0,0,0,0.3);
      border-radius: 8px;
      overflow: hidden;
      max-width: 100%;
      max-height: 100%;
      transform-origin: center center;
      transition: transform 0.2s ease;
    }}
    .canvas-container svg {{
      display: block;
      width: 100%;
      height: auto;
    }}
  </style>
</head>
<body>
  <header>
    <div class="title-group">
      <h1>SARAS Activity Diagram &amp; Evaluation Pipeline (Figure 3.2)</h1>
      <p>Skill-Based Automated Revalida Assessment System — Research Paper Visual Artifact</p>
    </div>
    <div class="controls">
      <button onclick="zoomIn()">Zoom +</button>
      <button onclick="zoomOut()">Zoom -</button>
      <button onclick="resetZoom()">Reset</button>
      <a href="./saras-activity-diagram.png" download="saras-activity-diagram.png" class="btn btn-primary">Download 300 DPI PNG</a>
      <a href="./saras-activity-diagram.svg" download="saras-activity-diagram.svg" class="btn">Download SVG</a>
    </div>
  </header>
  <main>
    <div class="canvas-container" id="canvas">
      {SVG_CONTENT}
    </div>
  </main>
  <script>
    let scale = 1.0;
    const canvas = document.getElementById('canvas');
    function zoomIn() {{
      scale = Math.min(scale + 0.15, 2.5);
      canvas.style.transform = `scale(${{scale}})`;
    }}
    function zoomOut() {{
      scale = Math.max(scale - 0.15, 0.4);
      canvas.style.transform = `scale(${{scale}})`;
    }}
    function resetZoom() {{
      scale = 1.0;
      canvas.style.transform = 'scale(1)';
    }}
  </script>
</body>
</html>'''
    with open(viewer_html, "w", encoding="utf-8") as f:
        f.write(interactive_viewer)
    print(f"[OK] Saved interactive viewer: {viewer_html}")

if __name__ == "__main__":
    main()
