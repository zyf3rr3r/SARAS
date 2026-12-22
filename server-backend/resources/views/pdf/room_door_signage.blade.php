<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta http-equiv="Content-Type" content="text/html; charset=utf-8"/>
    <title>SMCC CCIS Laboratory Door Signage & Workstation Allocations</title>
    <style>
        @page {
            margin: 25px 30px;
        }
        body {
            font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif;
            font-size: 10px;
            color: #1a202c;
            line-height: 1.35;
        }
        .header-table {
            width: 100%;
            border-bottom: 2px solid #1e3a8a;
            padding-bottom: 6px;
            margin-bottom: 12px;
        }
        .header-text {
            text-align: center;
        }
        .school-name {
            font-size: 14px;
            font-weight: bold;
            color: #1e3a8a;
            text-transform: uppercase;
        }
        .dept-name {
            font-size: 11px;
            font-weight: bold;
            color: #b45309;
            margin-top: 1px;
        }
        .doc-title {
            font-size: 13px;
            font-weight: bold;
            text-transform: uppercase;
            letter-spacing: 0.5px;
            margin-top: 4px;
            color: #0f172a;
        }
        
        .room-banner {
            background-color: #eff6ff;
            border: 1.5px solid #2563eb;
            border-radius: 4px;
            padding: 8px 12px;
            margin-bottom: 12px;
        }
        .room-title {
            font-size: 14px;
            font-weight: bold;
            color: #1e40af;
            text-transform: uppercase;
        }
        .room-meta {
            font-size: 10px;
            color: #475569;
            margin-top: 2px;
        }

        .data-table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 15px;
        }
        .data-table th {
            background-color: #1e3a8a;
            color: #ffffff;
            font-size: 9px;
            font-weight: bold;
            text-align: center;
            padding: 5px 6px;
            text-transform: uppercase;
            border: 1px solid #1e3a8a;
        }
        .data-table td {
            border: 1px solid #cbd5e1;
            padding: 5px 6px;
            font-size: 9px;
            text-align: center;
        }
        .data-table tr:nth-child(even) {
            background-color: #f8fafc;
        }
        .text-left {
            text-align: left !important;
        }
        
        .badge-pc {
            font-family: monospace;
            font-weight: bold;
            color: #1e3a8a;
            background: #dbeafe;
            padding: 1px 4px;
            border-radius: 3px;
        }
        .sig-box {
            height: 16px;
        }

        .signatures-table {
            width: 100%;
            margin-top: 15px;
            border-collapse: collapse;
        }
        .signatures-table td {
            width: 50%;
            text-align: center;
            vertical-align: bottom;
            padding: 0 20px;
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
            @include('pdf.partials.saras-logo')
            <td class="header-text">
                <div class="school-name">Saint Michael College of Caraga</div>
                <div class="dept-name">College of Computing and Information Sciences</div>
                <div class="doc-title">Official Laboratory Door Signage & Workstation Allocations</div>
            </td>
        </tr>
    </table>

    <!-- Room Banner -->
    <div class="room-banner">
        <table style="width: 100%;">
            <tr>
                <td>
                    <div class="room-title">{{ $room->name ?? 'Computer Laboratory 1' }}</div>
                    <div class="room-meta">
                        Time Window: <strong>{{ $room->time_slot ?? 'Not Scheduled' }}</strong> · 
                        Capacity: <strong>{{ $room->capacity ?? 'N/A' }} Workstations</strong>
                    </div>
                </td>
                <td style="text-align: right; vertical-align: middle;">
                    <div style="font-size: 10px; color: #475569;">Assigned Proctor / Evaluator:</div>
                    <div style="font-size: 11px; font-weight: bold; color: #1e3a8a;">
                        {{ $assignments->first()?->proctor?->name ?? $assignments->first()?->instructor?->name ?? 'Assigned Proctor Evaluator' }}
                    </div>
                </td>
            </tr>
        </table>
    </div>

    <!-- Seat-by-Seat Examinees Table -->
    <table class="data-table">
        <thead>
            <tr>
                <th style="width: 8%;">#</th>
                <th style="width: 20%;">Student ID</th>
                <th style="width: 34%;" class="text-left">Student Full Name</th>
                <th style="width: 14%;">Section</th>
                <th style="width: 12%;">Workstation</th>
                <th style="width: 12%;">Examinee Signature</th>
            </tr>
        </thead>
        <tbody>
            @forelse($assignments as $index => $a)
                <tr>
                    <td><span class="badge-pc">{{ $index + 1 }}</span></td>
                    <td style="font-family: monospace; font-weight: bold;">{{ $a->student_id }}</td>
                    <td class="text-left"><strong>{{ $a->student_name }}</strong></td>
                    <td>{{ $a->section ?? 'Unassigned' }}</td>
                    <td style="font-family: monospace; font-weight: bold; color: #1e3a8a;">
                        {{ $a->seat_number ? 'Seat ' . $a->seat_number : 'Terminal ' . ($index + 1) }}
                    </td>
                    <td><div class="sig-box"></div></td>
                </tr>
            @empty
                <tr>
                    <td colspan="6" style="padding: 12px; color: #64748b;">No examinee assignments found for this room.</td>
                </tr>
            @endforelse
        </tbody>
    </table>

    <!-- Signatures Block -->
    <table class="signatures-table">
        <tr>
            <td>
                <div class="sig-line"></div>
                <div class="sig-name">{{ $assignments->first()?->proctor?->name ?? $assignments->first()?->instructor?->name ?? 'Assigned Laboratory Proctor' }}</div>
                <div class="sig-title">Assigned Laboratory Proctor / Evaluator</div>
            </td>
            <td>
                <div class="sig-line"></div>
                <div class="sig-name">CCIS Examination Committee Chair</div>
                <div class="sig-title">Saint Michael College of Caraga</div>
            </td>
        </tr>
    </table>

    <div class="footer">
        SARAS · Developed by Group 8 · College of Computing and Information Sciences · Room Code: SMCC-ROOM-{{ $room->id ?? 1 }}-{{ now()->format('Ymd') }}
    </div>

</body>
</html>
