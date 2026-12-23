"""
Build Publication-Grade UML Activity Diagram for SARAS
Formatted to match the institutional SMCC Capstone Research Paper visual standard.
Generates:
  - saras-activity-diagram-user.svg
  - saras-activity-diagram-user.png (High-Res 300 DPI equivalent)
  - saras-activity-diagram.png (Updated main figure)
  - saras-activity-diagram.svg (Updated main SVG)
  - saras-user-activity-viewer.html
"""

import os
import subprocess
import shutil

SVG_CONTENT = '''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1120 1170" width="1120" height="1170" style="background:#FFFFFF; font-family: 'Segoe UI', Arial, -apple-system, BlinkMacSystemFont, Roboto, sans-serif;">
  <defs>
    <!-- Arrow Markers -->
    <marker id="arr" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#334155" />
    </marker>
    <marker id="arr-gray" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#64748B" />
    </marker>
  </defs>

  <!-- ===================================================================== -->
  <!-- TOP HEADER (ACADEMIC CHAPTER SECTION TITLE)                           -->
  <!-- ===================================================================== -->
  <text x="65" y="44" fill="#000000" font-size="22" font-weight="800" letter-spacing="-0.3">2.6 Activity Diagram</text>

  <!-- ===================================================================== -->
  <!-- MAIN SYSTEM / ROLE CONTAINER (LIGHT BLUE ROUNDED BOUNDARY)            -->
  <!-- ===================================================================== -->
  <rect x="145" y="65" width="830" height="990" rx="80" fill="#FFFFFF" stroke="#93C5FD" stroke-width="1.4" />

  <!-- Role Title at Top of Boundary -->
  <text x="560" y="96" text-anchor="middle" fill="#000000" font-size="13" font-weight="900" letter-spacing="0.8">STUDENT</text>

  <!-- Initial State Node (Solid Black Circle) -->
  <circle cx="560" cy="116" r="9" fill="#000000" />

  <!-- ===================================================================== -->
  <!-- STEP 1: OPEN PORTAL                                                   -->
  <!-- ===================================================================== -->
  <g id="act-open-portal" transform="translate(445, 136)">
    <rect x="0" y="0" width="230" height="40" rx="6" fill="#DCEBFC" stroke="#5B9BD5" stroke-width="1.2" />
    <text x="115" y="16" text-anchor="middle" fill="#0F172A" font-size="10.5" font-weight="700">Open SARAS Portal</text>
    <text x="115" y="29" text-anchor="middle" fill="#334155" font-size="8.8">Access the revalida assessment system</text>
  </g>

  <!-- ===================================================================== -->
  <!-- STEP 2: LOG IN OR REGISTER                                            -->
  <!-- ===================================================================== -->
  <g id="act-login" transform="translate(445, 196)">
    <rect x="0" y="0" width="230" height="40" rx="6" fill="#DCEBFC" stroke="#5B9BD5" stroke-width="1.2" />
    <text x="115" y="16" text-anchor="middle" fill="#0F172A" font-size="10.5" font-weight="700">Log in or Register</text>
    <text x="115" y="29" text-anchor="middle" fill="#334155" font-size="8.6">Use SMCC ID number, email, and password</text>
  </g>

  <!-- ===================================================================== -->
  <!-- DECISION 1: ACCOUNT VERIFIED?                                         -->
  <!-- ===================================================================== -->
  <g id="dec-verified" transform="translate(560, 274)">
    <polygon points="0,-21 44,0 0,21 -44,0" fill="#EADDF5" stroke="#9B59B6" stroke-width="1.2" />
    <text x="0" y="-3" text-anchor="middle" fill="#4A148C" font-size="9" font-weight="700">Account</text>
    <text x="0" y="9" text-anchor="middle" fill="#4A148C" font-size="9" font-weight="700">verified?</text>
  </g>

  <!-- Branch: Verify Account / Email (Yellow Box) -->
  <g id="act-verify-acc" transform="translate(295, 255)">
    <rect x="0" y="0" width="145" height="38" rx="6" fill="#FEF3C7" stroke="#D97706" stroke-width="1.2" />
    <text x="72" y="15" text-anchor="middle" fill="#92400E" font-size="9.5" font-weight="700">Verify Account / Email</text>
    <text x="72" y="28" text-anchor="middle" fill="#78350F" font-size="7.8">Submit verification code or credentials</text>
  </g>

  <!-- ===================================================================== -->
  <!-- STEP 3: OPEN STUDENT DASHBOARD (GREEN BOX)                            -->
  <!-- ===================================================================== -->
  <g id="act-dashboard" transform="translate(435, 324)">
    <rect x="0" y="0" width="250" height="42" rx="6" fill="#D4EDDA" stroke="#28A745" stroke-width="1.2" />
    <text x="125" y="17" text-anchor="middle" fill="#155724" font-size="10.5" font-weight="700">Open Student Dashboard</text>
    <text x="125" y="31" text-anchor="middle" fill="#155724" font-size="8.6">View available revalida examinations and skill tasks</text>
  </g>

  <!-- ===================================================================== -->
  <!-- DECISION 2: WHAT DOES THE STUDENT NEED?                               -->
  <!-- ===================================================================== -->
  <g id="dec-student-need" transform="translate(560, 400)">
    <polygon points="0,-22 58,0 0,22 -58,0" fill="#EADDF5" stroke="#9B59B6" stroke-width="1.2" />
    <text x="0" y="-3" text-anchor="middle" fill="#4A148C" font-size="9" font-weight="700">What does the</text>
    <text x="0" y="9" text-anchor="middle" fill="#4A148C" font-size="9" font-weight="700">student need?</text>
  </g>

  <!-- ===================================================================== -->
  <!-- LEFT BRANCH: MANAGE ACCOUNT                                           -->
  <!-- ===================================================================== -->
  <!-- Manage Account Box -->
  <g id="act-manage-acc" transform="translate(195, 446)">
    <rect x="0" y="0" width="165" height="40" rx="6" fill="#DCEBFC" stroke="#5B9BD5" stroke-width="1.2" />
    <text x="82" y="15" text-anchor="middle" fill="#0F172A" font-size="9.5" font-weight="700">Manage Account</text>
    <text x="82" y="28" text-anchor="middle" fill="#334155" font-size="8">Update profile, contact, or credentials</text>
  </g>

  <!-- Account Data Updated (Green Box) -->
  <g id="act-acc-updated" transform="translate(195, 508)">
    <rect x="0" y="0" width="165" height="36" rx="6" fill="#D4EDDA" stroke="#28A745" stroke-width="1.2" />
    <text x="82" y="15" text-anchor="middle" fill="#155724" font-size="9.5" font-weight="700">Account Data Updated</text>
    <text x="82" y="27" text-anchor="middle" fill="#155724" font-size="8">Continue using dashboard</text>
  </g>

  <!-- ===================================================================== -->
  <!-- CENTER BRANCH: SUBMIT REQUEST / ASSESSMENT                            -->
  <!-- ===================================================================== -->
  <!-- Select Request Type -->
  <g id="act-select-type" transform="translate(445, 458)">
    <rect x="0" y="0" width="230" height="38" rx="6" fill="#DCEBFC" stroke="#5B9BD5" stroke-width="1.2" />
    <text x="115" y="15" text-anchor="middle" fill="#0F172A" font-size="10" font-weight="700">Select Request Type</text>
    <text x="115" y="28" text-anchor="middle" fill="#334155" font-size="8.6">Choose the assessment skill domain</text>
  </g>

  <!-- 4 Competency Skill Cards (Peach/Amber boxes side by side) -->
  <!-- Card 1: Word -->
  <g id="card-word" transform="translate(372, 528)">
    <rect x="0" y="0" width="87" height="36" rx="5" fill="#FFE6CC" stroke="#D79B00" stroke-width="1.2" />
    <text x="43" y="14" text-anchor="middle" fill="#7B341E" font-size="8.6" font-weight="800">Word Processing</text>
    <text x="43" y="26" text-anchor="middle" fill="#7B341E" font-size="7.4">docx_submission</text>
  </g>
  <g id="card-word-sub" transform="translate(372, 569)">
    <rect x="0" y="0" width="87" height="32" rx="5" fill="#FFE6CC" stroke="#D79B00" stroke-width="1" />
    <text x="43" y="13" text-anchor="middle" fill="#7B341E" font-size="8" font-weight="700">Layout &amp; Headings</text>
    <text x="43" y="24" text-anchor="middle" fill="#7B341E" font-size="7.2">word_para_count</text>
  </g>

  <!-- Card 2: Spreadsheet -->
  <g id="card-sheet" transform="translate(466, 528)">
    <rect x="0" y="0" width="87" height="36" rx="5" fill="#FFE6CC" stroke="#D79B00" stroke-width="1.2" />
    <text x="43" y="14" text-anchor="middle" fill="#7B341E" font-size="8.6" font-weight="800">Spreadsheet</text>
    <text x="43" y="26" text-anchor="middle" fill="#7B341E" font-size="7.4">xlsx_submission</text>
  </g>
  <g id="card-sheet-sub" transform="translate(466, 569)">
    <rect x="0" y="0" width="87" height="32" rx="5" fill="#FFE6CC" stroke="#D79B00" stroke-width="1" />
    <text x="43" y="13" text-anchor="middle" fill="#7B341E" font-size="8" font-weight="700">Formulas &amp; Data</text>
    <text x="43" y="24" text-anchor="middle" fill="#7B341E" font-size="7.2">sum_vlookup_charts</text>
  </g>

  <!-- Card 3: Programming -->
  <g id="card-prog" transform="translate(560, 528)">
    <rect x="0" y="0" width="87" height="36" rx="5" fill="#FFE6CC" stroke="#D79B00" stroke-width="1.2" />
    <text x="43" y="14" text-anchor="middle" fill="#7B341E" font-size="8.6" font-weight="800">Programming</text>
    <text x="43" y="26" text-anchor="middle" fill="#7B341E" font-size="7.4">code_submission</text>
  </g>
  <g id="card-prog-sub" transform="translate(560, 569)">
    <rect x="0" y="0" width="87" height="32" rx="5" fill="#FFE6CC" stroke="#D79B00" stroke-width="1" />
    <text x="43" y="13" text-anchor="middle" fill="#7B341E" font-size="8" font-weight="700">Judge0 Sandbox</text>
    <text x="43" y="24" text-anchor="middle" fill="#7B341E" font-size="7.2">syntax_test_cases</text>
  </g>

  <!-- Card 4: Database -->
  <g id="card-db" transform="translate(654, 528)">
    <rect x="0" y="0" width="87" height="36" rx="5" fill="#FFE6CC" stroke="#D79B00" stroke-width="1.2" />
    <text x="43" y="14" text-anchor="middle" fill="#7B341E" font-size="8.6" font-weight="800">Database (SQL)</text>
    <text x="43" y="26" text-anchor="middle" fill="#7B341E" font-size="7.4">sql_submission</text>
  </g>
  <g id="card-db-sub" transform="translate(654, 569)">
    <rect x="0" y="0" width="87" height="32" rx="5" fill="#FFE6CC" stroke="#D79B00" stroke-width="1" />
    <text x="43" y="13" text-anchor="middle" fill="#7B341E" font-size="8" font-weight="700">DDL &amp; Queries</text>
    <text x="43" y="24" text-anchor="middle" fill="#7B341E" font-size="7.2">schema_fk_select</text>
  </g>

  <!-- Merge connector bar across the 4 cards -->
  <path d="M 415 609 L 697 609" stroke="#334155" stroke-width="1.2" />
  <path d="M 415 601 L 415 609" stroke="#334155" stroke-width="1.2" />
  <path d="M 509 601 L 509 609" stroke="#334155" stroke-width="1.2" />
  <path d="M 603 601 L 603 609" stroke="#334155" stroke-width="1.2" />
  <path d="M 697 601 L 697 609" stroke="#334155" stroke-width="1.2" />
  <path d="M 560 609 L 560 622" stroke="#334155" stroke-width="1.2" marker-end="url(#arr)" />

  <!-- Fill Out Required Details -->
  <g id="act-fill-details" transform="translate(445, 622)">
    <rect x="0" y="0" width="230" height="40" rx="6" fill="#DCEBFC" stroke="#5B9BD5" stroke-width="1.2" />
    <text x="115" y="15" text-anchor="middle" fill="#0F172A" font-size="10" font-weight="700">Fill Out Required Details</text>
    <text x="115" y="27" text-anchor="middle" fill="#334155" font-size="8.2">Provide contact info, student ID, exam session</text>
    <text x="115" y="36" text-anchor="middle" fill="#334155" font-size="8.2">&amp; download starter template files</text>
  </g>

  <!-- Attach Required Files -->
  <g id="act-attach-files" transform="translate(445, 680)">
    <rect x="0" y="0" width="230" height="40" rx="6" fill="#DCEBFC" stroke="#5B9BD5" stroke-width="1.2" />
    <text x="115" y="15" text-anchor="middle" fill="#0F172A" font-size="10" font-weight="700">Attach Required Files</text>
    <text x="115" y="27" text-anchor="middle" fill="#334155" font-size="8.2">Upload deliverable (.docx, .xlsx, .sql, .py, .java)</text>
    <text x="115" y="36" text-anchor="middle" fill="#334155" font-size="8.2">Client validates file format &amp; payload size ≤ 50MB</text>
  </g>

  <!-- Review and Submit Request (Green Box) -->
  <g id="act-review-submit" transform="translate(445, 738)">
    <rect x="0" y="0" width="230" height="38" rx="6" fill="#D4EDDA" stroke="#28A745" stroke-width="1.2" />
    <text x="115" y="16" text-anchor="middle" fill="#155724" font-size="10" font-weight="700">Review and Submit Request</text>
    <text x="115" y="29" text-anchor="middle" fill="#155724" font-size="8.5">Confirm information before final submission</text>
  </g>

  <!-- Request Record Created (Dashed Box) -->
  <g id="act-record-created" transform="translate(445, 796)">
    <rect x="0" y="0" width="230" height="40" rx="5" fill="#FFFFFF" stroke="#94A3B8" stroke-width="1.2" stroke-dasharray="3,3" />
    <text x="115" y="15" text-anchor="middle" fill="#1E293B" font-size="9.5" font-weight="700">Request Record Created</text>
    <text x="115" y="27" text-anchor="middle" fill="#475569" font-size="8">Core record is saved under submissions and stored</text>
    <text x="115" y="36" text-anchor="middle" fill="#475569" font-size="8">in private storage; queued for evaluation</text>
  </g>

  <!-- Receive Reference Number (Green Box) -->
  <g id="act-receive-ref" transform="translate(445, 856)">
    <rect x="0" y="0" width="230" height="38" rx="6" fill="#D4EDDA" stroke="#28A745" stroke-width="1.2" />
    <text x="115" y="15" text-anchor="middle" fill="#155724" font-size="10" font-weight="700">Receive Reference Number</text>
    <text x="115" y="28" text-anchor="middle" fill="#155724" font-size="8.5">Reference number appears through student view</text>
  </g>

  <!-- ===================================================================== -->
  <!-- RIGHT BRANCH: CHECK REQUEST STATUS                                    -->
  <!-- ===================================================================== -->
  <!-- Check Request Status Box -->
  <g id="act-check-status" transform="translate(745, 446)">
    <rect x="0" y="0" width="185" height="40" rx="6" fill="#DCEBFC" stroke="#5B9BD5" stroke-width="1.2" />
    <text x="92" y="15" text-anchor="middle" fill="#0F172A" font-size="9.5" font-weight="700">Check Request Status</text>
    <text x="92" y="27" text-anchor="middle" fill="#334155" font-size="7.8">View reference number, notifications, status,</text>
    <text x="92" y="36" text-anchor="middle" fill="#334155" font-size="7.8">remarks, and claim status</text>
  </g>

  <!-- Decision 3: Request Status? -->
  <g id="dec-status" transform="translate(837, 536)">
    <polygon points="0,-21 44,0 0,21 -44,0" fill="#EADDF5" stroke="#9B59B6" stroke-width="1.2" />
    <text x="0" y="-3" text-anchor="middle" fill="#4A148C" font-size="9" font-weight="700">Request</text>
    <text x="0" y="9" text-anchor="middle" fill="#4A148C" font-size="9" font-weight="700">status?</text>
  </g>

  <!-- Status Outcome 1: Pending / Processing (Yellow Box) -->
  <g id="act-pending" transform="translate(725, 594)">
    <rect x="0" y="0" width="105" height="40" rx="5" fill="#FFF2CC" stroke="#D6B656" stroke-width="1.2" />
    <text x="52" y="15" text-anchor="middle" fill="#7F6000" font-size="8.8" font-weight="700">Pending / Evaluating</text>
    <text x="52" y="27" text-anchor="middle" fill="#7F6000" font-size="7.5">Wait for notification and</text>
    <text x="52" y="36" text-anchor="middle" fill="#7F6000" font-size="7.5">automated score</text>
  </g>

  <!-- Status Outcome 2: Rejected / Needs Revision (Red Box) -->
  <g id="act-rejected" transform="translate(840, 594)">
    <rect x="0" y="0" width="112" height="40" rx="5" fill="#F8D7DA" stroke="#DC3545" stroke-width="1.2" />
    <text x="56" y="15" text-anchor="middle" fill="#721C24" font-size="8.6" font-weight="700">Rejected / Locked</text>
    <text x="56" y="27" text-anchor="middle" fill="#721C24" font-size="7.4">Read remarks &amp; contact</text>
    <text x="56" y="36" text-anchor="middle" fill="#721C24" font-size="7.4">faculty / re-attempt</text>
  </g>

  <!-- Status Outcome 3: Approved / Ready to Claim (Green Box) -->
  <g id="act-approved" transform="translate(745, 655)">
    <rect x="0" y="0" width="185" height="40" rx="6" fill="#D4EDDA" stroke="#28A745" stroke-width="1.2" />
    <text x="92" y="15" text-anchor="middle" fill="#155724" font-size="9.5" font-weight="700">Approved / Confirmed</text>
    <text x="92" y="27" text-anchor="middle" fill="#155724" font-size="8">Follow release, download rubric score breakdown,</text>
    <text x="92" y="36" text-anchor="middle" fill="#155724" font-size="8">or claim evaluation rating sheet</text>
  </g>

  <!-- ===================================================================== -->
  <!-- BOTTOM SECTION: LOG OUT & FINAL BULLSEYE NODE                         -->
  <!-- ===================================================================== -->
  <!-- Log out / End Session -->
  <g id="act-logout" transform="translate(445, 920)">
    <rect x="0" y="0" width="230" height="36" rx="6" fill="#DCEBFC" stroke="#5B9BD5" stroke-width="1.2" />
    <text x="115" y="22" text-anchor="middle" fill="#0F172A" font-size="10.5" font-weight="700">Log out / End Session</text>
  </g>

  <!-- Activity Final Node (Bullseye Circle) -->
  <g id="final-node" transform="translate(560, 982)">
    <circle cx="0" cy="0" r="11" fill="#FFFFFF" stroke="#000000" stroke-width="2" />
    <circle cx="0" cy="0" r="6" fill="#000000" />
  </g>

  <!-- ===================================================================== -->
  <!-- LEFT SIDE FOLDED DOG-EAR PAPER NOTES                                  -->
  <!-- ===================================================================== -->
  <!-- Note 1: Student side ERD tables referenced -->
  <g id="note-erd" transform="translate(195, 650)">
    <!-- Dog-ear card: width = 180, height = 75 -->
    <path d="M 0,0 L 165,0 L 180,15 L 180,75 L 0,75 Z" fill="#F8FAFC" stroke="#94A3B8" stroke-width="1" />
    <path d="M 165,0 L 165,15 L 180,15 Z" fill="#E2E8F0" stroke="#94A3B8" stroke-width="1" />
    <text x="10" y="16" fill="#1E293B" font-size="8.5" font-weight="700">Student side ERD tables referenced:</text>
    <text x="10" y="29" fill="#475569" font-size="7.6">users, requests, notifications, user_signatures,</text>
    <text x="10" y="40" fill="#475569" font-size="7.6">user_secondary_emails, user_verification_code_emails,</text>
    <text x="10" y="51" fill="#475569" font-size="7.6">encrypted_file, and request module tables</text>
    <text x="10" y="64" fill="#64748B" font-size="7.2" font-style="italic">(exams, submissions, checks, rubrics, scores)</text>
  </g>

  <!-- Note 2: Scope note -->
  <g id="note-scope" transform="translate(195, 742)">
    <!-- Dog-ear card: width = 180, height = 62 -->
    <path d="M 0,0 L 165,0 L 180,15 L 180,62 L 0,62 Z" fill="#F8FAFC" stroke="#94A3B8" stroke-width="1" />
    <path d="M 165,0 L 165,15 L 180,15 Z" fill="#E2E8F0" stroke="#94A3B8" stroke-width="1" />
    <text x="10" y="16" fill="#1E293B" font-size="8.5" font-weight="700">Scope note:</text>
    <text x="10" y="29" fill="#475569" font-size="7.6">This diagram intentionally excludes faculty/admin-side</text>
    <text x="10" y="40" fill="#475569" font-size="7.6">evaluation activities. It shows only what the student does</text>
    <text x="10" y="51" fill="#475569" font-size="7.6">and receives.</text>
  </g>

  <!-- ===================================================================== -->
  <!-- CONNECTORS & FLOW ARROWS                                              -->
  <!-- ===================================================================== -->

  <!-- Initial Node -> Open Portal -->
  <path d="M 560 125 L 560 136" fill="none" stroke="#334155" stroke-width="1.2" marker-end="url(#arr)" />

  <!-- Open Portal -> Log in -->
  <path d="M 560 176 L 560 196" fill="none" stroke="#334155" stroke-width="1.2" marker-end="url(#arr)" />

  <!-- Log in -> Decision 1 -->
  <path d="M 560 236 L 560 253" fill="none" stroke="#334155" stroke-width="1.2" marker-end="url(#arr)" />

  <!-- Decision 1 -> No (Verify Account) -->
  <path d="M 516 274 L 440 274" fill="none" stroke="#334155" stroke-width="1.2" marker-end="url(#arr)" />
  <text x="478" y="270" text-anchor="middle" fill="#334155" font-size="8">No</text>

  <!-- Verify Account -> Log in (Loopback) -->
  <path d="M 367 255 L 367 216 L 445 216" fill="none" stroke="#334155" stroke-width="1.2" marker-end="url(#arr)" />

  <!-- Decision 1 -> Yes (Open Dashboard) -->
  <path d="M 560 295 L 560 324" fill="none" stroke="#334155" stroke-width="1.2" marker-end="url(#arr)" />
  <text x="568" y="311" fill="#334155" font-size="8">Yes</text>

  <!-- Open Dashboard -> Decision 2 -->
  <path d="M 560 366 L 560 378" fill="none" stroke="#334155" stroke-width="1.2" marker-end="url(#arr)" />

  <!-- Decision 2 -> Manage Account (Left Branch) -->
  <path d="M 502 400 L 277 400 L 277 446" fill="none" stroke="#334155" stroke-width="1.2" marker-end="url(#arr)" />
  <text x="375" y="395" text-anchor="middle" fill="#334155" font-size="8">Manage account</text>

  <!-- Manage Account -> Account Data Updated -->
  <path d="M 277 486 L 277 508" fill="none" stroke="#334155" stroke-width="1.2" marker-end="url(#arr)" />

  <!-- Account Data Updated -> Return to Dashboard (Loopback) -->
  <path d="M 195 526 L 175 526 L 175 338 L 435 338" fill="none" stroke="#334155" stroke-width="1.2" marker-end="url(#arr)" />
  <text x="228" y="333" text-anchor="middle" fill="#334155" font-size="7.5">Return to dashboard</text>

  <!-- Decision 2 -> Check Status (Right Branch) -->
  <path d="M 618 400 L 837 400 L 837 446" fill="none" stroke="#334155" stroke-width="1.2" marker-end="url(#arr)" />
  <text x="735" y="395" text-anchor="middle" fill="#334155" font-size="8">Check status</text>

  <!-- Check Status -> Decision 3 -->
  <path d="M 837 486 L 837 515" fill="none" stroke="#334155" stroke-width="1.2" marker-end="url(#arr)" />

  <!-- Decision 2 -> Submit Request (Center Branch) -->
  <path d="M 560 422 L 560 458" fill="none" stroke="#334155" stroke-width="1.2" marker-end="url(#arr)" />
  <text x="560" y="442" text-anchor="middle" fill="#334155" font-size="8">Submit request</text>

  <!-- Select Type -> 4 Skill Area Cards -->
  <path d="M 560 496 L 560 514" fill="none" stroke="#334155" stroke-width="1.2" />
  <path d="M 415 514 L 697 514" fill="none" stroke="#334155" stroke-width="1.2" />
  <path d="M 415 514 L 415 528" fill="none" stroke="#334155" stroke-width="1.2" marker-end="url(#arr)" />
  <path d="M 509 514 L 509 528" fill="none" stroke="#334155" stroke-width="1.2" marker-end="url(#arr)" />
  <path d="M 603 514 L 603 528" fill="none" stroke="#334155" stroke-width="1.2" marker-end="url(#arr)" />
  <path d="M 697 514 L 697 528" fill="none" stroke="#334155" stroke-width="1.2" marker-end="url(#arr)" />

  <!-- Labels above cards -->
  <text x="415" y="510" text-anchor="middle" fill="#475569" font-size="7.4">Word</text>
  <text x="509" y="510" text-anchor="middle" fill="#475569" font-size="7.4">Spreadsheet</text>
  <text x="603" y="510" text-anchor="middle" fill="#475569" font-size="7.4">Programming</text>
  <text x="697" y="510" text-anchor="middle" fill="#475569" font-size="7.4">Database</text>

  <!-- Connectors between stacked cards -->
  <path d="M 415 564 L 415 569" stroke="#334155" stroke-width="1" />
  <path d="M 509 564 L 509 569" stroke="#334155" stroke-width="1" />
  <path d="M 603 564 L 603 569" stroke="#334155" stroke-width="1" />
  <path d="M 697 564 L 697 569" stroke="#334155" stroke-width="1" />

  <!-- Fill Out Details -> Attach Required Files -->
  <path d="M 560 662 L 560 680" fill="none" stroke="#334155" stroke-width="1.2" marker-end="url(#arr)" />

  <!-- Attach Required Files -> Review and Submit Request -->
  <path d="M 560 720 L 560 738" fill="none" stroke="#334155" stroke-width="1.2" marker-end="url(#arr)" />

  <!-- Review and Submit Request -> Request Record Created -->
  <path d="M 560 776 L 560 796" fill="none" stroke="#334155" stroke-width="1.2" marker-end="url(#arr)" />

  <!-- Request Record Created -> Receive Reference Number -->
  <path d="M 560 836 L 560 856" fill="none" stroke="#334155" stroke-width="1.2" marker-end="url(#arr)" />

  <!-- Dashed Line from Record Created to Right-side Status Tracking -->
  <path d="M 675 816 L 945 816 L 945 466 L 930 466" fill="none" stroke="#94A3B8" stroke-width="1" stroke-dasharray="3,3" marker-end="url(#arr-gray)" />
  <text x="955" y="660" text-anchor="middle" fill="#475569" font-size="7.5" transform="rotate(90, 955, 660)">Track request</text>

  <!-- Decision 3 -> Outcomes -->
  <!-- Decision 3 -> Pending -->
  <path d="M 793 536 L 777 536 L 777 594" fill="none" stroke="#334155" stroke-width="1.2" marker-end="url(#arr)" />
  <text x="793" y="550" fill="#334155" font-size="7.5">Pending</text>

  <!-- Pending -> Check again loopback -->
  <path d="M 777 594 L 777 508 L 810 508 L 810 486" fill="none" stroke="#334155" stroke-width="1.2" marker-end="url(#arr)" />
  <rect x="735" y="502" width="50" height="14" rx="2" fill="#FFFFFF" />
  <text x="760" y="512" text-anchor="middle" fill="#334155" font-size="7.2">Check again</text>

  <!-- Decision 3 -> Rejected -->
  <path d="M 881 536 L 896 536 L 896 594" fill="none" stroke="#334155" stroke-width="1.2" marker-end="url(#arr)" />
  <text x="886" y="550" fill="#334155" font-size="7.5">Rejected</text>

  <!-- Decision 3 -> Approved / Ready to Claim -->
  <path d="M 777 634 L 777 646 L 837 646 L 837 655" fill="none" stroke="#334155" stroke-width="1.2" marker-end="url(#arr)" />
  <path d="M 896 634 L 896 646 L 837 646" fill="none" stroke="#334155" stroke-width="1.2" />

  <!-- Receive Reference Number -> Log out / End Session -->
  <path d="M 560 894 L 560 920" fill="none" stroke="#334155" stroke-width="1.2" marker-end="url(#arr)" />

  <!-- Approved / Confirmed -> Log out / End Session -->
  <path d="M 837 695 L 837 938 L 675 938" fill="none" stroke="#334155" stroke-width="1.2" marker-end="url(#arr)" />

  <!-- Rejected / Locked -> Resubmit / Fill Details loopback -->
  <path d="M 896 634 L 896 642 L 675 642" fill="none" stroke="#334155" stroke-width="1" stroke-dasharray="2,2" marker-end="url(#arr)" />
  <rect x="735" y="636" width="60" height="13" rx="2" fill="#FFFFFF" />
  <text x="765" y="645" text-anchor="middle" fill="#334155" font-size="7.2">Re-use / re-submit</text>

  <!-- Far Left Line (No other action -> Log out) -->
  <path d="M 195 526 L 170 526 L 170 938 L 445 938" fill="none" stroke="#334155" stroke-width="1.2" marker-end="url(#arr)" />
  <rect x="148" y="580" width="45" height="24" rx="2" fill="#FFFFFF" />
  <text x="170" y="591" text-anchor="middle" fill="#334155" font-size="7.4">No other</text>
  <text x="170" y="601" text-anchor="middle" fill="#334155" font-size="7.4">action</text>

  <!-- Log out -> Final Bullseye Node -->
  <path d="M 560 956 L 560 971" fill="none" stroke="#334155" stroke-width="1.4" marker-end="url(#arr)" />

  <!-- ===================================================================== -->
  <!-- BOTTOM FIGURE CAPTION (ACADEMIC MANUSCRIPT STYLE)                     -->
  <!-- ===================================================================== -->
  <text x="560" y="1120" text-anchor="middle" fill="#000000" font-size="17" font-weight="700" font-style="italic">Figure 5. Activity Diagram- Student</text>
</svg>'''

def main():
    workspace = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
    svg_student_path = os.path.join(workspace, "saras-activity-diagram-student.svg")
    png_student_path = os.path.join(workspace, "saras-activity-diagram-student.png")
    svg_user_path = os.path.join(workspace, "saras-activity-diagram-user.svg")
    png_user_path = os.path.join(workspace, "saras-activity-diagram-user.png")
    svg_main_path = os.path.join(workspace, "saras-activity-diagram.svg")
    png_main_path = os.path.join(workspace, "saras-activity-diagram.png")
    viewer_student_html = os.path.join(workspace, "saras-student-activity-viewer.html")
    viewer_user_html = os.path.join(workspace, "saras-user-activity-viewer.html")
    temp_html = os.path.join(workspace, "render_user_activity.html")
    artifact_dir = r"C:\Users\gabri\.gemini\antigravity\brain\019730a2-c3cd-4276-9cd4-dc91b104680a"

    # 1. Save SVG files
    for svg_path in [svg_student_path, svg_user_path, svg_main_path]:
        with open(svg_path, "w", encoding="utf-8") as f:
            f.write(SVG_CONTENT)
    print(f"[OK] Saved SVG: {svg_student_path} ({len(SVG_CONTENT)} bytes)")

    # 2. Write HTML wrapper for Chrome headless rendering
    html_render = f'''<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    * {{ box-sizing: border-box; margin: 0; padding: 0; }}
    body {{
      background-color: #FFFFFF;
      width: 1120px;
      height: 1170px;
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
        f"--screenshot={png_student_path}",
        "--window-size=1120,1170",
        "--force-device-scale-factor=2.0",  # High-density 300 DPI equivalent
        f"file:///{os.path.abspath(temp_html)}"
    ]
    res = subprocess.run(cmd, capture_output=True, text=True)

    if os.path.exists(png_student_path):
        size_kb = os.path.getsize(png_student_path) / 1024
        print(f"[SUCCESS] Rendered Student PNG: {png_student_path} ({size_kb:.1f} KB)")
        shutil.copy2(png_student_path, png_user_path)
        shutil.copy2(png_student_path, png_main_path)
        print(f"[SUCCESS] Synced PNG to user and main targets")
        if os.path.exists(artifact_dir):
            for fname in ["saras-activity-diagram-student.png", "saras-activity-diagram-user.png", "saras-activity-diagram.png"]:
                shutil.copy2(png_student_path, os.path.join(artifact_dir, fname))
            for fname in ["saras-activity-diagram-student.svg", "saras-activity-diagram-user.svg", "saras-activity-diagram.svg"]:
                shutil.copy2(svg_student_path, os.path.join(artifact_dir, fname))
            print(f"[SUCCESS] Copied to brain artifacts: {artifact_dir}")
    else:
        print("[ERROR] PNG rendering failed:", res.stderr)

    # 4. Interactive HTML Viewer
    interactive_viewer = f'''<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>SARAS Activity Diagram - Student — Research Paper Visualizer</title>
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
      padding: 10px 20px;
      border-radius: 8px;
      box-shadow: 0 2px 8px rgba(0,0,0,0.1);
      margin-bottom: 20px;
      display: flex;
      gap: 12px;
      align-items: center;
    }}
    .btn {{
      background: #2563EB;
      color: #FFFFFF;
      text-decoration: none;
      padding: 8px 16px;
      border-radius: 6px;
      font-size: 13px;
      font-weight: 600;
    }}
    .btn-secondary {{
      background: #64748B;
    }}
    .canvas-card {{
      background: #FFFFFF;
      padding: 24px;
      border-radius: 12px;
      box-shadow: 0 4px 20px rgba(0,0,0,0.08);
      max-width: 1000px;
      width: 100%;
    }}
    svg {{
      width: 100%;
      height: auto;
      display: block;
    }}
  </style>
</head>
<body>
  <div class="toolbar">
    <span style="font-weight: 700; color: #0F172A;">Figure 5. Activity Diagram- Student (SARAS Research Paper)</span>
    <a href="./saras-activity-diagram-student.png" download="Figure_5_Activity_Diagram_Student.png" class="btn">Download 300 DPI PNG</a>
    <a href="./saras-activity-diagram-student.svg" download="Figure_5_Activity_Diagram_Student.svg" class="btn btn-secondary">Download SVG</a>
  </div>
  <div class="canvas-card">
    {SVG_CONTENT}
  </div>
</body>
</html>'''
    with open(viewer_student_html, "w", encoding="utf-8") as f:
        f.write(interactive_viewer)
    with open(viewer_user_html, "w", encoding="utf-8") as f:
        f.write(interactive_viewer)
    print(f"[OK] Saved interactive viewer: {viewer_student_html}")

if __name__ == "__main__":
    main()

