"""
Build Clean Academic System Architecture Diagram for SARAS
Skill-Based Automated Revalida Assessment System
Publication-quality SVG & High-Res PNG (Chrome headless)
"""

import os
import subprocess
import shutil

SVG_CONTENT = '''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1680 1140" width="1680" height="1140" style="background:#FFFFFF; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
  <defs>
    <!-- Card Shadow -->
    <filter id="cardShadow" x="-3%" y="-2%" width="106%" height="106%" filterUnits="userSpaceOnUse">
      <feDropShadow dx="0" dy="2" stdDeviation="4" flood-color="#0F172A" flood-opacity="0.06" />
      <feDropShadow dx="0" dy="1" stdDeviation="1" flood-color="#0F172A" flood-opacity="0.04" />
    </filter>

    <!-- Arrow Markers -->
    <marker id="arrow-dark" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#1E293B" />
    </marker>
    <marker id="arrow-blue" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#1E40AF" />
    </marker>
    <marker id="arrow-purple" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#6D28D9" />
    </marker>
    <marker id="arrow-green" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#047857" />
    </marker>
  </defs>

  <!-- ===================================================================== -->
  <!-- TITLE BLOCK (ACADEMIC RESEARCH PAPER HEADING)                         -->
  <!-- ===================================================================== -->
  <g transform="translate(75, 48)">
    <text x="0" y="0" fill="#0F172A" font-size="24" font-weight="800" letter-spacing="-0.5">2.3 System Architecture</text>
    <text x="0" y="24" fill="#475569" font-size="13" font-weight="600">Figure 2.3. SARAS System Architecture — Skill-Based Automated Revalida Assessment System</text>
  </g>

  <!-- ===================================================================== -->
  <!-- SECTION 1: USERS (LEFT COLUMN)                                        -->
  <!-- ===================================================================== -->
  <!-- x = 75 to 305 (width = 230, height = 555, y = 115 to 670) -->
  <g transform="translate(75, 115)">
    <rect x="0" y="0" width="230" height="555" rx="8" fill="#F8FAFC" stroke="#94A3B8" stroke-width="1.5" filter="url(#cardShadow)" />
    <!-- Header banner -->
    <rect x="0" y="0" width="230" height="36" rx="8" fill="#1E3A8A" />
    <rect x="0" y="28" width="230" height="8" fill="#1E3A8A" />
    <text x="115" y="23" text-anchor="middle" fill="#FFFFFF" font-size="12.5" font-weight="800" letter-spacing="0.5">USERS</text>
  </g>

  <!-- 1A: Student Card -->
  <g transform="translate(85, 160)">
    <rect x="0" y="0" width="210" height="152" rx="6" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="1.2" />
    <rect x="0" y="0" width="210" height="28" rx="6" fill="#EFF6FF" />
    <rect x="0" y="22" width="210" height="6" fill="#EFF6FF" />
    <!-- Avatar -->
    <circle cx="18" cy="14" r="8" fill="#3B82F6" />
    <circle cx="18" cy="11" r="3.5" fill="#FFFFFF" />
    <path d="M 12 19 C 12 15, 24 15, 24 19 Z" fill="#FFFFFF" />
    <text x="34" y="18" fill="#1E40AF" font-size="11.5" font-weight="800">STUDENT</text>
    <text x="10" y="45" fill="#334155" font-size="9.8" font-weight="600">• Login</text>
    <text x="10" y="65" fill="#334155" font-size="9.8" font-weight="600">• View assigned revalida</text>
    <text x="10" y="85" fill="#334155" font-size="9.8" font-weight="600">• Upload assessment outputs</text>
    <text x="10" y="105" fill="#334155" font-size="9.8" font-weight="600">• Submit outputs</text>
    <text x="10" y="125" fill="#334155" font-size="9.8" font-weight="600">• View scores and feedback</text>
  </g>

  <!-- 1B: Instructor Card -->
  <g transform="translate(85, 326)">
    <rect x="0" y="0" width="210" height="152" rx="6" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="1.2" />
    <rect x="0" y="0" width="210" height="28" rx="6" fill="#F0FDFA" />
    <rect x="0" y="22" width="210" height="6" fill="#F0FDFA" />
    <!-- Avatar -->
    <circle cx="18" cy="14" r="8" fill="#0D9488" />
    <circle cx="18" cy="11" r="3.5" fill="#FFFFFF" />
    <path d="M 12 19 C 12 15, 24 15, 24 19 Z" fill="#FFFFFF" />
    <text x="34" y="18" fill="#0F766E" font-size="11.5" font-weight="800">INSTRUCTOR</text>
    <text x="10" y="45" fill="#334155" font-size="9.8" font-weight="600">• Manage requirements</text>
    <text x="10" y="65" fill="#334155" font-size="9.8" font-weight="600">• Define/manage rubrics</text>
    <text x="10" y="85" fill="#334155" font-size="9.8" font-weight="600">• Review submissions</text>
    <text x="10" y="105" fill="#334155" font-size="9.8" font-weight="600">• Review evaluation results</text>
    <text x="10" y="125" fill="#334155" font-size="9.8" font-weight="600">• View scores and feedback</text>
  </g>

  <!-- 1C: Administrator Card -->
  <g transform="translate(85, 492)">
    <rect x="0" y="0" width="210" height="162" rx="6" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="1.2" />
    <rect x="0" y="0" width="210" height="28" rx="6" fill="#F1F5F9" />
    <rect x="0" y="22" width="210" height="6" fill="#F1F5F9" />
    <!-- Avatar -->
    <circle cx="18" cy="14" r="8" fill="#475569" />
    <circle cx="18" cy="11" r="3.5" fill="#FFFFFF" />
    <path d="M 12 19 C 12 15, 24 15, 24 19 Z" fill="#FFFFFF" />
    <text x="34" y="18" fill="#334155" font-size="11.5" font-weight="800">ADMINISTRATOR</text>
    <text x="10" y="47" fill="#334155" font-size="9.8" font-weight="600">• Manage users</text>
    <text x="10" y="71" fill="#334155" font-size="9.8" font-weight="600">• Manage assessments</text>
    <text x="10" y="95" fill="#334155" font-size="9.8" font-weight="600">• Manage system settings</text>
    <text x="10" y="119" fill="#334155" font-size="9.8" font-weight="600">• Monitor results &amp; reports</text>
  </g>

  <!-- ARROW 1: USERS -> WEB APPLICATION -->
  <g>
    <line x1="305" y1="235" x2="350" y2="235" stroke="#1E293B" stroke-width="2.5" marker-end="url(#arrow-dark)" />
    <rect x="306" y="211" width="58" height="18" rx="3" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="0.8" />
    <text x="335" y="224" text-anchor="middle" fill="#0F172A" font-size="8.5" font-weight="700">HTTPS</text>
  </g>

  <!-- ===================================================================== -->
  <!-- SECTION 2: WEB APPLICATION (FRONTEND)                                 -->
  <!-- ===================================================================== -->
  <!-- x = 350 to 580 (width = 230, height = 340, y = 115 to 455) -->
  <g transform="translate(350, 115)">
    <rect x="0" y="0" width="230" height="340" rx="8" fill="#F8FAFC" stroke="#94A3B8" stroke-width="1.5" filter="url(#cardShadow)" />
    <!-- Header banner -->
    <rect x="0" y="0" width="230" height="42" rx="8" fill="#1E40AF" />
    <rect x="0" y="34" width="230" height="8" fill="#1E40AF" />
    <text x="115" y="22" text-anchor="middle" fill="#FFFFFF" font-size="12.5" font-weight="800">WEB APPLICATION</text>
    <text x="115" y="36" text-anchor="middle" fill="#DBEAFE" font-size="9.5" font-weight="600">Frontend / User Interface</text>

    <!-- Browser / Monitor 2D Icon -->
    <g transform="translate(16, 52)">
      <rect x="0" y="0" width="198" height="40" rx="4" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="1.2" />
      <rect x="0" y="0" width="198" height="12" rx="4" fill="#E2E8F0" />
      <circle cx="8" cy="6" r="2.5" fill="#EF4444" />
      <circle cx="16" cy="6" r="2.5" fill="#F59E0B" />
      <circle cx="24" cy="6" r="2.5" fill="#10B981" />
      <rect x="36" y="3" width="118" height="6" rx="2" fill="#FFFFFF" />
      <text x="99" y="28" text-anchor="middle" fill="#1E3A8A" font-size="9.5" font-weight="700">Client Web Portal</text>
    </g>

    <!-- Functional Modules Box -->
    <rect x="12" y="104" width="206" height="222" rx="5" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="1" />
    <text x="22" y="126" fill="#0F172A" font-size="11" font-weight="800">Application Modules:</text>
    
    <text x="22" y="150" fill="#334155" font-size="9.8" font-weight="600">• Authentication</text>
    <text x="22" y="174" fill="#334155" font-size="9.8" font-weight="600">• Student Dashboard</text>
    <text x="22" y="198" fill="#334155" font-size="9.8" font-weight="600">• Instructor/Admin Dashboard</text>
    <text x="22" y="222" fill="#334155" font-size="9.8" font-weight="600">• Assessment Instructions</text>
    <text x="22" y="246" fill="#334155" font-size="9.8" font-weight="600">• File Submission Interface</text>
    <text x="22" y="270" fill="#334155" font-size="9.8" font-weight="600">• Results &amp; Feedback Interface</text>
    <text x="22" y="302" fill="#64748B" font-size="9.5" font-weight="500">React · Vite · TypeScript</text>
  </g>

  <!-- ARROW 2: WEB APPLICATION -> BACKEND SERVER -->
  <g>
    <line x1="580" y1="235" x2="640" y2="235" stroke="#1E293B" stroke-width="2.5" marker-end="url(#arrow-dark)" />
    <rect x="585" y="211" width="60" height="18" rx="3" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="0.8" />
    <text x="615" y="224" text-anchor="middle" fill="#0F172A" font-size="8.5" font-weight="700">API Req.</text>
  </g>

  <!-- ===================================================================== -->
  <!-- SECTION 3: BACKEND SERVER (API / BUSINESS LOGIC)                      -->
  <!-- ===================================================================== -->
  <!-- x = 640 to 895 (width = 255, height = 340, y = 115 to 455) -->
  <g transform="translate(640, 115)">
    <rect x="0" y="0" width="255" height="340" rx="8" fill="#F8FAFC" stroke="#94A3B8" stroke-width="1.5" filter="url(#cardShadow)" />
    <!-- Header banner -->
    <rect x="0" y="0" width="255" height="42" rx="8" fill="#0F172A" />
    <rect x="0" y="34" width="255" height="8" fill="#0F172A" />
    <text x="127" y="22" text-anchor="middle" fill="#FFFFFF" font-size="12.5" font-weight="800">BACKEND SERVER</text>
    <text x="127" y="36" text-anchor="middle" fill="#94A3B8" font-size="9.5" font-weight="600">API / Business Logic</text>

    <!-- Server Rack 2D Icon -->
    <g transform="translate(16, 52)">
      <rect x="0" y="0" width="223" height="40" rx="4" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="1.2" />
      <rect x="6" y="5" width="211" height="12" rx="2" fill="#F1F5F9" stroke="#E2E8F0" />
      <circle cx="16" cy="11" r="2.5" fill="#10B981" />
      <circle cx="24" cy="11" r="2.5" fill="#3B82F6" />
      <line x1="170" y1="11" x2="207" y2="11" stroke="#94A3B8" stroke-width="2" />
      <rect x="6" y="22" width="211" height="12" rx="2" fill="#F1F5F9" stroke="#E2E8F0" />
      <circle cx="16" cy="28" r="2.5" fill="#10B981" />
      <circle cx="24" cy="28" r="2.5" fill="#3B82F6" />
      <line x1="170" y1="28" x2="207" y2="28" stroke="#94A3B8" stroke-width="2" />
    </g>

    <!-- Responsibilities Box -->
    <rect x="12" y="104" width="231" height="222" rx="5" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="1" />
    <text x="20" y="124" fill="#0F172A" font-size="11" font-weight="800">Core Responsibilities:</text>
    
    <text x="20" y="144" fill="#334155" font-size="9.5" font-weight="600">• Authentication &amp; Authorization</text>
    <text x="20" y="162" fill="#334155" font-size="9.5" font-weight="600">• Assessment Management</text>
    <text x="20" y="180" fill="#334155" font-size="9.5" font-weight="600">• Submission Management</text>
    <text x="20" y="198" fill="#334155" font-size="9.5" font-weight="600">• File Validation (Types / Limits)</text>
    <text x="20" y="216" fill="#334155" font-size="9.5" font-weight="600">• Evaluation Orchestration</text>
    <text x="20" y="234" fill="#334155" font-size="9.5" font-weight="600">• Results Processing</text>
    <text x="20" y="252" fill="#334155" font-size="9.5" font-weight="600">• Database &amp; Storage Coordinator</text>
    <text x="20" y="270" fill="#334155" font-size="9.5" font-weight="600">• AI/LLM Service Communication</text>
    <text x="20" y="302" fill="#64748B" font-size="9.5" font-weight="500">Laravel 11 REST API Framework</text>
  </g>

  <!-- ARROW 3: BACKEND SERVER -> EVALUATION SERVICE (in 100px wide gap from 895 to 995) -->
  <g>
    <line x1="895" y1="215" x2="995" y2="215" stroke="#1E293B" stroke-width="2.5" marker-end="url(#arrow-dark)" />
    <rect x="903" y="192" width="94" height="20" rx="3" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="0.8" />
    <text x="950" y="206" text-anchor="middle" fill="#0F172A" font-size="8" font-weight="700">Submission + Rubric</text>
  </g>

  <!-- ARROW 4: EVALUATION SERVICE -> BACKEND SERVER (RETURN in 100px wide gap) -->
  <g>
    <line x1="995" y1="265" x2="895" y2="265" stroke="#6D28D9" stroke-width="2.5" marker-end="url(#arrow-purple)" />
    <rect x="906" y="268" width="88" height="20" rx="3" fill="#F5F3FF" stroke="#DDD6FE" stroke-width="0.8" />
    <text x="950" y="282" text-anchor="middle" fill="#6D28D9" font-size="8" font-weight="800">Evaluation Result</text>
  </g>

  <!-- ===================================================================== -->
  <!-- SECTION 6: EVALUATION SERVICE (CORE ENGINE)                           -->
  <!-- ===================================================================== -->
  <!-- x = 995 to 1245 (width = 250, height = 340, y = 115 to 455) -->
  <g transform="translate(995, 115)">
    <rect x="0" y="0" width="250" height="340" rx="8" fill="#F8FAFC" stroke="#7C3AED" stroke-width="1.8" filter="url(#cardShadow)" />
    <!-- Header banner -->
    <rect x="0" y="0" width="250" height="42" rx="8" fill="#6D28D9" />
    <rect x="0" y="34" width="250" height="8" fill="#6D28D9" />
    <text x="125" y="22" text-anchor="middle" fill="#FFFFFF" font-size="12.5" font-weight="800">EVALUATION SERVICE</text>
    <text x="125" y="36" text-anchor="middle" fill="#DDD6FE" font-size="9.5" font-weight="600">Core Assessment Engine</text>

    <!-- Checker / Gear 2D Icon -->
    <g transform="translate(16, 52)">
      <rect x="0" y="0" width="218" height="40" rx="4" fill="#FFFFFF" stroke="#DDD6FE" stroke-width="1.2" />
      <circle cx="20" cy="20" r="10" fill="#7C3AED" />
      <circle cx="20" cy="20" r="5" fill="#FFFFFF" />
      <text x="40" y="24" fill="#6D28D9" font-size="9.8" font-weight="700">Automated Checker &amp; Parser</text>
    </g>

    <!-- Pipeline Stages Box -->
    <rect x="12" y="104" width="226" height="222" rx="5" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="1" />
    <text x="20" y="122" fill="#0F172A" font-size="10.5" font-weight="800">Pipeline Functions:</text>

    <!-- Stage 1 -->
    <rect x="16" y="132" width="218" height="38" rx="4" fill="#F5F3FF" stroke="#DDD6FE" stroke-width="0.8" />
    <text x="24" y="147" fill="#6D28D9" font-size="9.8" font-weight="700">1. File Processing</text>
    <text x="24" y="161" fill="#4B5563" font-size="8.5" font-weight="500">• Document/Code/SQL structural parsing</text>

    <!-- Stage 2 -->
    <rect x="16" y="176" width="218" height="38" rx="4" fill="#F5F3FF" stroke="#DDD6FE" stroke-width="0.8" />
    <text x="24" y="191" fill="#6D28D9" font-size="9.8" font-weight="700">2. Rubric-Based Evaluation</text>
    <text x="24" y="205" fill="#4B5563" font-size="8.5" font-weight="500">• Map student outputs to criteria weights</text>

    <!-- Stage 3 -->
    <rect x="16" y="220" width="218" height="38" rx="4" fill="#F5F3FF" stroke="#DDD6FE" stroke-width="0.8" />
    <text x="24" y="235" fill="#6D28D9" font-size="9.8" font-weight="700">3. Score Processing</text>
    <text x="24" y="249" fill="#4B5563" font-size="8.5" font-weight="500">• Calculate objective point breakdown</text>

    <!-- Stage 4 -->
    <rect x="16" y="264" width="218" height="38" rx="4" fill="#F5F3FF" stroke="#DDD6FE" stroke-width="0.8" />
    <text x="24" y="279" fill="#6D28D9" font-size="9.8" font-weight="700">4. Feedback Generation</text>
    <text x="24" y="293" fill="#4B5563" font-size="8.5" font-weight="500">• Synthesize qualitative rubric advice</text>
  </g>

  <!-- ARROWS BETWEEN EVALUATION SERVICE AND AI / LLM SERVICE (in 115px wide gap from 1245 to 1360) -->
  <!-- Arrow 5A: Evaluation Service -> AI / LLM -->
  <g>
    <line x1="1245" y1="215" x2="1360" y2="215" stroke="#7C3AED" stroke-width="2.2" marker-end="url(#arrow-purple)" />
    <rect x="1255" y="192" width="105" height="20" rx="3" fill="#FFFFFF" stroke="#DDD6FE" stroke-width="0.8" />
    <text x="1307" y="206" text-anchor="middle" fill="#6D28D9" font-size="7.8" font-weight="800">Submission + Rubric</text>
  </g>

  <!-- Arrow 5B: AI / LLM -> Evaluation Service -->
  <g>
    <line x1="1360" y1="265" x2="1245" y2="265" stroke="#7C3AED" stroke-width="2.2" marker-end="url(#arrow-purple)" />
    <rect x="1265" y="268" width="85" height="20" rx="3" fill="#FFFFFF" stroke="#DDD6FE" stroke-width="0.8" />
    <text x="1307" y="282" text-anchor="middle" fill="#6D28D9" font-size="7.8" font-weight="800">Score + Feedback</text>
  </g>

  <!-- ===================================================================== -->
  <!-- SECTION 7: AI / LLM SERVICE (EXTERNAL AUTOMATED EVALUATION)          -->
  <!-- ===================================================================== -->
  <!-- x = 1360 to 1600 (width = 240, height = 340, y = 115 to 455) -->
  <g transform="translate(1360, 115)">
    <rect x="0" y="0" width="240" height="340" rx="8" fill="#FAF5FF" stroke="#A855F7" stroke-width="1.8" stroke-dasharray="6 3" filter="url(#cardShadow)" />
    <!-- Header banner -->
    <rect x="0" y="0" width="240" height="42" rx="8" fill="#7E22CE" />
    <rect x="0" y="34" width="240" height="8" fill="#7E22CE" />
    <text x="120" y="22" text-anchor="middle" fill="#FFFFFF" font-size="12.5" font-weight="800">AI / LLM SERVICE</text>
    <text x="120" y="36" text-anchor="middle" fill="#E9D5FF" font-size="9.5" font-weight="600">Automated Evaluation</text>

    <!-- AI Brain / Chip 2D Icon -->
    <g transform="translate(16, 52)">
      <rect x="0" y="0" width="208" height="40" rx="4" fill="#FFFFFF" stroke="#E9D5FF" stroke-width="1.2" />
      <circle cx="20" cy="20" r="9" fill="#9333EA" />
      <circle cx="20" cy="20" r="4" fill="#FFFFFF" />
      <text x="40" y="24" fill="#7E22CE" font-size="9.8" font-weight="700">Inference Engine</text>
    </g>

    <!-- LLM Tasks Box -->
    <rect x="12" y="104" width="216" height="222" rx="5" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="1" />
    <text x="20" y="126" fill="#0F172A" font-size="10.5" font-weight="800">Inference Tasks:</text>
    
    <text x="20" y="152" fill="#334155" font-size="9.8" font-weight="600">• Analyzes Submission</text>
    <text x="20" y="178" fill="#334155" font-size="9.8" font-weight="600">• Applies Evaluation Criteria</text>
    <text x="20" y="204" fill="#334155" font-size="9.8" font-weight="600">• Generates Evaluation</text>
    <text x="20" y="230" fill="#334155" font-size="9.8" font-weight="600">• Provides Score &amp; Feedback</text>

    <!-- Important note box -->
    <rect x="14" y="256" width="202" height="60" rx="4" fill="#FAF5FF" stroke="#E9D5FF" stroke-width="0.8" />
    <text x="20" y="271" fill="#7E22CE" font-size="8.5" font-weight="800">Evaluation Component Boundary:</text>
    <text x="20" y="284" fill="#581C87" font-size="8" font-weight="500">• Called strictly by Evaluation Service</text>
    <text x="20" y="296" fill="#581C87" font-size="8" font-weight="500">• Advisory evaluation output only</text>
    <text x="20" y="308" fill="#581C87" font-size="8" font-weight="500">• Evaluates content against rubric</text>
  </g>

  <!-- ===================================================================== -->
  <!-- MIDDLE ROW: STORAGE & RESULTS TIER (y = 500 to 745, height = 245)     -->
  <!-- ===================================================================== -->

  <!-- 5. DATABASE (x = 350 to 580, width = 230, height = 245) -->
  <g transform="translate(350, 500)">
    <rect x="0" y="0" width="230" height="245" rx="8" fill="#F8FAFC" stroke="#0284C7" stroke-width="1.5" filter="url(#cardShadow)" />
    <!-- Header -->
    <rect x="0" y="0" width="230" height="34" rx="8" fill="#0369A1" />
    <rect x="0" y="26" width="230" height="8" fill="#0369A1" />
    <text x="115" y="22" text-anchor="middle" fill="#FFFFFF" font-size="12" font-weight="800">DATABASE</text>

    <!-- 2D Database Cylinder Icon -->
    <g transform="translate(16, 42)">
      <ellipse cx="20" cy="8" rx="14" ry="5" fill="#BAE6FD" stroke="#0284C7" stroke-width="1.2" />
      <path d="M 6 8 L 6 18 C 6 22, 34 22, 34 18 L 34 8 Z" fill="#E0F2FE" stroke="#0284C7" stroke-width="1.2" />
      <path d="M 6 18 L 6 28 C 6 32, 34 32, 34 28 L 34 18 Z" fill="#BAE6FD" stroke="#0284C7" stroke-width="1.2" />
      <text x="42" y="20" fill="#0369A1" font-size="10" font-weight="700">Relational Store</text>
    </g>

    <!-- Database Schema Items -->
    <rect x="12" y="80" width="206" height="152" rx="4" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="1" />
    <text x="22" y="98" fill="#0F172A" font-size="10" font-weight="700">Entities / Data Stored:</text>
    <text x="22" y="117" fill="#334155" font-size="9.5" font-weight="600">• Users</text>
    <text x="22" y="135" fill="#334155" font-size="9.5" font-weight="600">• Assessments</text>
    <text x="22" y="153" fill="#334155" font-size="9.5" font-weight="600">• Rubrics</text>
    <text x="22" y="171" fill="#334155" font-size="9.5" font-weight="600">• Submissions</text>
    <text x="22" y="189" fill="#334155" font-size="9.5" font-weight="600">• Scores</text>
    <text x="22" y="207" fill="#334155" font-size="9.5" font-weight="600">• Feedback</text>
    <text x="22" y="225" fill="#334155" font-size="9.5" font-weight="600">• Logs</text>
  </g>

  <!-- ARROW 9: BACKEND SERVER -> DATABASE (Store Results) -->
  <!-- Goes down from Backend bottom, left across the clear corridor between Web App and Database, and into Database top -->
  <g>
    <path d="M 665 455 L 665 478 L 465 478 L 465 500" fill="none" stroke="#047857" stroke-width="2.2" marker-end="url(#arrow-green)" />
    <rect x="525" y="468" width="76" height="18" rx="3" fill="#ECFDF5" stroke="#A7F3D0" stroke-width="0.8" />
    <text x="563" y="481" text-anchor="middle" fill="#047857" font-size="8" font-weight="800">Store Results</text>
  </g>

  <!-- ARROW 10: BACKEND SERVER <-> DATABASE (Data / Results) -->
  <!-- Exits Backend left edge at y=405, travels down corridor x=610, enters Database right edge at y=600 -->
  <g>
    <path d="M 640 405 L 610 405 L 610 600 L 580 600" fill="none" stroke="#1E293B" stroke-width="2.2" marker-start="url(#arrow-dark)" marker-end="url(#arrow-dark)" />
    <rect x="586" y="588" width="48" height="24" rx="3" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="0.8" />
    <text x="610" y="599" text-anchor="middle" fill="#0F172A" font-size="7.2" font-weight="800">Data /</text>
    <text x="610" y="608" text-anchor="middle" fill="#0F172A" font-size="7.2" font-weight="800">Results</text>
  </g>

  <!-- 4. FILE STORAGE (x = 640 to 895, width = 255, height = 245) -->
  <g transform="translate(640, 500)">
    <rect x="0" y="0" width="255" height="245" rx="8" fill="#F8FAFC" stroke="#D97706" stroke-width="1.5" filter="url(#cardShadow)" />
    <!-- Header -->
    <rect x="0" y="0" width="255" height="34" rx="8" fill="#B45309" />
    <rect x="0" y="26" width="255" height="8" fill="#B45309" />
    <text x="127" y="22" text-anchor="middle" fill="#FFFFFF" font-size="12" font-weight="800">FILE STORAGE</text>

    <!-- Folder Icon -->
    <g transform="translate(16, 42)">
      <path d="M 4 8 L 14 8 L 18 12 L 32 12 C 34 12, 36 14, 36 16 L 36 28 C 36 30, 34 32, 32 32 L 4 32 C 2 32, 0 30, 0 28 L 0 12 C 0 10, 2 8, 4 8 Z" fill="#F59E0B" />
      <text x="42" y="24" fill="#B45309" font-size="10" font-weight="700">Assessment File Store</text>
    </g>

    <rect x="12" y="80" width="231" height="152" rx="4" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="1" />
    <text x="20" y="98" fill="#0F172A" font-size="10" font-weight="700">Accepted Student Output Types:</text>

    <!-- File type badges Row 1 -->
    <g transform="translate(20, 108)">
      <rect x="0" y="0" width="60" height="20" rx="3" fill="#EFF6FF" stroke="#BFDBFE" />
      <text x="30" y="14" text-anchor="middle" fill="#1D4ED8" font-size="9.5" font-weight="700">.docx</text>

      <rect x="68" y="0" width="60" height="20" rx="3" fill="#F0FDF4" stroke="#BBF7D0" />
      <text x="98" y="14" text-anchor="middle" fill="#15803D" font-size="9.5" font-weight="700">.xlsx</text>

      <rect x="136" y="0" width="60" height="20" rx="3" fill="#FEFCE8" stroke="#FEF08A" />
      <text x="166" y="14" text-anchor="middle" fill="#A16207" font-size="9.5" font-weight="700">.sql</text>
    </g>

    <!-- File type badges Row 2 -->
    <g transform="translate(20, 134)">
      <rect x="0" y="0" width="60" height="20" rx="3" fill="#F5F3FF" stroke="#DDD6FE" />
      <text x="30" y="14" text-anchor="middle" fill="#6B21A8" font-size="9.5" font-weight="700">.py</text>

      <rect x="68" y="0" width="60" height="20" rx="3" fill="#FFF1F2" stroke="#FECDD3" />
      <text x="98" y="14" text-anchor="middle" fill="#BE123C" font-size="9.5" font-weight="700">.java</text>

      <rect x="136" y="0" width="60" height="20" rx="3" fill="#F1F5F9" stroke="#CBD5E1" />
      <text x="166" y="14" text-anchor="middle" fill="#334155" font-size="9.5" font-weight="700">.c</text>
    </g>

    <line x1="20" y1="166" x2="231" y2="166" stroke="#E2E8F0" stroke-width="1" />
    <text x="20" y="186" fill="#0F172A" font-size="10" font-weight="700">• Student Assessment Outputs</text>
    <text x="20" y="206" fill="#0F172A" font-size="10" font-weight="700">• Evaluation Outputs</text>
  </g>

  <!-- ARROW 7: BACKEND SERVER -> FILE STORAGE -->
  <g>
    <line x1="767" y1="455" x2="767" y2="500" stroke="#1E293B" stroke-width="2.5" marker-end="url(#arrow-dark)" />
    <rect x="702" y="468" width="130" height="18" rx="3" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="0.8" />
    <text x="767" y="481" text-anchor="middle" fill="#0F172A" font-size="8" font-weight="700">Upload / Retrieve Files</text>
  </g>

  <!-- 8. RESULTS / REPORTING (x = 995 to 1245, width = 250, height = 245) -->
  <g transform="translate(995, 500)">
    <rect x="0" y="0" width="250" height="245" rx="8" fill="#F8FAFC" stroke="#059669" stroke-width="1.5" filter="url(#cardShadow)" />
    <!-- Header -->
    <rect x="0" y="0" width="250" height="34" rx="8" fill="#047857" />
    <rect x="0" y="26" width="250" height="8" fill="#047857" />
    <text x="125" y="22" text-anchor="middle" fill="#FFFFFF" font-size="12" font-weight="800">RESULTS / REPORTING</text>

    <!-- Report Icon -->
    <g transform="translate(16, 42)">
      <rect x="8" y="4" width="20" height="26" rx="2" fill="#FFFFFF" stroke="#059669" stroke-width="1.2" />
      <line x1="12" y1="10" x2="24" y2="10" stroke="#059669" stroke-width="1.5" />
      <line x1="12" y1="16" x2="22" y2="16" stroke="#94A3B8" stroke-width="1.2" />
      <line x1="12" y1="22" x2="18" y2="22" stroke="#94A3B8" stroke-width="1.2" />
      <text x="40" y="20" fill="#047857" font-size="10" font-weight="700">Synthesized Outputs</text>
    </g>

    <rect x="12" y="80" width="226" height="152" rx="4" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="1" />
    <text x="20" y="100" fill="#0F172A" font-size="10" font-weight="700">Assessment Deliverables:</text>
    <text x="20" y="125" fill="#334155" font-size="9.8" font-weight="600">• Scores</text>
    <text x="20" y="149" fill="#334155" font-size="9.8" font-weight="600">• Evaluation Feedback</text>
    <text x="20" y="173" fill="#334155" font-size="9.8" font-weight="600">• Submission Status</text>
    <text x="20" y="197" fill="#334155" font-size="9.8" font-weight="600">• Reports</text>
  </g>

  <!-- ARROW 8: Evaluation Service -> Results / Reporting -->
  <g>
    <line x1="1120" y1="455" x2="1120" y2="500" stroke="#059669" stroke-width="2.5" marker-end="url(#arrow-green)" />
    <rect x="1065" y="468" width="110" height="18" rx="3" fill="#ECFDF5" stroke="#A7F3D0" stroke-width="0.8" />
    <text x="1120" y="481" text-anchor="middle" fill="#047857" font-size="8" font-weight="800">Outputs Generated</text>
  </g>

  <!-- ===================================================================== -->
  <!-- BOTTOM ROW: DASHBOARDS TIER (y = 790 to 965, height = 175)           -->
  <!-- ===================================================================== -->

  <!-- ARROW 11: Database to Student Dashboard (Straight down) -->
  <line x1="465" y1="745" x2="465" y2="790" stroke="#1E293B" stroke-width="2.5" marker-end="url(#arrow-dark)" />

  <!-- 9. STUDENT DASHBOARD (x = 350 to 580, width = 230, height = 175) -->
  <g transform="translate(350, 790)">
    <rect x="0" y="0" width="230" height="175" rx="8" fill="#F8FAFC" stroke="#3B82F6" stroke-width="1.5" filter="url(#cardShadow)" />
    <!-- Header -->
    <rect x="0" y="0" width="230" height="32" rx="8" fill="#1D4ED8" />
    <rect x="0" y="24" width="230" height="8" fill="#1D4ED8" />
    <text x="115" y="21" text-anchor="middle" fill="#FFFFFF" font-size="12" font-weight="800">STUDENT DASHBOARD</text>

    <!-- Laptop Icon -->
    <g transform="translate(16, 38)">
      <rect x="6" y="2" width="22" height="14" rx="2" fill="#1E293B" />
      <rect x="8" y="4" width="18" height="10" rx="1" fill="#E2E8F0" />
      <line x1="2" y1="16" x2="32" y2="16" stroke="#64748B" stroke-width="2" stroke-linecap="round" />
      <text x="38" y="14" fill="#1E40AF" font-size="9.8" font-weight="700">Examinee Portal View</text>
    </g>

    <!-- Items -->
    <rect x="12" y="64" width="206" height="98" rx="4" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="1" />
    <text x="20" y="84" fill="#0F172A" font-size="10" font-weight="700">Student Access Features:</text>
    <text x="20" y="106" fill="#334155" font-size="9.8" font-weight="600">• View Score</text>
    <text x="20" y="126" fill="#334155" font-size="9.8" font-weight="600">• View Feedback</text>
    <text x="20" y="146" fill="#334155" font-size="9.8" font-weight="600">• View Submission Status</text>
  </g>

  <!-- ARROW 12: Database to Instructor/Admin Dashboard -->
  <g>
    <path d="M 580 725 L 615 725 L 615 850 L 640 850" fill="none" stroke="#1E293B" stroke-width="2.5" marker-end="url(#arrow-dark)" />
    <rect x="590" y="775" width="50" height="24" rx="3" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="0.8" />
    <text x="615" y="786" text-anchor="middle" fill="#0F172A" font-size="7.2" font-weight="800">Data /</text>
    <text x="615" y="795" text-anchor="middle" fill="#0F172A" font-size="7.2" font-weight="800">Reports</text>
  </g>

  <!-- 10. INSTRUCTOR / ADMIN DASHBOARD (x = 640 to 960, width = 320, height = 175) -->
  <g transform="translate(640, 790)">
    <rect x="0" y="0" width="320" height="175" rx="8" fill="#F8FAFC" stroke="#475569" stroke-width="1.5" filter="url(#cardShadow)" />
    <!-- Header -->
    <rect x="0" y="0" width="320" height="32" rx="8" fill="#334155" />
    <rect x="0" y="24" width="320" height="8" fill="#334155" />
    <text x="160" y="21" text-anchor="middle" fill="#FFFFFF" font-size="12" font-weight="800">INSTRUCTOR / ADMIN DASHBOARD</text>

    <!-- Monitor Icon -->
    <g transform="translate(16, 38)">
      <rect x="6" y="1" width="22" height="14" rx="2" fill="#1E293B" />
      <rect x="8" y="3" width="18" height="10" rx="1" fill="#E2E8F0" />
      <rect x="15" y="15" width="4" height="4" fill="#64748B" />
      <line x1="11" y1="19" x2="23" y2="19" stroke="#64748B" stroke-width="2" />
      <text x="36" y="14" fill="#334155" font-size="9.8" font-weight="700">Review &amp; Management Console</text>
    </g>

    <!-- Items -->
    <rect x="12" y="64" width="296" height="98" rx="4" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="1" />
    <g transform="translate(22, 88)">
      <text x="0" y="0" fill="#334155" font-size="9.8" font-weight="600">• Review Submissions</text>
      <text x="0" y="22" fill="#334155" font-size="9.8" font-weight="600">• View Scores</text>
      <text x="0" y="44" fill="#334155" font-size="9.8" font-weight="600">• View Feedback</text>

      <text x="145" y="0" fill="#334155" font-size="9.8" font-weight="600">• Generate Reports</text>
      <text x="145" y="22" fill="#334155" font-size="9.8" font-weight="600">• Manage Assessments</text>
      <text x="145" y="44" fill="#334155" font-size="9.8" font-weight="600">• Manage Rubrics</text>
    </g>
  </g>

  <!-- ===================================================================== -->
  <!-- RETURN ARROWS TO USERS (100% COLLISION-FREE DEDICATED LANES)          -->
  <!-- ===================================================================== -->

  <!-- Lane 1: Student Dashboard -> Student (Lane at x = 46) -->
  <!-- Student Dashboard is at y = 790 to 965.
       We exit from left of Student Dashboard at (350, 875),
       travel left through open space below USERS (y=875 > 670) to x=46,
       then up along x=46 to y=215, and right into Student card at (75, 215). -->
  <g>
    <path d="M 350 875 L 46 875 L 46 215 L 75 215" fill="none" stroke="#1E40AF" stroke-width="2.5" marker-end="url(#arrow-blue)" />
    <rect x="120" y="863" width="125" height="24" rx="4" fill="#EFF6FF" stroke="#93C5FD" stroke-width="1" />
    <text x="182" y="879" text-anchor="middle" fill="#1E40AF" font-size="9.5" font-weight="800">Results &amp; Feedback</text>
  </g>

  <!-- Lane 2: Instructor / Admin Dashboard -> Instructor & Admin (Lane at x = 22) -->
  <!-- Instructor/Admin Dashboard bottom is at (760, 965).
       We exit downward to y = 995 (below Student Dashboard at 965, above banner at 1020),
       travel left along the open horizontal channel at y = 995 to x = 22,
       then up along x = 22 to y = 380 (Instructor) and y = 560 (Administrator).
       ZERO BOXES ARE INTERSECTED. -->
  <g>
    <path d="M 760 965 L 760 995 L 22 995 L 22 380 L 75 380" fill="none" stroke="#475569" stroke-width="2" stroke-dasharray="5 3" marker-end="url(#arrow-dark)" />
    <!-- Branch to Administrator -->
    <path d="M 22 560 L 75 560" fill="none" stroke="#475569" stroke-width="2" stroke-dasharray="5 3" marker-end="url(#arrow-dark)" />
    <rect x="320" y="983" width="180" height="24" rx="4" fill="#F1F5F9" stroke="#CBD5E1" stroke-width="1" />
    <text x="410" y="999" text-anchor="middle" fill="#334155" font-size="9" font-weight="800">Review &amp; Management Access</text>
  </g>

  <!-- ===================================================================== -->
  <!-- 11. PRIMARY DATA FLOW TRACE BANNER                                    -->
  <!-- ===================================================================== -->
  <g transform="translate(75, 1025)">
    <rect x="0" y="0" width="1525" height="58" rx="6" fill="#0F172A" />
    <text x="24" y="23" fill="#38BDF8" font-size="10.5" font-weight="800" letter-spacing="0.5">PRIMARY SYSTEM DATA FLOW:</text>
    <text x="24" y="43" fill="#F8FAFC" font-size="9.8" font-weight="500">
      STUDENT → WEB APPLICATION → BACKEND SERVER → FILE STORAGE / DATABASE → EVALUATION SERVICE → AI / LLM → EVALUATION SERVICE → BACKEND SERVER → DATABASE → STUDENT / INSTRUCTOR DASHBOARD → RESULTS &amp; FEEDBACK
    </text>
  </g>
</svg>'''

def main():
    workspace = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
    svg_path = os.path.join(workspace, "saras-system-architecture.svg")
    png_path = os.path.join(workspace, "saras-system-architecture.png")
    artifact_dir = r"C:\Users\gabri\.gemini\antigravity\brain\2e0a5c9e-fdd7-40c5-972d-e1d4df85c9a1"

    # 1. Write SVG
    with open(svg_path, "w", encoding="utf-8") as f:
        f.write(SVG_CONTENT)
    print(f"[OK] Written SVG: {svg_path} ({len(SVG_CONTENT)} bytes)")

    # 2. Write HTML wrapper for Chrome headless rendering
    temp_html = os.path.join(workspace, "render_figure.html")
    html_content = f'''<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    * {{ box-sizing: border-box; margin: 0; padding: 0; }}
    body {{
      background-color: #FFFFFF;
      width: 1680px;
      height: 1140px;
      overflow: hidden;
    }}
  </style>
</head>
<body>
{SVG_CONTENT}
</body>
</html>'''
    with open(temp_html, "w", encoding="utf-8") as f:
        f.write(html_content)

    chrome_exe = r"C:\Program Files\Google\Chrome\Application\chrome.exe"
    if not os.path.exists(chrome_exe):
        chrome_exe = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"

    cmd = [
        chrome_exe,
        "--headless=new",
        "--disable-gpu",
        "--hide-scrollbars",
        f"--screenshot={png_path}",
        "--window-size=1680,1140",
        "--force-device-scale-factor=1.5",
        f"file:///{os.path.abspath(temp_html)}"
    ]
    res = subprocess.run(cmd, capture_output=True, text=True)

    if os.path.exists(png_path):
        size_kb = os.path.getsize(png_path) / 1024
        print(f"[SUCCESS] Generated PNG file: {png_path} ({size_kb:.1f} KB)")
        artifact_png = os.path.join(artifact_dir, "saras-system-architecture.png")
        shutil.copy2(png_path, artifact_png)
        print(f"[SUCCESS] Copied PNG to artifact dir: {artifact_png}")
    else:
        print("[ERROR] PNG generation failed:", res.stderr)

if __name__ == "__main__":
    main()
