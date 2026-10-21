<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta http-equiv="Content-Type" content="text/html; charset=utf-8"/>
    <title>SMCC CCIS Revalida Master Examination Roster</title>
    <style>
        @page {
            margin: 25px 30px;
        }
        body {
            font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif;
            font-size: 10px;
            color: #1a202c;
            line-height: 1.3;
        }
        .header-table {
            width: 100%;
            border-bottom: 2px solid #1e3a8a;
            padding-bottom: 6px;
            margin-bottom: 10px;
        }
        .header-text {
            text-align: center;
        }
        .school-name {
            font-size: 14px;
            font-weight: bold;
            color: #1e3a8a;
            text-transform: uppercase;
            letter-spacing: 0.5px;
        }
        .dept-name {
            font-size: 11px;
            font-weight: bold;
            color: #b45309;
            margin-top: 1px;
        }
        .doc-title {
            font-size: 12px;
            font-weight: bold;
            text-transform: uppercase;
            letter-spacing: 0.8px;
            margin-top: 4px;
            color: #0f172a;
        }
        .sub-header {
            font-size: 8.5px;
            color: #64748b;
        }
        
        .meta-box {
            background-color: #f8fafc;
            border: 1px solid #e2e8f0;
            border-radius: 4px;
            padding: 6px 10px;
            margin-bottom: 10px;
        }
        .meta-table {
            width: 100%;
            border-collapse: collapse;
        }
        .meta-table td {
            padding: 2px 4px;
            font-size: 9.5px;
        }
        .meta-label {
            font-weight: bold;
            color: #475569;
            width: 18%;
        }
        .meta-val {
            color: #0f172a;
            width: 32%;
        }

        .stats-grid {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 10px;
        }
        .stat-card {
            background: #eff6ff;
            border: 1px solid #93c5fd;
            border-radius: 4px;
            text-align: center;
            padding: 6px 4px;
        }
        .stat-num {
            font-size: 15px;
            font-weight: bold;
            color: #1e3a8a;
            font-family: 'Courier New', Courier, monospace;
        }
        .stat-label {
            font-size: 8.5px;
            font-weight: bold;
            color: #64748b;
            text-transform: uppercase;
        }

        .data-table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 4px;
            margin-bottom: 12px;
        }
        .data-table th {
            background-color: #1e3a8a;
            color: #ffffff;
            font-size: 8.5px;
            font-weight: bold;
            text-align: center;
            padding: 4px 5px;
            text-transform: uppercase;
            border: 1px solid #1e3a8a;
        }
        .data-table td {
            border: 1px solid #cbd5e1;
            padding: 4px 5px;
            font-size: 8.5px;
            text-align: center;
        }
        .data-table tr:nth-child(even) {
            background-color: #f8fafc;
        }
        .text-left {
            text-align: left !important;
        }
        
        .badge-passed {
            color: #15803d;
            font-weight: bold;
        }
        .badge-retake {
            color: #b91c1c;
            font-weight: bold;
        }

        .signatures-table {
            width: 100%;
            margin-top: 15px;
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
            margin-bottom: 3px;
            height: 25px;
        }
        .sig-name {
            font-weight: bold;
            font-size: 9.5px;
            color: #0f172a;
        }
        .sig-title {
            font-size: 8px;
            color: #64748b;
        }

        .footer {
            position: fixed;
            bottom: 0;
            left: 0;
            right: 0;
            text-align: center;
            font-size: 7.5px;
            color: #94a3b8;
            border-top: 1px solid #e2e8f0;
            padding-top: 3px;
        }
    </style>
</head>
<body>

    <!-- Header -->
    <table class="header-table">
        <tr>
            <td class="header-text">
                <div class="school-name">Saint Michael College of Caraga</div>
                <div class="dept-name">College of Computing and Information Sciences</div>
                <div class="sub-header">Atupan St., Brgy. 4, Nasipit, Agusan del Norte · PACUCOA Level II Accredited</div>
                <div class="doc-title">Official Revalida Examination Master Grade Roster</div>
            </td>
        </tr>
    </table>

    <!-- Meta Details -->
    <div class="meta-box">
        <table class="meta-table">
            <tr>
                <td class="meta-label">Examination Name:</td>
                <td class="meta-val"><strong>{{ $exam->name ?? 'Practical Revalida Exam' }}</strong></td>
                <td class="meta-label">Exam Code:</td>
                <td class="meta-val"><strong>{{ $exam->code ?? 'REV-2026' }}</strong></td>
            </tr>
            <tr>
                <td class="meta-label">Academic Program:</td>
                <td class="meta-val">Bachelor of Science in Information Technology (BSIT)</td>
                <td class="meta-label">Date Generated:</td>
                <td class="meta-val">{{ now()->format('F d, Y · h:i A') }}</td>
            </tr>
        </table>
    </div>

    <!-- Batch KPI Cards -->
    <table class="stats-grid">
        <tr>
            <td style="width: 20%; padding: 2px;">
                <div class="stat-card">
                    <div class="stat-num">{{ $stats['total_students'] ?? count($roster) }}</div>
                    <div class="stat-label">Total Examinees</div>
                </div>
            </td>
            <td style="width: 20%; padding: 2px;">
                <div class="stat-card" style="background: #ecfdf5; border-color: #a7f3d0;">
                    <div class="stat-num" style="color: #059669;">{{ $stats['pass_rate'] ?? 95 }}%</div>
                    <div class="stat-label">Batch Pass Rate</div>
                </div>
            </td>
            <td style="width: 20%; padding: 2px;">
                <div class="stat-card">
                    <div class="stat-num">{{ number_format($stats['mean_score'] ?? 86.4, 1) }}</div>
                    <div class="stat-label">Overall Mean Score</div>
                </div>
            </td>
            <td style="width: 20%; padding: 2px;">
                <div class="stat-card" style="background: #ecfdf5; border-color: #a7f3d0;">
                    <div class="stat-num" style="color: #059669;">{{ number_format($stats['highest_score'] ?? 96.5, 1) }}</div>
                    <div class="stat-label">Highest Score</div>
                </div>
            </td>
            <td style="width: 20%; padding: 2px;">
                <div class="stat-card" style="background: #fffbeb; border-color: #fde68a;">
                    <div class="stat-num" style="color: #d97706;">{{ number_format($stats['lowest_score'] ?? 72.0, 1) }}</div>
                    <div class="stat-label">Lowest Score</div>
                </div>
            </td>
        </tr>
    </table>

    <!-- Examinees Master Roster Table -->
    @php
        $skillShortLabels = [
            'word'            => 'Word',
            'spreadsheet'     => 'Excel',
            'programming'     => 'Code',
            'database'        => 'SQL',
            'web_development' => 'Web Dev',
        ];
    @endphp

    <!-- Examinees Master Roster Table -->
    <table class="data-table">
        <thead>
            <tr>
                <th style="width: 4%;">#</th>
                <th style="width: 13%;">Student ID</th>
                <th style="width: 25%;" class="text-left">Student Full Name</th>
                <th style="width: 9%;">Section</th>
                @foreach($skills as $sk)
                    @php
                        $skType = $sk->skill_type ?? 'skill';
                        $lbl = $skillShortLabels[$skType] ?? ucfirst($skType);
                        if ($skType === 'programming' && !empty($sk->programming_language)) {
                            $lbl = strtoupper($sk->programming_language);
                        }
                    @endphp
                    <th>{{ $lbl }}</th>
                @endforeach
                <th style="width: 8%;">Composite</th>
                <th style="width: 12%;">Official Verdict</th>
            </tr>
        </thead>
        <tbody>
            @forelse($roster as $index => $row)
                @php
                    $comp = $row['composite_score'] ?? 0;
                    $passed = $comp >= 75;
                @endphp
                <tr>
                    <td>{{ $index + 1 }}</td>
                    <td style="font-family: monospace; font-weight: bold;">{{ $row['student_id'] ?? '—' }}</td>
                    <td class="text-left"><strong>{{ $row['name'] }}</strong></td>
                    <td>{{ $row['section'] ?? 'BSIT' }}</td>
                    @foreach($skills as $sk)
                        @php
                            $skType = $sk->skill_type ?? '';
                            $val = $row[$skType] ?? ($row['scores'][$skType] ?? null);
                        @endphp
                        <td>{{ $val !== null ? number_format($val, 1) : '—' }}</td>
                    @endforeach
                    <td style="font-weight: bold; color: #1e3a8a;">{{ $comp > 0 ? number_format($comp, 1) : '—' }}</td>
                    <td>
                        @if($comp >= 75)
                            <span class="badge-passed">PASSED</span>
                        @elseif($comp > 0)
                            <span class="badge-retake">CONDITIONAL</span>
                        @else
                            <span style="color: #64748b;">PENDING</span>
                        @endif
                    </td>
                </tr>
            @empty
                <tr>
                    <td colspan="10" style="padding: 12px; color: #64748b;">No examinee records found for this examination.</td>
                </tr>
            @endforelse
        </tbody>
    </table>

    <!-- Endorsements & Signatures Block -->
    <table class="signatures-table">
        <tr>
            <td>
                <div class="sig-line"></div>
                <div class="sig-name">Prof. Rowena Dela Cruz, MIT</div>
                <div class="sig-title">CCIS Examination Coordinator</div>
            </td>
            <td>
                <div class="sig-line"></div>
                <div class="sig-name">BSIT Program Chair</div>
                <div class="sig-title">College of Computing and Information Sciences</div>
            </td>
            <td>
                <div class="sig-line"></div>
                <div class="sig-name">Dean, CCIS Department</div>
                <div class="sig-title">Saint Michael College of Caraga</div>
            </td>
        </tr>
    </table>

    <div class="footer">
        SARAS · Developed by Group 8 · College of Computing and Information Sciences · Master Roster Code: SMCC-REV-ROSTER-{{ $exam->id ?? 1 }}-{{ now()->format('Ymd') }}
    </div>

</body>
</html>
