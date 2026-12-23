#!/usr/bin/env python3
"""
Generate publication-ready SARAS System Architecture Figure (SVG + PNG).
Matches the exact visual composition, iconographic styling, and flowchart
topology requested by the user for an academic research paper.
"""

import os
import subprocess
import shutil

SVG_DATA = '''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1200" width="100%" height="100%" style="background-color: #FFFFFF; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
  <defs>
    <!-- Filter for soft drop shadow on cards and icons -->
    <filter id="shadow" x="-15%" y="-15%" width="130%" height="130%">
      <feDropShadow dx="0" dy="4" stdDeviation="5" flood-color="#0F172A" flood-opacity="0.10" />
    </filter>

    <!-- Arrow markers -->
    <marker id="arrow" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
      <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#000000" />
    </marker>
    <marker id="arrow-green" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
      <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#16A34A" />
    </marker>
    <marker id="arrow-red" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
      <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#DC2626" />
    </marker>

    <!-- Gradients -->
    <linearGradient id="dbGrad" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#38BDF8" />
      <stop offset="50%" stop-color="#0284C7" />
      <stop offset="100%" stop-color="#0369A1" />
    </linearGradient>
    <linearGradient id="dbTop" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#BAE6FD" />
      <stop offset="100%" stop-color="#38BDF8" />
    </linearGradient>
    <linearGradient id="triEngineGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0F172A" />
      <stop offset="100%" stop-color="#1E293B" />
    </linearGradient>
  </defs>

  <!-- ===================================================================== -->
  <!-- 1. SECTION TITLE (Exact match to academic research paper style)        -->
  <!-- ===================================================================== -->
  <text x="60" y="65" fill="#000000" font-size="30" font-weight="800" letter-spacing="-0.5">2.3 System Architecture</text>
  <text x="60" y="90" fill="#475569" font-size="13" font-weight="500">Skill-Based Automated Revalida Assessment System (SARAS) — Saint Michael College of Caraga (SMCC CCIS)</text>

  <!-- ===================================================================== -->
  <!-- STAGE 1: BSIT STUDENT / EXAMINEE                                      -->
  <!-- ===================================================================== -->
  <g transform="translate(110, 185)">
    <!-- Outer halo circle -->
    <circle cx="0" cy="0" r="46" fill="#F0F4F8" stroke="#CBD5E1" stroke-width="1.5" filter="url(#shadow)" />
    <!-- User avatar circle -->
    <circle cx="0" cy="0" r="38" fill="#E2E8F0" />
    <!-- Head -->
    <circle cx="0" cy="-10" r="14" fill="#334155" />
    <!-- Graduation Cap -->
    <path d="M -22 -18 L 0 -26 L 22 -18 L 0 -10 Z" fill="#1E3A8A" />
    <polygon points="0,-26 4,-24 4,-16 0,-14" fill="#F59E0B" />
    <!-- Torso -->
    <path d="M -24 24 C -24 6, 24 6, 24 24 Z" fill="#2563EB" />
    <!-- Tie / Collar -->
    <polygon points="-5,10 5,10 3,22 0,26 -3,22" fill="#FFFFFF" />
    <!-- Star achievement badge -->
    <circle cx="28" cy="-24" r="11" fill="#F59E0B" stroke="#FFFFFF" stroke-width="2" />
    <path d="M 28 -30 L 29.8 -26 L 34 -25.5 L 30.8 -22.5 L 31.8 -18.2 L 28 -20.5 L 24.2 -18.2 L 25.2 -22.5 L 22 -25.5 L 26.2 -26 Z" fill="#FFFFFF" />
    <!-- Labels -->
    <text x="0" y="68" text-anchor="middle" fill="#000000" font-size="11" font-weight="800" letter-spacing="0.2">STUDENT / PERSONNEL</text>
    <text x="0" y="82" text-anchor="middle" fill="#000000" font-size="11" font-weight="800" letter-spacing="0.2">USERS</text>
  </g>

  <!-- ARROW: Stage 1 -> Stage 2 -->
  <line x1="168" y1="185" x2="235" y2="185" stroke="#000000" stroke-width="3" marker-end="url(#arrow)" />

  <!-- ===================================================================== -->
  <!-- STAGE 2: UPLOAD ID & PRACTICAL FILES                                  -->
  <!-- ===================================================================== -->
  <g transform="translate(290, 185)">
    <!-- Cloud base -->
    <g filter="url(#shadow)">
      <path d="M -24 4 C -36 4, -40 -8, -30 -16 C -32 -32, -14 -40, 0 -34 C 10 -44, 30 -38, 34 -22 C 44 -20, 46 -4, 36 4 Z" fill="#38BDF8" />
    </g>
    <!-- ID Card / File document inside cloud -->
    <rect x="-24" y="-8" width="48" height="34" rx="4" fill="#FFFFFF" stroke="#0284C7" stroke-width="2" />
    <!-- Card header -->
    <rect x="-20" y="-4" width="14" height="14" rx="2" fill="#BAE6FD" />
    <circle cx="-13" cy="1" r="4" fill="#0369A1" />
    <path d="M -18 9 C -18 5, -8 5, -8 9 Z" fill="#0369A1" />
    <!-- Card lines / text -->
    <line x1="-2" y1="-2" x2="18" y2="-2" stroke="#0284C7" stroke-width="2" stroke-linecap="round" />
    <line x1="-2" y1="4" x2="18" y2="4" stroke="#94A3B8" stroke-width="1.8" stroke-linecap="round" />
    <line x1="-20" y1="18" x2="18" y2="18" stroke="#0284C7" stroke-width="2" stroke-linecap="round" />
    <!-- Labels -->
    <text x="0" y="68" text-anchor="middle" fill="#000000" font-size="11" font-weight="800" letter-spacing="0.2">UPLOAD ID &amp;</text>
    <text x="0" y="82" text-anchor="middle" fill="#000000" font-size="11" font-weight="800" letter-spacing="0.2">PRACTICAL FILES</text>
  </g>

  <!-- ARROW: Stage 2 -> Stage 3 -->
  <line x1="348" y1="185" x2="415" y2="185" stroke="#000000" stroke-width="3" marker-end="url(#arrow)" />

  <!-- ===================================================================== -->
  <!-- STAGE 3: SERVICE / DOMAIN SELECTION                                   -->
  <!-- ===================================================================== -->
  <g transform="translate(470, 185)">
    <!-- Circular background -->
    <circle cx="0" cy="0" r="44" fill="#6366F1" filter="url(#shadow)" />
    <!-- Kiosk / Terminal machine -->
    <rect x="-6" y="-30" width="28" height="52" rx="4" fill="#0284C7" stroke="#FFFFFF" stroke-width="1.5" />
    <!-- Screen -->
    <rect x="-2" y="-25" width="20" height="24" rx="2" fill="#E0F2FE" />
    <line x1="2" y1="-18" x2="14" y2="-18" stroke="#0284C7" stroke-width="2" />
    <line x1="2" y1="-12" x2="10" y2="-12" stroke="#38BDF8" stroke-width="1.5" />
    <!-- Stand -->
    <rect x="0" y="22" width="16" height="6" fill="#0369A1" />
    <!-- Person standing using terminal -->
    <!-- Head -->
    <circle cx="-20" cy="-16" r="7" fill="#FDE047" stroke="#1E293B" stroke-width="1" />
    <!-- Torso -->
    <path d="M -24 -8 L -14 -8 L -12 12 L -26 12 Z" fill="#F97316" />
    <!-- Arm reaching to terminal -->
    <path d="M -14 -4 L -2 -12" stroke="#FDE047" stroke-width="2.5" stroke-linecap="round" />
    <!-- Legs -->
    <line x1="-22" y1="12" x2="-22" y2="28" stroke="#1E293B" stroke-width="3" stroke-linecap="round" />
    <line x1="-16" y1="12" x2="-14" y2="28" stroke="#1E293B" stroke-width="3" stroke-linecap="round" />
    <!-- Labels -->
    <text x="0" y="68" text-anchor="middle" fill="#000000" font-size="11" font-weight="800" letter-spacing="0.2">SERVICE / DOMAIN</text>
    <text x="0" y="82" text-anchor="middle" fill="#000000" font-size="11" font-weight="800" letter-spacing="0.2">SELECTION</text>
  </g>

  <!-- ARROW: Stage 3 -> Stage 4 -->
  <line x1="528" y1="185" x2="595" y2="185" stroke="#000000" stroke-width="3" marker-end="url(#arrow)" />

  <!-- ===================================================================== -->
  <!-- STAGE 4: FILL UP REVALIDA REQUEST FORM                                -->
  <!-- ===================================================================== -->
  <g transform="translate(650, 185)">
    <!-- Clipboard / Form -->
    <g filter="url(#shadow)">
      <rect x="-26" y="-36" width="46" height="62" rx="5" fill="#0284C7" />
      <rect x="-22" y="-32" width="38" height="54" rx="3" fill="#0EA5E9" />
      <!-- Top header text 'FORM' -->
      <rect x="-18" y="-28" width="30" height="12" rx="2" fill="#0284C7" />
      <text x="-3" y="-19" text-anchor="middle" fill="#FDE047" font-size="7.5" font-weight="800">FORM</text>
      <!-- Form lines -->
      <line x1="-16" y1="-8" x2="8" y2="-8" stroke="#FFFFFF" stroke-width="2.5" stroke-linecap="round" />
      <line x1="-16" y1="0" x2="6" y2="0" stroke="#FFFFFF" stroke-width="2.5" stroke-linecap="round" />
      <line x1="-16" y1="8" x2="0" y2="8" stroke="#FFFFFF" stroke-width="2.5" stroke-linecap="round" />
      <!-- Pencil on top right -->
      <g transform="translate(18, -26) rotate(35)">
        <polygon points="-4,-14 4,-14 4,14 -4,14" fill="#F59E0B" />
        <polygon points="-4,14 4,14 0,22" fill="#FDE047" />
        <polygon points="-1.5,19 1.5,19 0,22" fill="#1E293B" />
        <rect x="-4" y="-18" width="8" height="4" fill="#F43F5E" />
      </g>
    </g>
    <!-- Labels -->
    <text x="0" y="68" text-anchor="middle" fill="#000000" font-size="11" font-weight="800" letter-spacing="0.2">FILL UP REVALIDA</text>
    <text x="0" y="82" text-anchor="middle" fill="#000000" font-size="11" font-weight="800" letter-spacing="0.2">REQUEST FORM</text>
  </g>

  <!-- ARROW: Stage 4 -> Stage 5 -->
  <line x1="708" y1="185" x2="775" y2="185" stroke="#000000" stroke-width="3" marker-end="url(#arrow)" />

  <!-- ===================================================================== -->
  <!-- STAGE 5: TRI-ENGINE AUTOMATED ASSESSMENT                              -->
  <!-- ===================================================================== -->
  <g transform="translate(830, 185)">
    <!-- High-tech processor / engine station badge -->
    <g filter="url(#shadow)">
      <rect x="-38" y="-35" width="76" height="64" rx="8" fill="url(#triEngineGrad)" stroke="#38BDF8" stroke-width="1.8" />
      
      <!-- Top banner: CPU pins -->
      <line x1="-22" y1="-37" x2="-22" y2="-35" stroke="#38BDF8" stroke-width="2" />
      <line x1="-7" y1="-37" x2="-7" y2="-35" stroke="#38BDF8" stroke-width="2" />
      <line x1="8" y1="-37" x2="8" y2="-35" stroke="#38BDF8" stroke-width="2" />
      <line x1="23" y1="-37" x2="23" y2="-35" stroke="#38BDF8" stroke-width="2" />

      <!-- Tri-Engine inner icons -->
      <!-- 1. AST Parser Gear -->
      <circle cx="-19" cy="-14" r="7.5" fill="#16A34A" />
      <text x="-19" y="-10" text-anchor="middle" fill="#FFFFFF" font-size="8.5" font-weight="800">P</text>
      <!-- 2. Judge0 Sandbox -->
      <rect x="-6.5" y="-21" width="13" height="15" rx="2" fill="#D97706" />
      <text x="0" y="-10" text-anchor="middle" fill="#FFFFFF" font-size="8.5" font-weight="800">&gt;_</text>
      <!-- 3. Ollama LLM Brain -->
      <circle cx="19" cy="-14" r="7.5" fill="#9333EA" />
      <text x="19" y="-10" text-anchor="middle" fill="#FFFFFF" font-size="8.5" font-weight="800">AI</text>

      <!-- Wave / Telemetry output line -->
      <rect x="-30" y="8" width="60" height="13" rx="3" fill="#0F172A" stroke="#0284C7" stroke-width="0.8" />
      <polyline points="-26,14 -18,11 -11,17 -3,12 5,16 12,11 20,15 26,13" fill="none" stroke="#22C55E" stroke-width="1.5" />
    </g>
    <!-- Labels -->
    <text x="0" y="68" text-anchor="middle" fill="#000000" font-size="11" font-weight="800" letter-spacing="0.2">TRI-ENGINE AUTOMATED</text>
    <text x="0" y="82" text-anchor="middle" fill="#64748B" font-size="9.5" font-weight="600">ASSESSMENT (PROVISIONAL)</text>
  </g>

  <!-- ARROW: Stage 5 -> Faculty / Admin Approval (Smooth corner down to header) -->
  <path d="M 885 185 L 1100 185 L 1100 200" fill="none" stroke="#000000" stroke-width="3" marker-end="url(#arrow)" />

  <!-- ===================================================================== -->
  <!-- STAGE 6: FACULTY / ADMIN APPROVAL DECISION GATE                       -->
  <!-- ===================================================================== -->
  <!-- Title -->
  <text x="1100" y="218" text-anchor="middle" fill="#000000" font-size="12" font-weight="800" letter-spacing="0.3">ADMIN APPROVAL</text>

  <!-- Decision Branches -->
  <!-- Left diagonal branch to Approved -->
  <line x1="1070" y1="225" x2="1010" y2="250" stroke="#000000" stroke-width="2" />
  <text x="1010" y="266" text-anchor="middle" fill="#000000" font-size="10.5" font-weight="800">APPROVED</text>

  <!-- Right diagonal branch to Rejected -->
  <line x1="1130" y1="225" x2="1190" y2="250" stroke="#000000" stroke-width="2" />
  <text x="1190" y="266" text-anchor="middle" fill="#000000" font-size="10.5" font-weight="800">REJECTED</text>

  <!-- Arrow down from Rejected to Notify User -->
  <line x1="1190" y1="275" x2="1190" y2="305" stroke="#000000" stroke-width="3" marker-end="url(#arrow)" />
  <text x="1190" y="325" text-anchor="middle" fill="#000000" font-size="10" font-weight="800">NOTIFY USER</text>
  <text x="1190" y="338" text-anchor="middle" fill="#64748B" font-size="9" font-weight="600">(CORRECTION REQ.)</text>

  <!-- Arrow down from Approved to Submit/Record Request -->
  <path d="M 1010 275 L 1010 330" fill="none" stroke="#000000" stroke-width="3" />
  <text x="1010" y="350" text-anchor="middle" fill="#000000" font-size="11" font-weight="800">SUBMIT/RECORD</text>
  <text x="1010" y="364" text-anchor="middle" fill="#000000" font-size="11" font-weight="800">REQUEST</text>

  <!-- FLOW SPLIT FROM SUBMIT/RECORD: -->
  <!-- Branch 1: Large path turning Right to DATABASE (passing well below Notify User) -->
  <path d="M 1010 375 L 1010 425 L 1315 425" fill="none" stroke="#000000" stroke-width="4" marker-end="url(#arrow)" />

  <!-- Branch 2: Arrow continuing straight down to LAPTOP (Track Request Status) -->
  <line x1="1010" y1="375" x2="1010" y2="480" stroke="#000000" stroke-width="3" marker-end="url(#arrow)" />

  <!-- ===================================================================== -->
  <!-- STAGE 7: DATABASE                                                     -->
  <!-- ===================================================================== -->
  <g transform="translate(1410, 425)">
    <!-- Circular container halo -->
    <circle cx="0" cy="0" r="54" fill="#F0F9FF" filter="url(#shadow)" />
    
    <!-- 3D Cylindrical database stack -->
    <g transform="translate(-26, -32)">
      <!-- Disk 1 (Top) -->
      <g>
        <path d="M 0 10 L 0 22 C 0 30, 52 30, 52 22 L 52 10 Z" fill="url(#dbGrad)" />
        <ellipse cx="26" cy="10" rx="26" ry="10" fill="url(#dbTop)" stroke="#0284C7" stroke-width="1.5" />
      </g>
      <!-- Disk 2 (Middle) -->
      <g transform="translate(0, 16)">
        <path d="M 0 10 L 0 22 C 0 30, 52 30, 52 22 L 52 10 Z" fill="url(#dbGrad)" />
        <ellipse cx="26" cy="10" rx="26" ry="10" fill="url(#dbTop)" stroke="#0284C7" stroke-width="1.5" />
      </g>
      <!-- Disk 3 (Bottom) -->
      <g transform="translate(0, 32)">
        <path d="M 0 10 L 0 22 C 0 30, 52 30, 52 22 L 52 10 Z" fill="url(#dbGrad)" />
        <ellipse cx="26" cy="10" rx="26" ry="10" fill="url(#dbTop)" stroke="#0284C7" stroke-width="1.5" />
      </g>
    </g>
    <!-- Label -->
    <text x="0" y="74" text-anchor="middle" fill="#000000" font-size="12" font-weight="800" letter-spacing="0.3">DATABASE</text>
    <text x="0" y="88" text-anchor="middle" fill="#64748B" font-size="9.5" font-weight="600">(MYSQL 8.0 &amp; FILES)</text>
  </g>

  <!-- ARROW: Database down to Email Notification -->
  <line x1="1410" y1="525" x2="1410" y2="615" stroke="#000000" stroke-width="3" marker-end="url(#arrow)" />

  <!-- ===================================================================== -->
  <!-- STAGE 8: EMAIL NOTIFICATION                                           -->
  <!-- ===================================================================== -->
  <g transform="translate(1410, 685)">
    <!-- Envelope -->
    <g filter="url(#shadow)">
      <!-- Body -->
      <rect x="-44" y="-26" width="88" height="54" rx="4" fill="#F59E0B" stroke="#000000" stroke-width="2" />
      <!-- Bottom fold triangles -->
      <path d="M -44 28 L 0 -2 L 44 28" fill="none" stroke="#000000" stroke-width="2" />
      <path d="M -44 -26 L 0 10 L 44 -26" fill="#FDE047" stroke="#000000" stroke-width="2" />
    </g>
    <!-- Notification Bell Badge (Red) on top-right -->
    <g transform="translate(34, -24)" filter="url(#shadow)">
      <circle cx="0" cy="0" r="17" fill="#EF4444" stroke="#FFFFFF" stroke-width="2" />
      <!-- Bell icon -->
      <path d="M -7 7 L 7 7 C 7 7, 5.5 3.5, 5.5 -1 C 5.5 -7, -5.5 -7, -5.5 -1 C -5.5 3.5, -7 7, -7 7 Z" fill="#FFFFFF" />
      <circle cx="0" cy="10" r="2.5" fill="#FFFFFF" />
      <circle cx="0" cy="-7" r="1.8" fill="#FFFFFF" />
    </g>
    <!-- Labels -->
    <text x="0" y="56" text-anchor="middle" fill="#000000" font-size="11" font-weight="800" letter-spacing="0.2">SEND EMAIL NOTIFICATION</text>
    <text x="0" y="72" text-anchor="middle" fill="#475569" font-size="9.5" font-weight="700">( REQUEST READY TO CLAIM /</text>
    <text x="0" y="85" text-anchor="middle" fill="#475569" font-size="9.5" font-weight="700">RESULTS RELEASED )</text>
  </g>

  <!-- ===================================================================== -->
  <!-- STAGE 9: TRACK REQUEST STATUS (LAPTOP)                                -->
  <!-- ===================================================================== -->
  <g transform="translate(1010, 540)">
    <!-- Map Pin / Tracker badge above laptop -->
    <g transform="translate(0, -38)" filter="url(#shadow)">
      <circle cx="0" cy="0" r="16" fill="#0F172A" />
      <circle cx="0" cy="0" r="13" fill="#1E293B" stroke="#38BDF8" stroke-width="1.5" />
      <!-- Target reticle / radar pin -->
      <circle cx="0" cy="0" r="5" fill="#38BDF8" />
      <line x1="-10" y1="0" x2="10" y2="0" stroke="#38BDF8" stroke-width="1.2" />
      <line x1="0" y1="-10" x2="0" y2="10" stroke="#38BDF8" stroke-width="1.2" />
    </g>
    <!-- Laptop -->
    <g filter="url(#shadow)">
      <!-- Screen Lid -->
      <rect x="-36" y="-18" width="72" height="46" rx="3" fill="#1E293B" stroke="#000000" stroke-width="1.5" />
      <!-- Display screen -->
      <rect x="-31" y="-14" width="62" height="38" rx="2" fill="#0F172A" />
      <!-- Content on screen: Circuit / flow diagram -->
      <rect x="-24" y="-8" width="14" height="12" rx="2" fill="none" stroke="#38BDF8" stroke-width="1.2" />
      <line x1="-10" y1="-2" x2="8" y2="-2" stroke="#38BDF8" stroke-width="1.2" />
      <circle cx="16" cy="-2" r="5" fill="none" stroke="#FDE047" stroke-width="1.2" />
      <line x1="-24" y1="12" x2="18" y2="12" stroke="#22C55E" stroke-width="1.5" />
      <!-- Base keyboard -->
      <path d="M -44 30 L 44 30 L 38 35 L -38 35 Z" fill="#94A3B8" stroke="#000000" stroke-width="1.5" />
      <rect x="-10" y="31" width="20" height="2" fill="#475569" />
    </g>
    <!-- Label -->
    <text x="0" y="58" text-anchor="middle" fill="#000000" font-size="11" font-weight="800" letter-spacing="0.2">TRACK REQUEST STATUS</text>
    <text x="0" y="73" text-anchor="middle" fill="#64748B" font-size="10" font-weight="600">&amp; GRADING PIPELINE</text>
  </g>

  <!-- ARROW: Laptop down to Integrated Service Portal -->
  <line x1="1010" y1="625" x2="1010" y2="720" stroke="#000000" stroke-width="3" />
  <text x="985" y="670" text-anchor="end" fill="#000000" font-size="10.5" font-weight="800">DISPLAY STORED</text>
  <text x="985" y="684" text-anchor="end" fill="#000000" font-size="10.5" font-weight="800">REQUEST</text>

  <!-- Corner turn arrow into Integrated Service Portal -->
  <path d="M 1010 720 L 1010 755 L 890 755" fill="none" stroke="#000000" stroke-width="3" marker-end="url(#arrow)" />

  <!-- ===================================================================== -->
  <!-- STAGE 10: INTEGRATED SERVICE PORTAL                                   -->
  <!-- ===================================================================== -->
  <g transform="translate(805, 755)">
    <!-- Big desktop monitor -->
    <g filter="url(#shadow)">
      <rect x="-50" y="-34" width="100" height="66" rx="4" fill="#0F172A" stroke="#0284C7" stroke-width="1.5" />
      <!-- Monitor screen -->
      <rect x="-44" y="-28" width="88" height="54" rx="2" fill="#1E293B" />
      <!-- Graphs / Dashboard maps on screen -->
      <rect x="-38" y="-22" width="40" height="22" rx="2" fill="#0F172A" />
      <polyline points="-34,-10 -26,-18 -18,-12 -8,-20" fill="none" stroke="#38BDF8" stroke-width="1.5" />
      <rect x="8" y="-22" width="30" height="22" rx="2" fill="#0F172A" />
      <!-- Mini bar chart -->
      <rect x="12" y="-10" width="4" height="8" fill="#F59E0B" />
      <rect x="18" y="-16" width="4" height="14" fill="#22C55E" />
      <rect x="24" y="-12" width="4" height="10" fill="#38BDF8" />
      <rect x="30" y="-18" width="4" height="16" fill="#A855F7" />
      <!-- Lower data rows -->
      <line x1="-38" y1="8" x2="38" y2="8" stroke="#475569" stroke-width="1.5" />
      <line x1="-38" y1="16" x2="20" y2="16" stroke="#475569" stroke-width="1.5" />
      <!-- Monitor stand -->
      <rect x="-8" y="32" width="16" height="12" fill="#64748B" />
      <rect x="-24" y="44" width="48" height="4" rx="1" fill="#475569" />
    </g>
    <!-- Person standing beside monitor -->
    <g transform="translate(42, 10)">
      <circle cx="0" cy="-22" r="7" fill="#FDE047" stroke="#0F172A" stroke-width="1" />
      <path d="M -8 -13 L 8 -13 L 10 18 L -10 18 Z" fill="#6366F1" />
      <line x1="-5" y1="18" x2="-5" y2="34" stroke="#0F172A" stroke-width="2.5" stroke-linecap="round" />
      <line x1="5" y1="18" x2="5" y2="34" stroke="#0F172A" stroke-width="2.5" stroke-linecap="round" />
    </g>
    <!-- Labels -->
    <text x="0" y="68" text-anchor="middle" fill="#000000" font-size="11" font-weight="800" letter-spacing="0.2">INTEGRATED SERVICE</text>
    <text x="0" y="83" text-anchor="middle" fill="#000000" font-size="11" font-weight="800" letter-spacing="0.2">PORTAL</text>
  </g>

  <!-- BI-DIRECTIONAL ARROWS: Integrated Service Portal <-> Authorized Personnel -->
  <!-- Parallel cleanly spaced horizontal arrows -->
  <!-- Top Arrow: Generate Printable Reports (Right to Left) -->
  <g transform="translate(585, 730)">
    <line x1="120" y1="0" x2="-120" y2="0" stroke="#000000" stroke-width="3" marker-end="url(#arrow)" />
    <rect x="-85" y="-18" width="170" height="15" rx="3" fill="#FFFFFF" fill-opacity="0.95" />
    <text x="0" y="-7" text-anchor="middle" fill="#000000" font-size="9.5" font-weight="800" letter-spacing="0.2">GENERATE PRINTABLE REPORTS</text>
  </g>

  <!-- Bottom Arrow: View Records (Left to Right) -->
  <g transform="translate(585, 775)">
    <line x1="-120" y1="0" x2="120" y2="0" stroke="#000000" stroke-width="3" marker-end="url(#arrow)" />
    <rect x="-65" y="4" width="130" height="15" rx="3" fill="#FFFFFF" fill-opacity="0.95" />
    <text x="0" y="15" text-anchor="middle" fill="#000000" font-size="9.5" font-weight="800" letter-spacing="0.2">VIEW RECORDS</text>
  </g>

  <!-- ===================================================================== -->
  <!-- STAGE 11: FACULTY & AUTHORIZED PERSONNEL AT WORKSTATION               -->
  <!-- ===================================================================== -->
  <g transform="translate(360, 715)">
    <!-- Person sitting at desk -->
    <g filter="url(#shadow)">
      <!-- Head -->
      <circle cx="0" cy="-22" r="10" fill="#FDE047" stroke="#1E293B" stroke-width="1.2" />
      <!-- Hair / Bun -->
      <circle cx="-6" cy="-28" r="6" fill="#1E293B" />
      <!-- Upper Torso in Orange -->
      <path d="M -16 -10 C -16 -10, -10 -12, 0 -12 C 10 -12, 16 -10, 16 -10 L 14 18 L -14 18 Z" fill="#F97316" />
      <!-- Arm pointing to monitor -->
      <path d="M 6 -4 L 28 -14" stroke="#FDE047" stroke-width="3.5" stroke-linecap="round" />
      
      <!-- Desk Base -->
      <rect x="-44" y="24" width="108" height="6" rx="2" fill="#0284C7" />
      <rect x="-40" y="30" width="8" height="24" fill="#0369A1" />
      <rect x="52" y="30" width="8" height="24" fill="#0369A1" />
      
      <!-- Laptop on left of desk -->
      <rect x="-34" y="10" width="16" height="14" rx="1" fill="#1E293B" />
      <polygon points="-36,24 -16,24 -18,22 -34,22" fill="#94A3B8" />
      
      <!-- Monitor on right of desk -->
      <rect x="18" y="-2" width="38" height="24" rx="2" fill="#0F172A" stroke="#000000" stroke-width="1.2" />
      <rect x="21" y="1" width="32" height="18" rx="1" fill="#E0F2FE" />
      <line x1="25" y1="6" x2="45" y2="6" stroke="#0284C7" stroke-width="1.5" />
      <line x1="25" y1="11" x2="38" y2="11" stroke="#0284C7" stroke-width="1.5" />
      <rect x="34" y="22" width="6" height="4" fill="#475569" />
    </g>
    <!-- Labels -->
    <text x="10" y="80" text-anchor="middle" fill="#000000" font-size="11" font-weight="800" letter-spacing="0.2">EDP STAFF / AUTHORIZED</text>
    <text x="10" y="95" text-anchor="middle" fill="#000000" font-size="11" font-weight="800" letter-spacing="0.2">PERSONNEL (FACULTY / ADMIN)</text>
  </g>

  <!-- ARROW: Authorized Personnel down to Printer -->
  <line x1="370" y1="830" x2="370" y2="925" stroke="#000000" stroke-width="3" marker-end="url(#arrow)" />
  <text x="385" y="880" fill="#000000" font-size="10.5" font-weight="800">PRINT SUMMARY REPORT</text>

  <!-- ===================================================================== -->
  <!-- STAGE 12: PRINTER                                                     -->
  <!-- ===================================================================== -->
  <g transform="translate(370, 1000)">
    <!-- Printer Unit -->
    <g filter="url(#shadow)">
      <!-- Paper output tray (top sheet) -->
      <path d="M -24 -34 L 24 -34 L 24 -15 L -24 -15 Z" fill="#FFFFFF" stroke="#94A3B8" stroke-width="1.5" />
      <line x1="-18" y1="-28" x2="18" y2="-28" stroke="#CBD5E1" stroke-width="1.5" />
      <line x1="-18" y1="-21" x2="10" y2="-21" stroke="#CBD5E1" stroke-width="1.5" />
      
      <!-- Main Printer Body -->
      <rect x="-46" y="-15" width="92" height="48" rx="5" fill="#475569" stroke="#000000" stroke-width="1.5" />
      <rect x="-40" y="-10" width="80" height="13" rx="2" fill="#1E293B" />
      
      <!-- Paper dispensing slot and printed output page -->
      <rect x="-26" y="12" width="52" height="32" rx="2" fill="#FFFFFF" stroke="#000000" stroke-width="1.2" />
      <!-- Document lines -->
      <line x1="-20" y1="20" x2="20" y2="20" stroke="#0284C7" stroke-width="2" />
      <line x1="-20" y1="27" x2="12" y2="27" stroke="#94A3B8" stroke-width="1.5" />
      <line x1="-20" y1="34" x2="6" y2="34" stroke="#16A34A" stroke-width="1.5" />
      
      <!-- Power button & Status LED -->
      <circle cx="30" cy="-4" r="3" fill="#22C55E" />
      <rect x="20" y="-6" width="4" height="4" rx="1" fill="#94A3B8" />
    </g>
    <!-- Label -->
    <text x="0" y="68" text-anchor="middle" fill="#000000" font-size="12" font-weight="800" letter-spacing="0.4">PRINTER</text>
    <text x="0" y="83" text-anchor="middle" fill="#64748B" font-size="10" font-weight="600">(OFFICIAL REVALIDA REPORT)</text>
  </g>

</svg>'''

def main():
    workspace = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
    svg_path = os.path.join(workspace, "saras-system-architecture.svg")
    png_path = os.path.join(workspace, "saras-system-architecture.png")
    artifact_dir = r"C:\Users\gabri\.gemini\antigravity\brain\2e0a5c9e-fdd7-40c5-972d-e1d4df85c9a1"

    # 1. Write SVG
    with open(svg_path, "w", encoding="utf-8") as f:
        f.write(SVG_DATA)
    print(f"[OK] Written SVG: {svg_path} ({len(SVG_DATA)} bytes)")

    # 2. Render High-Resolution PNG via Headless Chrome
    temp_html = os.path.join(workspace, "render_figure.html")
    html_content = f'''<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    * {{ box-sizing: border-box; margin: 0; padding: 0; }}
    body {{
      background-color: #FFFFFF;
      width: 1600px;
      height: 1200px;
      overflow: hidden;
    }}
  </style>
</head>
<body>
{SVG_DATA}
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
        "--window-size=1600,1200",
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
        print("[ERROR] PNG file was not generated!")

    if os.path.exists(temp_html):
        os.remove(temp_html)

if __name__ == "__main__":
    main()
