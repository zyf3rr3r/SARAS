<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta http-equiv="Content-Type" content="text/html; charset=utf-8"/>
    <title>Individual Revalida Result — {{ $student->name }}</title>
    <style>
        @page {
            margin: 25px 35px;
        }
        body {
            font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif;
            font-size: 11px;
            color: #1a202c;
            line-height: 1.4;
        }
        .header-table {
            width: 100%;
            border-bottom: 2.5px solid #1e3a8a;
            padding-bottom: 10px;
            margin-bottom: 14px;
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
            font-size: 14px;
            font-weight: 800;
            text-transform: uppercase;
            letter-spacing: 1px;
            margin-top: 6px;
            color: #0f172a;
        }
        .sub-header {
            font-size: 9.5px;
            color: #64748b;
        }

        .section-box {
            background-color: #f8fafc;
            border: 1px solid #e2e8f0;
            border-radius: 4px;
            padding: 9px 12px;
            margin-bottom: 12px;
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
            padding: 2.5px 4px;
            vertical-align: top;
        }
        .info-label {
            font-weight: bold;
            color: #475569;
            width: 20%;
            font-size: 10px;
        }
        .info-val {
            color: #0f172a;
            width: 30%;
            font-size: 10px;
        }

        .table-competency {
            width: 100%;
            border-collapse: collapse;
            margin-top: 4px;
        }
        .table-competency th {
            background-color: #1e3a8a;
            color: #ffffff;
            font-size: 10px;
            font-weight: bold;
            text-transform: uppercase;
            padding: 6px 8px;
            text-align: left;
            border: 1px solid #1e3a8a;
        }
        .table-competency td {
            border: 1px solid #e2e8f0;
            padding: 6px 8px;
            font-size: 10px;
        }
        .table-competency tr:nth-child(even) {
            background-color: #f8fafc;
        }

        .score-pill {
            display: inline-block;
            font-weight: bold;
            font-family: monospace;
            padding: 2px 6px;
            border-radius: 3px;
        }
        .score-passed {
            background: #dcfce7;
            color: #166534;
        }
        .score-failed {
            background: #fee2e2;
            color: #991b1b;
        }

        .summary-banner {
            width: 100%;
            margin-bottom: 12px;
            border-collapse: collapse;
        }
        .summary-card {
            background: #eff6ff;
            border: 1.5px solid #2563eb;
            border-radius: 4px;
            padding: 10px;
            text-align: center;
        }
        .summary-score {
            font-size: 24px;
            font-weight: 800;
            color: #1e3a8a;
            font-family: monospace;
        }
        .summary-label {
            font-size: 9px;
            font-weight: bold;
            color: #1d4ed8;
            text-transform: uppercase;
            letter-spacing: 0.5px;
        }
        .status-badge {
            display: inline-block;
            padding: 3px 10px;
            border-radius: 12px;
            font-size: 10.5px;
            font-weight: bold;
            text-transform: uppercase;
        }
        .badge-confirmed {
            background-color: #15803d;
            color: #ffffff;
        }

        .feedback-box {
            background-color: #fffbeb;
            border: 1px solid #fde68a;
            border-left: 4px solid #f59e0b;
            padding: 8px 12px;
            margin-bottom: 12px;
            border-radius: 2px;
        }

        .sign-table {
            width: 100%;
            margin-top: 25px;
            border-collapse: collapse;
        }
        .sign-table td {
            width: 50%;
            text-align: center;
            vertical-align: bottom;
            padding: 0 20px;
        }
        .sign-line {
            border-top: 1px solid #0f172a;
            margin-top: 35px;
            padding-top: 4px;
            font-size: 10px;
            font-weight: bold;
        }
        .sign-role {
            font-size: 9px;
            color: #64748b;
        }

        .footer {
            margin-top: 15px;
            border-top: 1px solid #cbd5e1;
            padding-top: 6px;
            font-size: 8.5px;
            color: #64748b;
            text-align: center;
        }
    </style>
</head>
<body>

    <!-- Header -->
    <table class="header-table">
        <tr>
            @include('pdf.partials.saras-logo', ['symbol' => true])
            <td style="text-align: center;">
                <div class="school-name">Saint Michael College of Caraga</div>
                <div class="dept-name">{{ $departmentName ?? $exam?->department?->name ?? 'Academic Assessment Department' }}</div>
                <div class="doc-title">Individual Revalida Result</div>
                <div class="sub-header">Skill-Based Automated Revalida Assessment System (SARAS) · Official Assessment Result</div>
            </td>
        </tr>
    </table>

    <!-- Student & Examination Details -->
    <div class="section-box">
        <div class="section-title">Candidate &amp; Assessment Information</div>
        <table class="info-table">
            <tr>
                <td class="info-label">Candidate Name:</td>
                <td class="info-val"><strong>{{ $student->name }}</strong></td>
                <td class="info-label">Revalida School Year:</td>
                <td class="info-val"><strong>{{ $schoolYearLabel }}</strong></td>
            </tr>
            <tr>
                <td class="info-label">Student ID:</td>
                <td class="info-val">{{ $roomAssignment?->student_id ?? $student->email }}</td>
                <td class="info-label">Examination Date:</td>
                <td class="info-val">{{ $examDate }}</td>
            </tr>
            <tr>
                <td class="info-label">Degree Program:</td>
                <td class="info-val">{{ $programName ?? $exam?->program?->name ?? $exam?->track ?? 'Not recorded' }}</td>
                <td class="info-label">Session / Time Slot:</td>
                <td class="info-val">{{ $roomAssignment?->time_slot ?? 'Official Examination Session' }}</td>
            </tr>
            <tr>
                <td class="info-label">Year Level &amp; Section:</td>
                <td class="info-val">{{ $exam?->year_level ?? 'Not recorded' }} — {{ $roomAssignment?->section ?? 'Not recorded' }}</td>
                <td class="info-label">Room / Laboratory:</td>
                <td class="info-val">{{ $room?->name ?? 'Computer Laboratory' }} (Seat: {{ $roomAssignment?->seat_number ?? 'PC Assigned' }})</td>
            </tr>
            <tr>
                <td class="info-label">Supervising Proctor:</td>
                <td class="info-val"><strong>{{ $proctorName }}</strong></td>
                <td class="info-label">Reference Number:</td>
                <td class="info-val" style="font-family: monospace;">{{ $refNumber }}</td>
            </tr>
        </table>
    </div>

    <!-- Overall Standing Banner -->
    <table class="summary-banner">
        <tr>
            <td style="width: 32%; padding-right: 6px;">
                <div class="summary-card">
                    <div class="summary-label">Assigned Competencies</div>
                    <div class="summary-score">{{ $requiredCompetencyCount }}</div>
                    <div style="font-size: 8.5px; color: #475569; margin-top: 2px;">Completed and Proctor-confirmed</div>
                </div>
            </td>
            <td style="width: 36%; padding-right: 6px;">
                <div class="summary-card">
                    <div class="summary-label">Academic Classification</div>
                    <div style="margin-top: 5px;">
                        <span class="status-badge badge-confirmed">
                            NOT DISPLAYED
                        </span>
                    </div>
                    <div style="font-size: 8.5px; color: #475569; margin-top: 4px;">No institutional classification policy configured</div>
                </div>
            </td>
            <td style="width: 32%;">
                <div class="summary-card">
                    <div class="summary-label">Validation Status</div>
                    <div style="font-size: 13px; font-weight: bold; color: #047857; margin-top: 4px;">
                        {{ $validationStatus }}
                    </div>
                    <div style="font-size: 8.5px; color: #475569; margin-top: 4px;">
                            Released: {{ $dateReleased ?? 'Not recorded' }}
                    </div>
                </div>
            </td>
        </tr>
    </table>

    <!-- Four Practical IT Competency Areas Breakdown -->
    <div class="section-box">
        <div class="section-title">Practical Competency Areas &amp; Itemized Rubric Breakdown</div>
        <table class="table-competency">
            <thead>
                <tr>
                    <th style="width: 18%;">Category &amp; Cycle</th>
                    <th style="width: 34%;">Criterion &amp; Description</th>
                    <th style="width: 18%; text-align: center;">Awarded / Max Points</th>
                    <th style="width: 30%;">Criterion Feedback</th>
                </tr>
            </thead>
            <tbody>
                @foreach ($competencies as $comp)
                    @if (!empty($comp['criteria']))
                        @foreach ($comp['criteria'] as $crit)
                        <tr>
                            <td>
                                <strong>{{ $crit['category'] ?? $comp['name'] }}</strong>
                                <div style="font-size: 8.5px; color: #64748b;">Cycle: {{ $crit['assessment_cycle'] ?? $schoolYearLabel }}</div>
                            </td>
                            <td>
                                <strong>{{ $crit['criterion'] }}</strong>
                                @if (!empty($crit['description']))
                                    <div style="font-size: 8.5px; color: #475569;">{{ $crit['description'] }}</div>
                                @endif
                            </td>
                            <td style="text-align: center; font-family: monospace; font-size: 10.5px;">
                                @if ($crit['awarded_points'] !== null)
                                    <strong>{{ number_format((float) $crit['awarded_points'], 1) }}</strong> / {{ number_format((float) $crit['max_points'], 1) }}
                                @else
                                    <span style="color: #64748b;">Pending</span>
                                @endif
                            </td>
                            <td style="font-size: 9px; color: #334155;">
                                {{ $crit['criterion_feedback'] ?: ($comp['feedback'] ?: 'Verified against rubric criterion.') }}
                            </td>
                        </tr>
                        @endforeach
                    @endif
                    <tr style="background-color: #eff6ff;">
                        <td colspan="2">
                            <strong>Calculated Total — {{ $comp['name'] }}</strong>
                            <span style="font-size: 8.5px; color: #475569;">({{ $comp['desc'] }})</span>
                        </td>
                        <td style="text-align: center; font-family: monospace; font-size: 11px;">
                            @if ($comp['score'] !== null)
                                <strong>{{ number_format((float) ($comp['calculated_total'] ?? $comp['score']), 1) }}</strong>
                                @if ($comp['max_score'] !== null)
                                    / {{ number_format((float) $comp['max_score'], 1) }}
                                @else
                                    pts
                                @endif
                                <div style="font-size: 9px; color: #1e3a8a;">{{ $comp['percentage'] !== null ? number_format((float) $comp['percentage'], 1) . '%' : 'N/A' }}</div>
                            @else
                                <span style="color: #64748b;">Pending</span>
                            @endif
                        </td>
                        <td style="font-size: 9.5px; color: #1e293b;">
                            <strong>Status: CONFIRMED</strong> · {{ $comp['feedback'] ?: 'Derived from criterion records.' }}
                        </td>
                    </tr>
                @endforeach
            </tbody>
        </table>
    </div>

    <!-- Final Feedback Box -->
    @if ($generalFeedback)
    <div class="feedback-box">
        <div style="font-size: 10px; font-weight: bold; color: #92400e; text-transform: uppercase; margin-bottom: 3px;">
            Proctor Evaluator Remarks:
        </div>
        <div style="font-size: 10px; color: #1e293b;">
            {{ $generalFeedback }}
        </div>
    </div>
    @endif

    <!-- Official Validation Signatures -->
    <table class="sign-table">
        <tr>
            <td>
                <div class="sign-line">{{ $proctorName }}</div>
                <div class="sign-role">Authorized Proctor / Evaluator</div>
                <div style="font-size: 8.5px; color: #64748b; margin-top: 1px;">Validated: {{ $dateValidated ?? 'Not recorded' }}</div>
            </td>
            <td>
                <div class="sign-line">SARAS Official Record</div>
                <div class="sign-role">Individual Revalida Result</div>
                <div style="font-size: 8.5px; color: #64748b; margin-top: 1px;">Reference: {{ $refNumber }}</div>
            </td>
        </tr>
    </table>

    <!-- Footer -->
    <div class="footer">
        SARAS · {{ $departmentName ?? $exam?->department?->name ?? 'Academic Assessment Department' }} · Document ID: {{ $refNumber }} · Generated on {{ now()->format('F d, Y h:i A') }} (UTC)
        <br/>
        This document reflects finalized, Proctor-confirmed evaluation records released for the assessment scope identified above.
    </div>

</body>
</html>
