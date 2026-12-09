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
                <td class="info-val"><strong>{{ $student->name ?? 'Not recorded' }}</strong></td>
                <td class="info-label">Student ID:</td>
                <td class="info-val"><strong>{{ $roomAssignment->student_id ?? ($student->student_id ?? 'Not recorded') }}</strong></td>
            </tr>
            <tr>
                <td class="info-label">Program & Year:</td>
                <td class="info-val">{{ $exam->program?->name ?? 'Not recorded' }} {{ $exam->year_level ? '(' . $exam->year_level . ')' : '' }}</td>
                <td class="info-label">Class Section:</td>
                <td class="info-val">{{ $roomAssignment->section ?? 'Not recorded' }}</td>
            </tr>
            <tr>
                <td class="info-label">Assessment Area:</td>
                <td class="info-val"><strong style="color: #1e3a8a; text-transform: uppercase;">{{ strtoupper($submission->skill_area) }} COMPETENCY</strong></td>
                <td class="info-label">Exam Code / Title:</td>
                <td class="info-val">{{ $exam->code ?? 'Not recorded' }} - {{ $exam->name ?? 'Practical Revalida Exam' }}</td>
            </tr>
            <tr>
                <td class="info-label">Assigned Venue:</td>
                <td class="info-val">{{ $room->name ?? 'Not recorded' }}{{ $roomAssignment?->time_slot ? ' (' . $roomAssignment->time_slot . ')' : '' }}</td>
                <td class="info-label">Date Generated:</td>
                <td class="info-val">{{ now()->format('F d, Y · h:i A') }}</td>
            </tr>
        </table>
    </div>

    <!-- Official Score Banner -->
    @php
        $finalScoreVal = $finalScore?->final_score;
        $maxPointsVal = ($finalScore && (float) ($finalScore->max_points ?? 0.0) > 0.0) ? (float) $finalScore->max_points : 100.0;
        $pctVal = ($finalScoreVal !== null && $maxPointsVal > 0) ? round(((float) $finalScoreVal / $maxPointsVal) * 100.0, 1) : null;
        $isReleasedFlag = (bool) ($finalScore?->is_released ?? false);
        $statusText = $isReleasedFlag
            ? 'OFFICIALLY RELEASED'
            : strtoupper((string) ($finalScore?->status ?? 'PENDING REVIEW'));
        $statusClass = $isReleasedFlag ? 'score-status-passed' : 'score-status-conditional';
        $detEarned = $deterministicChecks->sum(fn ($c) => is_numeric($c->score) ? (float) $c->score : 0.0);
        $detMax = $deterministicChecks->sum(fn ($c) => is_numeric($c->max_score) ? (float) $c->max_score : 0.0);
    @endphp

    <table class="score-banner">
        <tr>
            <td style="width: 35%; padding-right: 8px;">
                <div class="score-card">
                    <div style="font-size: 10px; font-weight: bold; color: #475569; text-transform: uppercase;">Recorded Competency Score</div>
                    <div class="score-big">{{ $finalScoreVal !== null ? number_format((float) $finalScoreVal, 1) . ' / ' . number_format($maxPointsVal, 0) : 'Pending' }}</div>
                    <div style="font-size: 11px; font-weight: bold; color: #1e3a8a; margin-top: 2px;">{{ $pctVal !== null ? number_format($pctVal, 1) . '%' : 'N/A' }}</div>
                    <div class="{{ $statusClass }}">{{ $statusText }}</div>
                </div>
            </td>
            <td style="width: 65%;">
                <div class="section-box" style="margin-bottom: 0; padding: 6px 10px;">
                    <div class="section-title" style="margin-bottom: 4px;">Evaluation Record Summary</div>
                    <table style="width: 100%; font-size: 9.5px;">
                        @if(empty($isStudentView))
                        <tr>
                            <td style="color: #64748b;">Deterministic Recorded Points:</td>
                            <td><strong>{{ $detMax > 0 ? number_format($detEarned, 1) . ' / ' . number_format($detMax, 1) . ' pts' : 'N/A' }}</strong></td>
                            <td style="color: #64748b;">AI Provisional Recommendation:</td>
                            <td><strong>{{ $aiAssessment?->score !== null ? number_format((float) $aiAssessment->score, 1) . ' pts' : 'N/A' }}</strong></td>
                        </tr>
                        @endif
                        <tr>
                            <td style="color: #64748b;">Approved Academic Score:</td>
                            <td><strong style="color: #1e3a8a;">{{ $finalScoreVal !== null ? number_format((float) $finalScoreVal, 1) . ' pts' : 'Pending Validation' }}</strong></td>
                            <td style="color: #64748b;">Academic Standing Policy:</td>
                            <td><strong style="color: #475569;">Unconfigured</strong></td>
                        </tr>
                    </table>
                </div>
            </td>
        </tr>
    </table>

    @if(empty($isStudentView))
    <!-- Objective Deterministic Evidence Table (Evaluator-Only) -->
    <div class="section-title">1. Objective Deterministic Checks &amp; Evidence (Evaluator Record)</div>
    <table class="data-table">
        <thead>
            <tr>
                <th style="width: 25%;">Check Name</th>
                <th style="width: 14%;">Status</th>
                <th style="width: 12%;">Score</th>
                <th style="width: 49%;">Assertion Evidence &amp; Execution Logs</th>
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
                        @if($check->evaluation_status === 'MET' || $check->status === 'passed')
                            <span class="badge-pass">MET</span>
                        @elseif($check->evaluation_status === 'ERROR')
                            <span class="badge-fail">ERROR</span>
                        @elseif($check->evaluation_status === 'NEEDS_REVIEW')
                            <span style="color: #b45309; font-weight: bold;">NEEDS REVIEW</span>
                        @else
                            <span class="badge-fail">NOT MET</span>
                        @endif
                    </td>
                    <td><strong>{{ $check->score !== null ? number_format((float) $check->score, 1) . ($check->max_score ? ' / ' . number_format((float) $check->max_score, 1) : '') : 'Unresolved' }}</strong></td>
                    <td>
                        <div>{{ $msg }}</div>
                        @if(!empty($testResults))
                            <div style="margin-top: 2px; font-size: 8.5px; color: #475569; font-family: monospace;">
                                Test cases executed: {{ $details['passed_tests'] ?? 0 }}/{{ $details['total_tests'] ?? 0 }} passed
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
    @endif

    <div class="section-title" style="margin-top: 8px;">Recorded Criteria and Itemized Points</div>
    @if($itemizedScores && $finalScoreVal !== null)
        <table class="data-table">
            <thead>
                <tr><th>Criterion</th><th style="width: 25%; text-align: right;">Points earned</th></tr>
            </thead>
            <tbody>
                @foreach($itemizedScores as $item)
                    <tr>
                        <td>{{ $item['criterion'] }}</td>
                        <td style="text-align: right;">{{ number_format((float) $item['points'], 1) }} pts</td>
                    </tr>
                @endforeach
                <tr>
                    <td><strong>Recorded total</strong></td>
                    <td style="text-align: right;"><strong>{{ number_format((float) $finalScoreVal, 1) }} / {{ number_format($maxPointsVal, 0) }} pts ({{ $pctVal !== null ? number_format($pctVal, 1) . '%' : 'N/A' }})</strong></td>
                </tr>
            </tbody>
        </table>
    @else
        <p style="font-size: 9px; color: #64748b;">Itemized criterion points are unavailable for this score record.</p>
    @endif

    <!-- Evaluator Remarks -->
    <div class="section-title" style="margin-top: 8px;">Approved Evaluator Remarks</div>
    @if(empty($isStudentView) && !empty($aiAssessment?->feedback))
        <div class="feedback-box">
            <strong>AI Provisional Diagnostic Notes ({{ $aiAssessment->model_used ?? 'Local LLM' }}):</strong><br>
            {{ $aiAssessment->feedback }}
        </div>
    @endif

    <div class="feedback-box" style="border-left-color: #1e3a8a; background-color: #f8fafc;">
        <strong>Official Evaluator Feedback:</strong><br>
        {{ $finalScore?->proctor_feedback ?? $finalScore?->faculty_feedback ?? 'No official evaluator remarks recorded.' }}
    </div>

    <!-- Official Signatures Block -->
    <table class="signatures-table">
        <tr>
            <td>
                <div class="sig-line"></div>
                <div class="sig-name">{{ $reviewerName ?? 'Assigned Proctor Evaluator' }}</div>
                <div class="sig-title">Assigned Proctor Evaluator</div>
            </td>
            <td>
                <div class="sig-line"></div>
                <div class="sig-name">Program Chair</div>
                <div class="sig-title">{{ $exam->program?->name ?? 'Academic Program' }}</div>
            </td>
            <td>
                <div class="sig-line"></div>
                <div class="sig-name">Dean</div>
                <div class="sig-title">{{ $exam->department?->name ?? 'Saint Michael College of Caraga' }}</div>
            </td>
        </tr>
    </table>

    <div class="footer">
        SARAS · Developed by Group 8 · College of Computing and Information Sciences · Document ID: SMCC-REV-{{ strtoupper($submission->skill_area) }}-{{ $submission->id }}-{{ now()->format('Ymd') }} · Valid for institutional records.
    </div>

</body>
</html>
