"""
Build Publication-Grade UML Sequence Diagrams for SARAS
Formatted to match the institutional SMCC Capstone Research Paper visual standard.
Generates:
  - saras-sequence-diagram.svg (Exact guide match with clean typography)
  - saras-sequence-diagram.png (High-Res 300 DPI equivalent)
  - saras-sequence-diagram-saras.svg (Domain-adapted for SARAS Revalida Skills)
  - saras-sequence-diagram-saras.png (High-Res 300 DPI equivalent)
  - saras-sequence-viewer.html (Interactive dual viewer)
"""

import os
import subprocess
import shutil

def get_svg_content(mode="guide"):
    """
    mode='guide': Exact match with institutional template (Document, eTarp, GSuite, ID, Refund, WiFi)
    mode='saras': Adapted specifically for SARAS (Word Processing, Spreadsheet, Programming Code, Database SQL, AI Advisory)
    """
    is_saras = (mode == "saras")
    
    actor_label = "Student" if is_saras else "User"
    caption_label = "Figure 8. Sequence Diagram- Student" if is_saras else "Figure 7. Sequence Diagram- Personnel/ Student"
    
    # Coordinate system (Width: 1200, Height: 1200)
    # Lifeline centers:
    # X_USER = 95
    # X_APP  = 265
    # X_AUTH = 430
    # X_REQ  = 600
    # X_SPEC = 770
    # X_NOTIF= 940
    # X_DB   = 1110

    if is_saras:
        alt_options = '''
  <!-- Option 1: Word Processing Assessment -->
  <text x="110" y="660" fill="#0F172A" font-size="8.8" font-weight="700">Word Processing Assessment</text>
  <line x1="430" y1="664" x2="770" y2="664" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />
  <text x="445" y="658" fill="#334155" font-size="8.2">Save Word deliverable (.docx) details</text>
  <line x1="770" y1="664" x2="1110" y2="664" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />
  <text x="780" y="658" fill="#334155" font-size="8.1">Save to word_submissions &amp; AST rules</text>
  <!-- Note: Word Rubric -->
  <g id="note-word-rubric" transform="translate(975, 646)">
    <rect x="0" y="0" width="145" height="24" fill="#FFF9DB" stroke="#D79B00" stroke-width="0.8" />
    <text x="72" y="10" text-anchor="middle" fill="#7B341E" font-size="7">Deterministic check:</text>
    <text x="72" y="20" text-anchor="middle" fill="#7B341E" font-size="7">word_deterministic_checks</text>
  </g>

  <!-- Divider 1 -->
  <line x1="55" y1="684" x2="1145" y2="684" stroke="#94A3B8" stroke-width="0.8" stroke-dasharray="4,4" />

  <!-- Option 2: Spreadsheet Assessment -->
  <text x="110" y="704" fill="#0F172A" font-size="8.8" font-weight="700">Spreadsheet Assessment</text>
  <line x1="430" y1="708" x2="770" y2="708" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />
  <text x="445" y="702" fill="#334155" font-size="8.2">Save Spreadsheet (.xlsx) details</text>
  <line x1="770" y1="708" x2="1110" y2="708" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />
  <text x="780" y="702" fill="#334155" font-size="8.1">Save to spreadsheet_submissions &amp; formulas</text>

  <!-- Divider 2 -->
  <line x1="55" y1="728" x2="1145" y2="728" stroke="#94A3B8" stroke-width="0.8" stroke-dasharray="4,4" />

  <!-- Option 3: Programming Assessment -->
  <text x="110" y="748" fill="#0F172A" font-size="8.8" font-weight="700">Programming Assessment</text>
  <line x1="430" y1="752" x2="770" y2="752" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />
  <text x="445" y="746" fill="#334155" font-size="8.2">Save code (.py, .java, .c) details</text>
  <line x1="770" y1="752" x2="1110" y2="752" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />
  <text x="780" y="746" fill="#334155" font-size="8.1">Dispatch to Judge0 sandbox &amp; test suite</text>

  <!-- Divider 3 -->
  <line x1="55" y1="772" x2="1145" y2="772" stroke="#94A3B8" stroke-width="0.8" stroke-dasharray="4,4" />

  <!-- Option 4: Database (SQL) Assessment -->
  <text x="110" y="792" fill="#0F172A" font-size="8.8" font-weight="700">Database (SQL) Assessment</text>
  <line x1="430" y1="796" x2="770" y2="796" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />
  <text x="445" y="790" fill="#334155" font-size="8.2">Save SQL script details</text>
  <line x1="770" y1="796" x2="1110" y2="796" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />
  <text x="780" y="790" fill="#334155" font-size="8.1">Save to sql_submissions &amp; test DDL/queries</text>

  <!-- Divider 4 -->
  <line x1="55" y1="816" x2="1145" y2="816" stroke="#94A3B8" stroke-width="0.8" stroke-dasharray="4,4" />

  <!-- Option 5: AI Advisory Evaluation -->
  <text x="110" y="840" fill="#0F172A" font-size="8.8" font-weight="700">AI Advisory Evaluation</text>
  <line x1="430" y1="838" x2="770" y2="838" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />
  <text x="445" y="832" fill="#334155" font-size="7.8">Synthesize prompt &amp; rubric criteria</text>
  <line x1="770" y1="838" x2="1110" y2="838" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />
  <text x="780" y="832" fill="#334155" font-size="7.8">Save to ai_assessments &amp; heuristic_scores</text>

  <line x1="430" y1="860" x2="770" y2="860" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />
  <text x="445" y="854" fill="#334155" font-size="7.8">Query local Ollama inference daemon</text>
  <line x1="770" y1="860" x2="1110" y2="860" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />
  <text x="780" y="854" fill="#334155" font-size="7.8">Record advisory confidence &amp; remarks</text>

  <!-- Divider 5 -->
  <line x1="55" y1="878" x2="1145" y2="878" stroke="#94A3B8" stroke-width="0.8" stroke-dasharray="4,4" />

  <!-- Option 6: Provisional Rating Generation -->
  <text x="110" y="902" fill="#0F172A" font-size="8.8" font-weight="700">Provisional Score Synthesis</text>
  <line x1="430" y1="906" x2="770" y2="906" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />
  <text x="445" y="900" fill="#334155" font-size="8.2">Compute composite score &amp; failover</text>
  <line x1="770" y1="906" x2="1110" y2="906" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />
  <text x="780" y="900" fill="#334155" font-size="8.1">Commit to final_scores (status=provisional)</text>
'''
    else:
        alt_options = '''
  <!-- Option 1: Document Request -->
  <text x="110" y="660" fill="#0F172A" font-size="8.8" font-weight="700">Document Request</text>
  <line x1="430" y1="664" x2="770" y2="664" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />
  <text x="445" y="658" fill="#334155" font-size="8.2">Save document request details</text>
  <line x1="770" y1="664" x2="1110" y2="664" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />
  <text x="780" y="658" fill="#334155" font-size="8.2">Save to document_requests</text>
  <!-- Note: Optional agreement -->
  <g id="note-doc-agree" transform="translate(975, 646)">
    <rect x="0" y="0" width="145" height="24" fill="#FFF9DB" stroke="#D79B00" stroke-width="0.8" />
    <text x="72" y="10" text-anchor="middle" fill="#7B341E" font-size="7">Optional agreement:</text>
    <text x="72" y="20" text-anchor="middle" fill="#7B341E" font-size="7">document_request_agreements</text>
  </g>

  <!-- Divider 1 -->
  <line x1="55" y1="684" x2="1145" y2="684" stroke="#94A3B8" stroke-width="0.8" stroke-dasharray="4,4" />

  <!-- Option 2: eTarp Request -->
  <text x="110" y="704" fill="#0F172A" font-size="8.8" font-weight="700">eTarp Request</text>
  <line x1="430" y1="708" x2="770" y2="708" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />
  <text x="445" y="702" fill="#334155" font-size="8.2">Save eTarp request details</text>
  <line x1="770" y1="708" x2="1110" y2="708" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />
  <text x="780" y="702" fill="#334155" font-size="8.2">Save to etarp_requests</text>

  <!-- Divider 2 -->
  <line x1="55" y1="728" x2="1145" y2="728" stroke="#94A3B8" stroke-width="0.8" stroke-dasharray="4,4" />

  <!-- Option 3: GSuite Password Reset -->
  <text x="110" y="748" fill="#0F172A" font-size="8.8" font-weight="700">GSuite Password Reset</text>
  <line x1="430" y1="752" x2="770" y2="752" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />
  <text x="445" y="746" fill="#334155" font-size="8.2">Save GSuite password reset details</text>
  <line x1="770" y1="752" x2="1110" y2="752" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />
  <text x="780" y="746" fill="#334155" font-size="8.2">Save to gsuite_password_reset_requests</text>

  <!-- Divider 3 -->
  <line x1="55" y1="772" x2="1145" y2="772" stroke="#94A3B8" stroke-width="0.8" stroke-dasharray="4,4" />

  <!-- Option 4: ID Replacement -->
  <text x="110" y="792" fill="#0F172A" font-size="8.8" font-weight="700">ID Replacement</text>
  <line x1="430" y1="796" x2="770" y2="796" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />
  <text x="445" y="790" fill="#334155" font-size="8.2">Save ID replacement details</text>
  <line x1="770" y1="796" x2="1110" y2="796" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />
  <text x="780" y="790" fill="#334155" font-size="8.2">Save to id_replacement_requests</text>

  <!-- Divider 4 -->
  <line x1="55" y1="816" x2="1145" y2="816" stroke="#94A3B8" stroke-width="0.8" stroke-dasharray="4,4" />

  <!-- Option 5: Refund Request -->
  <text x="110" y="840" fill="#0F172A" font-size="8.8" font-weight="700">Refund Request</text>
  <line x1="430" y1="838" x2="770" y2="838" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />
  <text x="445" y="832" fill="#334155" font-size="7.8">Save uploaded receipt</text>
  <line x1="770" y1="838" x2="1110" y2="838" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />
  <text x="780" y="832" fill="#334155" font-size="7.8">Save to refund_request_receipts</text>

  <line x1="430" y1="860" x2="770" y2="860" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />
  <text x="445" y="854" fill="#334155" font-size="7.8">Save refund request details</text>
  <line x1="770" y1="860" x2="1110" y2="860" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />
  <text x="780" y="854" fill="#334155" font-size="7.8">Save to refund_requests</text>

  <!-- Divider 5 -->
  <line x1="55" y1="878" x2="1145" y2="878" stroke="#94A3B8" stroke-width="0.8" stroke-dasharray="4,4" />

  <!-- Option 6: WiFi Extension -->
  <text x="110" y="902" fill="#0F172A" font-size="8.8" font-weight="700">WiFi Extension</text>
  <line x1="430" y1="906" x2="770" y2="906" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />
  <text x="445" y="900" fill="#334155" font-size="8.2">Save WiFi extension details</text>
  <line x1="770" y1="906" x2="1110" y2="906" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />
  <text x="780" y="900" fill="#334155" font-size="8.2">Save to wifi_extension_requests</text>
'''

    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 1200" width="1200" height="1200" style="background:#FFFFFF; font-family: 'Segoe UI', Arial, -apple-system, BlinkMacSystemFont, Roboto, sans-serif;">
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
  <!-- TOP HEADER (ACADEMIC CHAPTER SECTION TITLE)                           -->
  <!-- ===================================================================== -->
  <text x="65" y="44" fill="#000000" font-size="22" font-weight="800" letter-spacing="-0.3">2.7 Sequence Diagram</text>

  <!-- ===================================================================== -->
  <!-- LIFELINE HEADERS & ICONS                                              -->
  <!-- ===================================================================== -->

  <!-- Lifeline 1: User / Student (Stick Figure) -->
  <g id="actor-user" transform="translate(95, 85)">
    <!-- Stick Figure -->
    <circle cx="0" cy="18" r="7.5" fill="#FFFFFF" stroke="#0F172A" stroke-width="1.5" />
    <path d="M 0 25.5 L 0 45" stroke="#0F172A" stroke-width="1.5" />
    <path d="M -13 33 L 13 33" stroke="#0F172A" stroke-width="1.5" />
    <path d="M 0 45 L -10 60" stroke="#0F172A" stroke-width="1.5" />
    <path d="M 0 45 L 10 60" stroke="#0F172A" stroke-width="1.5" />
    <text x="0" y="74" text-anchor="middle" fill="#0F172A" font-size="11" font-weight="700">{actor_label}</text>
  </g>

  <!-- Lifeline 2: SARAS Web App -->
  <g id="box-webapp" transform="translate(215, 115)">
    <rect x="0" y="0" width="100" height="42" rx="7" fill="#DCEBFC" stroke="#5B9BD5" stroke-width="1.2" />
    <text x="50" y="18" text-anchor="middle" fill="#0F172A" font-size="10.5" font-weight="700">SARAS</text>
    <text x="50" y="31" text-anchor="middle" fill="#0F172A" font-size="10.5" font-weight="700">Web App</text>
  </g>

  <!-- Lifeline 3: Auth / Profile Module -->
  <g id="box-auth" transform="translate(375, 115)">
    <rect x="0" y="0" width="110" height="42" rx="7" fill="#DCEBFC" stroke="#5B9BD5" stroke-width="1.2" />
    <text x="55" y="18" text-anchor="middle" fill="#0F172A" font-size="10" font-weight="700">Auth / Profile</text>
    <text x="55" y="31" text-anchor="middle" fill="#0F172A" font-size="10" font-weight="700">Module</text>
  </g>

  <!-- Lifeline 4: Request Module -->
  <g id="box-request" transform="translate(545, 115)">
    <rect x="0" y="0" width="110" height="42" rx="7" fill="#DCEBFC" stroke="#5B9BD5" stroke-width="1.2" />
    <text x="55" y="18" text-anchor="middle" fill="#0F172A" font-size="10" font-weight="700">Request</text>
    <text x="55" y="31" text-anchor="middle" fill="#0F172A" font-size="10" font-weight="700">Module</text>
  </g>

  <!-- Lifeline 5: Request-Specific Module (Skill Evaluator) -->
  <g id="box-req-specific" transform="translate(710, 115)">
    <rect x="0" y="0" width="120" height="42" rx="7" fill="#DCEBFC" stroke="#5B9BD5" stroke-width="1.2" />
    <text x="60" y="18" text-anchor="middle" fill="#0F172A" font-size="9.5" font-weight="700">Request-Specific</text>
    <text x="60" y="31" text-anchor="middle" fill="#0F172A" font-size="9.5" font-weight="700">Module</text>
  </g>

  <!-- Lifeline 6: Notification Module -->
  <g id="box-notification" transform="translate(885, 115)">
    <rect x="0" y="0" width="110" height="42" rx="7" fill="#DCEBFC" stroke="#5B9BD5" stroke-width="1.2" />
    <text x="55" y="18" text-anchor="middle" fill="#0F172A" font-size="10" font-weight="700">Notification</text>
    <text x="55" y="31" text-anchor="middle" fill="#0F172A" font-size="10" font-weight="700">Module</text>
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
  <!-- Lifelines: x = 95, 265, 430, 600, 770, 940, 1110 -->
  <line x1="95" y1="168" x2="95" y2="1130" stroke="#64748B" stroke-width="1" stroke-dasharray="4,4" />
  <line x1="265" y1="157" x2="265" y2="1130" stroke="#64748B" stroke-width="1" stroke-dasharray="4,4" />
  <line x1="430" y1="157" x2="430" y2="1130" stroke="#64748B" stroke-width="1" stroke-dasharray="4,4" />
  <line x1="600" y1="157" x2="600" y2="1130" stroke="#64748B" stroke-width="1" stroke-dasharray="4,4" />
  <line x1="770" y1="157" x2="770" y2="1130" stroke="#64748B" stroke-width="1" stroke-dasharray="4,4" />
  <line x1="940" y1="157" x2="940" y2="1130" stroke="#64748B" stroke-width="1" stroke-dasharray="4,4" />
  <line x1="1110" y1="168" x2="1110" y2="1130" stroke="#64748B" stroke-width="1" stroke-dasharray="4,4" />

  <!-- ===================================================================== -->
  <!-- ACTIVATION BARS                                                       -->
  <!-- ===================================================================== -->
  <!-- User activation bar -->
  <rect x="90" y="194" width="10" height="910" fill="#F8FAFC" stroke="#64748B" stroke-width="1" />
  <!-- Web App activation bar 1 -->
  <rect x="260" y="198" width="10" height="74" fill="#FFFFFF" stroke="#64748B" stroke-width="1" />
  <!-- Auth Module activation bar 1 -->
  <rect x="425" y="254" width="10" height="72" fill="#FFFFFF" stroke="#64748B" stroke-width="1" />
  <!-- Web App activation bar 2 (Request flow) -->
  <rect x="260" y="538" width="10" height="530" fill="#FFFFFF" stroke="#64748B" stroke-width="1" />
  <!-- Request Module activation bar -->
  <rect x="595" y="560" width="10" height="425" fill="#FFFFFF" stroke="#64748B" stroke-width="1" />
  <!-- Notification Module activation bar -->
  <rect x="935" y="970" width="10" height="42" fill="#FFFFFF" stroke="#64748B" stroke-width="1" />

  <!-- ===================================================================== -->
  <!-- 1. INITIAL AUTHENTICATION & LOGIN                                     -->
  <!-- ===================================================================== -->
  <!-- 1. Open system -->
  <text x="108" y="196" fill="#1E293B" font-size="8.8" font-weight="600">1. Open system</text>
  <line x1="100" y1="202" x2="260" y2="202" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />

  <!-- 2. Register or log in (email & password) -->
  <text x="108" y="224" fill="#1E293B" font-size="8.6" font-weight="600">2. Register or log in</text>
  <text x="120" y="235" fill="#475569" font-size="7.8">(email &amp; password)</text>
  <line x1="100" y1="240" x2="260" y2="240" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />

  <!-- 3. Send credentials (email & password) -->
  <text x="278" y="244" fill="#1E293B" font-size="8.6" font-weight="600">3. Send credentials</text>
  <text x="278" y="255" fill="#475569" font-size="7.8">(email &amp; password)</text>
  <line x1="270" y1="262" x2="425" y2="262" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />

  <!-- 4. Validate or store account -->
  <text x="445" y="278" fill="#1E293B" font-size="8.6" font-weight="600">4. Validate or store account</text>
  <line x1="435" y1="284" x2="1110" y2="284" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />

  <!-- Yellow DB Note: users table -->
  <g id="note-users" transform="translate(1060, 273)">
    <rect x="0" y="0" width="70" height="18" fill="#FFF9DB" stroke="#D79B00" stroke-width="0.8" />
    <text x="35" y="12" text-anchor="middle" fill="#7B341E" font-size="7.6" font-weight="600">users table</text>
  </g>

  <!-- Return: Validation / account stored -->
  <text x="465" y="308" fill="#334155" font-size="8.4">Validation / account stored</text>
  <line x1="1110" y1="314" x2="435" y2="314" stroke="#1E293B" stroke-width="1.2" stroke-dasharray="4,3" marker-end="url(#arr-open)" />

  <!-- ===================================================================== -->
  <!-- OPT FRAME: PROFILE MANAGEMENT                                         -->
  <!-- ===================================================================== -->
  <!-- Outer opt container -->
  <rect x="55" y="336" width="1090" height="180" fill="none" stroke="#94A3B8" stroke-width="1" />

  <!-- opt Tag badge -->
  <rect x="55" y="336" width="36" height="20" fill="#E2E8F0" stroke="#94A3B8" stroke-width="1" />
  <text x="73" y="350" text-anchor="middle" fill="#0F172A" font-size="9" font-weight="800">opt</text>
  <text x="100" y="350" fill="#0F172A" font-size="9.5" font-weight="700">Profile Management</text>

  <!-- a. Update profile details -->
  <text x="108" y="372" fill="#1E293B" font-size="8.4" font-weight="600">a. Update profile details</text>
  <line x1="100" y1="378" x2="425" y2="378" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />
  <text x="445" y="372" fill="#334155" font-size="8.2">Update stored</text>
  <line x1="435" y1="378" x2="1110" y2="378" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />

  <!-- b. Manage secondary email -->
  <text x="108" y="406" fill="#1E293B" font-size="8.4" font-weight="600">b. Manage secondary email</text>
  <line x1="100" y1="412" x2="425" y2="412" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />
  <text x="445" y="406" fill="#334155" font-size="8.2">Store / update secondary email &amp; verification</text>
  <line x1="435" y1="412" x2="1110" y2="412" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />
  <!-- Yellow DB Note: user_secondary_emails -->
  <g id="note-sec-email" transform="translate(990, 396)">
    <rect x="0" y="0" width="140" height="24" fill="#FFF9DB" stroke="#D79B00" stroke-width="0.8" />
    <text x="70" y="10" text-anchor="middle" fill="#7B341E" font-size="7">user_secondary_emails,</text>
    <text x="70" y="20" text-anchor="middle" fill="#7B341E" font-size="7">user_verification_code_emails</text>
  </g>

  <!-- c. Upload e-signature -->
  <text x="108" y="440" fill="#1E293B" font-size="8.4" font-weight="600">c. Upload e-signature</text>
  <line x1="100" y1="446" x2="425" y2="446" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />
  <text x="445" y="440" fill="#334155" font-size="8.2">Store e-signature</text>
  <line x1="435" y1="446" x2="1110" y2="446" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />
  <!-- Yellow DB Note: user_esignatures -->
  <g id="note-esign" transform="translate(1015, 436)">
    <rect x="0" y="0" width="110" height="18" fill="#FFF9DB" stroke="#D79B00" stroke-width="0.8" />
    <text x="55" y="12" text-anchor="middle" fill="#7B341E" font-size="7.2">user_esignatures</text>
  </g>

  <!-- d. Forgot password token flow -->
  <text x="108" y="474" fill="#1E293B" font-size="8.4" font-weight="600">d. Forgot password token flow</text>
  <line x1="100" y1="480" x2="425" y2="480" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />
  <text x="445" y="474" fill="#334155" font-size="8.2">Generate &amp; store reset token</text>
  <line x1="435" y1="480" x2="1110" y2="480" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />
  <!-- Yellow DB Note: forgot_password_tokens -->
  <g id="note-token" transform="translate(1010, 470)">
    <rect x="0" y="0" width="120" height="18" fill="#FFF9DB" stroke="#D79B00" stroke-width="0.8" />
    <text x="60" y="12" text-anchor="middle" fill="#7B341E" font-size="7.2">forgot_password_tokens</text>
  </g>

  <!-- ===================================================================== -->
  <!-- 2. INITIATE REVALIDA ASSESSMENT REQUEST                               -->
  <!-- ===================================================================== -->
  <!-- 6. Select "Create Request" -->
  <text x="108" y="538" fill="#1E293B" font-size="8.8" font-weight="600">6. Select "Create Request"</text>
  <line x1="100" y1="544" x2="260" y2="544" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />

  <!-- 7. Send request -->
  <text x="278" y="556" fill="#1E293B" font-size="8.6" font-weight="600">7. Send request</text>
  <line x1="270" y1="562" x2="595" y2="562" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />

  <!-- 8. Create base request record -->
  <text x="615" y="574" fill="#1E293B" font-size="8.4" font-weight="600">8. Create base request record</text>
  <line x1="605" y1="580" x2="1110" y2="580" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />
  <!-- Yellow DB Note: requests table, linked to user_id -->
  <g id="note-req-base" transform="translate(1025, 568)">
    <rect x="0" y="0" width="105" height="24" fill="#FFF9DB" stroke="#D79B00" stroke-width="0.8" />
    <text x="52" y="10" text-anchor="middle" fill="#7B341E" font-size="7.2">requests table,</text>
    <text x="52" y="20" text-anchor="middle" fill="#7B341E" font-size="7.2">linked to user_id</text>
  </g>

  <!-- Base request record created -->
  <text x="635" y="602" fill="#334155" font-size="8.2">Base request record created</text>
  <line x1="1110" y1="608" x2="605" y2="608" stroke="#1E293B" stroke-width="1.2" stroke-dasharray="4,3" marker-end="url(#arr-open)" />

  <!-- ===================================================================== -->
  <!-- ALT FRAME: REQUEST TYPE / ASSESSMENT SKILL DOMAINS                    -->
  <!-- ===================================================================== -->
  <!-- Outer alt container -->
  <rect x="55" y="626" width="1090" height="294" fill="none" stroke="#94A3B8" stroke-width="1" />

  <!-- alt Tag badge -->
  <rect x="55" y="626" width="36" height="20" fill="#E2E8F0" stroke="#94A3B8" stroke-width="1" />
  <text x="73" y="640" text-anchor="middle" fill="#0F172A" font-size="9" font-weight="800">alt</text>
  <text x="100" y="640" fill="#0F172A" font-size="9.5" font-weight="700">Request Type</text>

  {alt_options}

  <!-- ===================================================================== -->
  <!-- 3. POST-SUBMISSION NOTIFICATION & TELEMETRY                           -->
  <!-- ===================================================================== -->
  <!-- 10. Return success & request record / reference -->
  <text x="285" y="940" fill="#1E293B" font-size="8.6" font-weight="600">10. Return success &amp;</text>
  <text x="285" y="951" fill="#475569" font-size="7.8">request record / reference</text>
  <line x1="595" y1="955" x2="270" y2="955" stroke="#1E293B" stroke-width="1.2" stroke-dasharray="4,3" marker-end="url(#arr-open)" />

  <!-- 11. Create notification -->
  <text x="615" y="970" fill="#1E293B" font-size="8.6" font-weight="600">11. Create notification</text>
  <line x1="605" y1="976" x2="935" y2="976" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />

  <!-- 12. Store notification -->
  <text x="950" y="996" fill="#1E293B" font-size="8.4" font-weight="600">12. Store notification</text>
  <line x1="945" y1="1002" x2="1110" y2="1002" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />
  <!-- Yellow DB Note: notifications table -->
  <g id="note-notify" transform="translate(1045, 994)">
    <rect x="0" y="0" width="85" height="18" fill="#FFF9DB" stroke="#D79B00" stroke-width="0.8" />
    <text x="42" y="12" text-anchor="middle" fill="#7B341E" font-size="7.2">notifications table</text>
  </g>

  <!-- 13. Display submitted request status and reference number -->
  <text x="108" y="1031" fill="#1E293B" font-size="8.6" font-weight="600">13. Display submitted request status</text>
  <text x="120" y="1041" fill="#475569" font-size="7.8">and reference number</text>
  <line x1="260" y1="1047" x2="100" y2="1047" stroke="#1E293B" stroke-width="1.2" stroke-dasharray="4,3" marker-end="url(#arr-open)" />

  <!-- 14. View notifications & track request status -->
  <text x="108" y="1070" fill="#1E293B" font-size="8.6" font-weight="600">14. View notifications &amp;</text>
  <text x="120" y="1080" fill="#475569" font-size="7.8">track request status</text>
  <line x1="100" y1="1086" x2="260" y2="1086" stroke="#1E293B" stroke-width="1.2" marker-end="url(#arr)" />
  <line x1="270" y1="1086" x2="425" y2="1086" stroke="#1E293B" stroke-width="1.2" stroke-dasharray="4,3" marker-end="url(#arr-open)" />

  <!-- ===================================================================== -->
  <!-- BOTTOM FIGURE CAPTION (ACADEMIC MANUSCRIPT STYLE)                     -->
  <!-- ===================================================================== -->
  <text x="600" y="1165" text-anchor="middle" fill="#000000" font-size="17" font-weight="700" font-style="italic">{caption_label}</text>
</svg>'''

def main():
    workspace = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
    svg_guide_path = os.path.join(workspace, "saras-sequence-diagram.svg")
    png_guide_path = os.path.join(workspace, "saras-sequence-diagram.png")
    svg_saras_path = os.path.join(workspace, "saras-sequence-diagram-saras.svg")
    png_saras_path = os.path.join(workspace, "saras-sequence-diagram-saras.png")
    viewer_html = os.path.join(workspace, "saras-sequence-viewer.html")
    temp_guide_html = os.path.join(workspace, "render_sequence_guide.html")
    temp_saras_html = os.path.join(workspace, "render_sequence_saras.html")
    artifact_dir = r"C:\Users\gabri\.gemini\antigravity\brain\019730a2-c3cd-4276-9cd4-dc91b104680a"

    # 1. Generate SVGs
    svg_guide = get_svg_content("guide")
    svg_saras = get_svg_content("saras")

    with open(svg_guide_path, "w", encoding="utf-8") as f:
        f.write(svg_guide)
    with open(svg_saras_path, "w", encoding="utf-8") as f:
        f.write(svg_saras)
    print(f"[OK] Saved Guide SVG: {svg_guide_path}")
    print(f"[OK] Saved SARAS SVG: {svg_saras_path}")

    # 2. Write temp HTML files
    for path, content in [(temp_guide_html, svg_guide), (temp_saras_html, svg_saras)]:
        html_code = f'''<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    * {{ box-sizing: border-box; margin: 0; padding: 0; }}
    body {{
      background-color: #FFFFFF;
      width: 1200px;
      height: 1200px;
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

    for temp_h, out_png in [(temp_guide_html, png_guide_path), (temp_saras_html, png_saras_path)]:
        cmd = [
            chrome_exe,
            "--headless=new",
            "--disable-gpu",
            "--hide-scrollbars",
            f"--screenshot={out_png}",
            "--window-size=1200,1200",
            "--force-device-scale-factor=2.0",
            f"file:///{os.path.abspath(temp_h)}"
        ]
        res = subprocess.run(cmd, capture_output=True, text=True)
        if os.path.exists(out_png):
            size_kb = os.path.getsize(out_png) / 1024
            print(f"[SUCCESS] Rendered PNG: {out_png} ({size_kb:.1f} KB)")
        else:
            print("[ERROR] PNG rendering failed:", res.stderr)

    # Copy to artifacts
    if os.path.exists(artifact_dir):
        for f in [png_guide_path, svg_guide_path, png_saras_path, svg_saras_path]:
            shutil.copy2(f, os.path.join(artifact_dir, os.path.basename(f)))
        print(f"[SUCCESS] Copied sequence diagrams to brain artifacts: {artifact_dir}")

    # 4. Interactive HTML Viewer with Tab Switching
    interactive_viewer = f'''<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>SARAS Sequence Diagram — Research Paper Visualizer</title>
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
      padding: 8px 16px;
      border-radius: 6px;
      font-size: 13px;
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
    <button class="tab-btn active" onclick="switchTab('guide')">Institutional Guide Match (Figure 7)</button>
    <button class="tab-btn" onclick="switchTab('saras')">SARAS Revalida Skills Adapted (Figure 8)</button>
    <a href="./saras-sequence-diagram.png" download="Figure_7_Sequence_Diagram.png" class="btn">Download Guide PNG</a>
    <a href="./saras-sequence-diagram-saras.png" download="Figure_8_Sequence_Diagram_SARAS.png" class="btn" style="background:#2563EB;">Download SARAS PNG</a>
    <a href="./saras-sequence-diagram.svg" download="Figure_7_Sequence_Diagram.svg" class="btn" style="background:#475569;">Download SVG</a>
  </div>
  <div class="canvas-card">
    <div id="pane-guide" class="view-pane active">
      {svg_guide}
    </div>
    <div id="pane-saras" class="view-pane">
      {svg_saras}
    </div>
  </div>

  <script>
    function switchTab(mode) {{
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.view-pane').forEach(p => p.classList.remove('active'));
      if (mode === 'guide') {{
        document.querySelectorAll('.tab-btn')[0].classList.add('active');
        document.getElementById('pane-guide').classList.add('active');
      }} else {{
        document.querySelectorAll('.tab-btn')[1].classList.add('active');
        document.getElementById('pane-saras').classList.add('active');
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
