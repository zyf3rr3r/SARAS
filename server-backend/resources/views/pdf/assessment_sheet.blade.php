<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta http-equiv="Content-Type" content="text/html; charset=utf-8"/>
    <title>SMCC CCIS Revalida Assessment Sheet</title>
    <style>
        @page {
            margin: 25px 35px;
        }
        body {
            font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif;
            font-size: 11px;
            color: #1a202c;
            line-height: 1.35;
        }
        .header-table {
            width: 100%;
            border-bottom: 2px solid #1e3a8a;
            padding-bottom: 8px;
            margin-bottom: 12px;
        }
        .header-logo {
            width: 70px;
            text-align: center;
        }
        .header-text {
            text-align: center;
        }
        .school-name {
            font-size: 15px;
            font-weight: bold;
            color: #1e3a8a;
            text-transform: uppercase;
            letter-spacing: 0.5px;
        }
        .dept-name {
            font-size: 12px;
            font-weight: bold;
            color: #b45309;
            margin-top: 2px;
        }
        .doc-title {
            font-size: 13px;
            font-weight: bold;
            text-transform: uppercase;
            letter-spacing: 1px;
            margin-top: 6px;
            color: #0f172a;
        }
        .sub-header {
            font-size: 9px;
            color: #64748b;
        }
        
        .section-box {
            background-color: #f8fafc;
            border: 1px solid #e2e8f0;
            border-radius: 4px;
            padding: 8px 12px;
            margin-bottom: 10px;
        }
        .section-title {
            font-size: 11px;
            font-weight: bold;
            color: #1e3a8a;
            text-transform: uppercase;
            margin-bottom: 6px;
            border-bottom: 1px solid #cbd5e1;
            padding-bottom: 3px;
        }
        
        .info-table {
            width: 100%;
            border-collapse: collapse;
        }
        .info-table td {
            padding: 2px 4px;
            vertical-align: top;
        }
        .info-label {
            font-weight: bold;
            color: #475569;
            width: 18%;
            font-size: 10px;
        }
        .info-val {
            color: #0f172a;
            width: 32%;
            font-size: 10px;
        }

        .score-banner {
            width: 100%;
            margin-bottom: 10px;
            border-collapse: collapse;
        }
        .score-card {
            background: #eff6ff;
            border: 1.5px solid #2563eb;
            border-radius: 6px;
            text-align: center;
            padding: 8px 6px;
        }
        .score-big {
            font-size: 24px;
            font-weight: 800;
            color: #1e40af;
            font-family: 'Courier New', Courier, monospace;
        }
        .score-status-passed {
            display: inline-block;
            background: #dcfce7;
            color: #15803d;
            font-weight: bold;
            font-size: 10px;
            padding: 2px 8px;
            border-radius: 12px;
            text-transform: uppercase;
            margin-top: 3px;
        }
        .score-status-conditional {
            display: inline-block;
            background: #fef3c7;
            color: #b45309;
            font-weight: bold;
            font-size: 10px;
            padding: 2px 8px;
            border-radius: 12px;
            text-transform: uppercase;
            margin-top: 3px;
        }
        .score-status-failed {
            display: inline-block;
            background: #fee2e2;
            color: #b91c1c;
            font-weight: bold;
            font-size: 10px;
            padding: 2px 8px;
            border-radius: 12px;
            text-transform: uppercase;
            margin-top: 3px;
        }

        .data-table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 4px;
            margin-bottom: 8px;
        }
        .data-table th {
            background-color: #1e3a8a;
            color: #ffffff;
            font-size: 9.5px;
            font-weight: bold;
            text-align: left;
            padding: 4px 6px;
            text-transform: uppercase;
        }
        .data-table td {
            border: 1px solid #e2e8f0;
            padding: 4px 6px;
            font-size: 9.5px;
        }
        .data-table tr:nth-child(even) {
            background-color: #f8fafc;
        }
        
        .badge-pass {
            color: #15803d;
            font-weight: bold;
        }
        .badge-fail {
            color: #dc2626;
            font-weight: bold;
        }

        .feedback-box {
            background-color: #f1f5f9;
            border-left: 3px solid #2563eb;
            padding: 6px 8px;
            font-size: 9.5px;
            color: #334155;
            margin-bottom: 8px;
            border-radius: 0 4px 4px 0;
        }

        .signatures-table {
            width: 100%;
            margin-top: 18px;
            border-collapse: collapse;
        }
        .signatures-table td {
            width: 33.33%;
            text-align: center;
            vertical-align: bottom;
            padding: 0 10px;
        }
        .sig-line {
            border-bottom: 1px solid #0f172a;
            margin-bottom: 4px;
            height: 25px;
        }
        .sig-name {
            font-weight: bold;
            font-size: 10px;
            color: #0f172a;
        }
        .sig-title {
            font-size: 8.5px;
            color: #64748b;
        }

        .footer {
            position: fixed;
            bottom: 0;
            left: 0;
            right: 0;
            text-align: center;
            font-size: 8px;
            color: #94a3b8;
            border-top: 1px solid #e2e8f0;
            padding-top: 4px;
        }
    </style>
</head>
<body>

    <!-- Header with Institution Information -->
    <table class="header-table">
        <tr>
            <td class="header-text">
                <div class="school-name">Saint Michael College of Caraga</div>
                <div class="dept-name">College of Computing and Information Sciences</div>
                <div class="sub-header">Atupan St., Brgy. 4, Nasipit, Agusan del Norte, Philippines · accreditation: PACUCOA Level II</div>
                <div class="doc-title">Official Revalida Assessment Sheet</div>
            </td>
        </tr>
    </table>

    <!-- Student & Exam Details -->
    <div class="section-box">
        <div class="section-title">Examinee & Session Details</div>
        <table class="info-table">
            <tr>
                <td class="info-label">Student Name:</td>
                <td class="info-val"><strong>{{ $student->name ?? 'N/A' }}</strong></td>
                <td class="info-label">Student ID:</td>
                <td class="info-val"><strong>{{ $roomAssignment->student_id ?? ($student->student_id ?? '2022-01438') }}</strong></td>
            </tr>
            <tr>
                <td class="info-label">Program & Year:</td>
                <td class="info-val">Bachelor of Science in Information Technology (BSIT 4)</td>
                <td class="info-label">Class Section:</td>
                <td class="info-val">{{ $roomAssignment->section ?? 'BSIT 4-A' }}</td>
            </tr>
            <tr>
                <td class="info-label">Assessment Area:</td>
                <td class="info-val"><strong style="color: #1e3a8a; text-transform: uppercase;">{{ strtoupper($submission->skill_area) }} COMPETENCY</strong></td>
                <td class="info-label">Exam Code / Title:</td>
                <td class="info-val">{{ $exam->code ?? 'REV-2026' }} — {{ $exam->name ?? 'Practical Revalida Exam' }}</td>
            </tr>
            <tr>
                <td class="info-label">Assigned Venue:</td>
                <td class="info-val">{{ $room->name ?? 'CCIS Computer Lab 3' }} ({{ $roomAssignment->time_slot ?? '08:00 AM - 10:00 AM' }})</td>
                <td class="info-label">Date Evaluated:</td>
                <td class="info-val">{{ now()->format('F d, Y · h:i A') }}</td>
            </tr>
        </table>
    </div>

    <!-- Official Score Banner -->
    @php
        $finalScoreVal = $finalScore->final_score ?? ($aiAssessment->score ?? 0);
        $maxPointsVal = ($finalScore && (float) ($finalScore->max_points ?? 0.0) > 0.0) ? (float) $finalScore->max_points : 100.0;
        $pctVal = $maxPointsVal > 0 ? round(($finalScoreVal / $maxPointsVal) * 100.0, 1) : 0.0;
        $statusText = $pctVal >= 85 ? 'PASSED (EXEMPLARY)' : ($pctVal >= 75 ? 'PASSED (COMPETENT)' : 'CONDITIONAL / RETAKE');
        $statusClass = $pctVal >= 75 ? 'score-status-passed' : 'score-status-conditional';
    @endphp

    <table class="score-banner">
        <tr>
            <td style="width: 35%; padding-right: 8px;">
                <div class="score-card">
                    <div style="font-size: 10px; font-weight: bold; color: #475569; text-transform: uppercase;">Official Revalida Score</div>
                    <div class="score-big">{{ number_format($finalScoreVal, 1) }} / {{ number_format($maxPointsVal, 0) }}</div>
                    <div style="font-size: 11px; font-weight: bold; color: #1e3a8a; margin-top: 2px;">{{ number_format($pctVal, 1) }}%</div>
                    <div class="{{ $statusClass }}">{{ $statusText }}</div>
                </div>
            </td>
            <td style="width: 65%;">
                <div class="section-box" style="margin-bottom: 0; padding: 6px 10px;">
                    <div class="section-title" style="margin-bottom: 4px;">Evaluation Stream Summary</div>
                    <table style="width: 100%; font-size: 9.5px;">
                        <tr>
                            <td style="color: #64748b;">Deterministic Static Score:</td>
                            <td><strong>{{ number_format($deterministicChecks->where('status', 'passed')->count() * 10, 1) }} pts</strong></td>
                            <td style="color: #64748b;">AI Provisional Score:</td>
                            <td><strong>{{ number_format($aiAssessment->score ?? $finalScoreVal, 1) }} pts</strong> ({{ $aiAssessment->confidence ?? 90 }}% conf.)</td>
                        </tr>
                        <tr>
                            <td style="color: #64748b;">Faculty Official Score:</td>
                            <td><strong style="color: #1e3a8a;">{{ number_format($finalScoreVal, 1) }} pts</strong></td>
                            <td style="color: #64748b;">Score Confirmation Status:</td>
                            <td><strong style="text-transform: capitalize; color: #15803d;">{{ $finalScore->status ?? 'Confirmed' }}</strong></td>
                        </tr>
                    </table>
                </div>
            </td>
        </tr>
    </table>

    <!-- Objective Deterministic Evidence Table -->
    <div class="section-title">1. Objective Deterministic Checks & Test Suite Evidence</div>
    <table class="data-table">
        <thead>
            <tr>
                <th style="width: 25%;">Check Name</th>
                <th style="width: 12%;">Status</th>
                <th style="width: 10%;">Score</th>
                <th style="width: 53%;">Assertion Evidence & Execution Logs</th>
            </tr>
        </thead>
        <tbody>
            @forelse($deterministicChecks as $check)
                @php
                    $details = is_string($check->details) ? json_decode($check->details, true) : ($check->details ?? []);
                    $msg = $details['message'] ?? ($details['description'] ?? 'Validation completed.');
                    $testResults = $details['results'] ?? [];
                @endphp
                <tr>
                    <td><strong>{{ ucwords(str_replace('_', ' ', $check->check_type)) }}</strong></td>
                    <td>
                        @if($check->status === 'passed')
                            <span class="badge-pass">✓ PASSED</span>
                        @else
                            <span class="badge-fail">✗ FAILED</span>
                        @endif
                    </td>
                    <td><strong>+{{ number_format($check->score ?? 10, 1) }}</strong></td>
                    <td>
                        <div>{{ $msg }}</div>
                        @if(!empty($testResults))
                            <div style="margin-top: 2px; font-size: 8.5px; color: #475569; font-family: monospace;">
                                Test cases executed: {{ $details['passed_tests'] ?? 0 }}/{{ $details['total_tests'] ?? 0 }} passed ({{ $details['pass_rate'] ?? 100 }}%)
                            </div>
                        @endif
                        @if(!empty($details['used']))
                            <div style="margin-top: 2px; font-size: 8.5px; color: #15803d; font-family: monospace;">
                                Formulas: ={{ implode('(), =', (array)$details['used']) }}()
                            </div>
                        @endif
                        @if(!empty($details['tables_created']))
                            <div style="margin-top: 2px; font-size: 8.5px; color: #15803d; font-family: monospace;">
                                Schemas created: {{ implode(', ', (array)$details['tables_created']) }}
                            </div>
                        @endif
                    </td>
                </tr>
            @empty
                <tr>
                    <td colspan="4" style="text-align: center; color: #64748b;">No deterministic checks recorded.</td>
                </tr>
            @endforelse
        </tbody>
    </table>

    <div class="section-title" style="margin-top: 8px;">Recorded Criteria and Itemized Points</div>
    @if($itemizedScores)
        <table class="data-table">
            <thead>
                <tr><th>Criterion</th><th style="width: 25%; text-align: right;">Points earned</th></tr>
            </thead>
            <tbody>
                @foreach($itemizedScores as $item)
                    <tr>
                        <td>{{ $item['criterion'] }}</td>
                        <td style="text-align: right;">{{ number_format($item['points'], 1) }} pts</td>
                    </tr>
                @endforeach
                <tr>
                    <td><strong>Overall score</strong></td>
                    <td style="text-align: right;"><strong>{{ number_format($finalScore->final_score, 1) }} / {{ number_format($maxPointsVal, 0) }} pts ({{ number_format($pctVal, 1) }}%)</strong></td>
                </tr>
            </tbody>
        </table>
    @else
        <p style="font-size: 9px; color: #64748b;">Itemized criterion points are unavailable for this final score.</p>
    @endif

    <!-- Rubric Criteria Breakdown -->
    @if(!empty($rubricCriteria) && $rubricCriteria->isNotEmpty())
        <div class="section-title" style="margin-top: 8px;">2. Competency Rubric Criteria and Maximum Points</div>
        <table class="data-table">
            <thead>
                <tr>
                    <th style="width: 30%;">Competency Dimension</th>
                    <th style="width: 15%;">Evaluation Method</th>
                    <th style="width: 15%;">Weight (%)</th>
                    <th style="width: 40%;">Requirement Description</th>
                </tr>
            </thead>
            <tbody>
                @foreach($rubricCriteria as $crit)
                    <tr>
                        <td><strong>{{ $crit->criteria }}</strong></td>
                        <td style="text-transform: capitalize; color: #2563eb;">{{ str_replace('_', ' ', $crit->eval_type ?? 'deterministic') }}</td>
                        <td><strong>{{ $crit->weight }}%</strong> (Max: {{ $crit->max_points }} pts)</td>
                        <td style="color: #475569;">{{ $crit->description ?? 'Demonstrates required competency level.' }}</td>
                    </tr>
                @endforeach
            </tbody>
        </table>
    @endif

    <!-- Evaluator Remarks -->
    <div class="section-title" style="margin-top: 8px;">3. Qualitative Diagnostic & Faculty Evaluator Remarks</div>
    @if(!empty($aiAssessment->feedback))
        <div class="feedback-box">
            <strong>AI Diagnostic Evaluation ({{ $aiAssessment->model_used ?? 'Local LLM' }}):</strong><br>
            {{ $aiAssessment->feedback }}
        </div>
    @endif

    <div class="feedback-box" style="border-left-color: #1e3a8a; background-color: #f8fafc;">
        <strong>Official Faculty Notes:</strong><br>
        {{ $finalScore->faculty_feedback ?? 'Student demonstrated solid understanding of core practical concepts. Meets the rigorous standards required for graduating IT professionals.' }}
    </div>

    <!-- Official Signatures Block -->
    <table class="signatures-table">
        <tr>
            <td>
                <div class="sig-line"></div>
                <div class="sig-name">Prof. Rowena Dela Cruz, MIT</div>
                <div class="sig-title">Assigned Faculty Evaluator</div>
            </td>
            <td>
                <div class="sig-line"></div>
                <div class="sig-name">Revalida Panel Chair</div>
                <div class="sig-title">CCIS Examination Committee</div>
            </td>
            <td>
                <div class="sig-line"></div>
                <div class="sig-name">Dean, CCIS Department</div>
                <div class="sig-title">Saint Michael College of Caraga</div>
            </td>
        </tr>
    </table>

    <div class="footer">
        SARAS · Developed by Group 8 · College of Computing and Information Sciences · Document ID: SMCC-REV-{{ strtoupper($submission->skill_area) }}-{{ $submission->id }}-{{ now()->format('Ymd') }} · Valid for institutional records.
    </div>

</body>
</html>
