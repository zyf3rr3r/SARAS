<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>SARAS — Official Revalida Results Released</title>
    <style>
        body { font-family: 'Segoe UI', Arial, sans-serif; background: #F6F7FB; margin: 0; padding: 0; }
        .wrapper { max-width: 580px; margin: 35px auto; background: #ffffff; border-radius: 14px; overflow: hidden; box-shadow: 0 4px 16px rgba(0,0,0,0.06); }
        .header { background: #1E3576; padding: 32px 40px; text-align: center; }
        .header h1 { color: #ffffff; font-size: 26px; font-weight: 800; margin: 0; letter-spacing: -0.5px; }
        .header h1 span { color: #F5D000; }
        .header p { color: rgba(255,255,255,0.75); font-size: 12.5px; margin: 6px 0 0; }
        .body { padding: 36px 40px; }
        .body p { color: #334155; font-size: 14px; line-height: 1.6; margin: 0 0 16px; }
        
        .score-box {
            background: #F8FAFC;
            border: 1.5px solid #2A4AA8;
            border-radius: 10px;
            padding: 20px;
            text-align: center;
            margin: 24px 0;
        }
        .score-val {
            font-size: 32px;
            font-weight: 800;
            color: #1E3576;
            font-family: monospace;
        }
        .score-verdict {
            display: inline-block;
            background: #DCFCE7;
            color: #15803D;
            font-size: 11px;
            font-weight: bold;
            padding: 4px 12px;
            border-radius: 20px;
            margin-top: 6px;
            text-transform: uppercase;
        }
        
        .btn-wrap { text-align: center; margin: 28px 0; }
        .btn { display: inline-block; background: #2A4AA8; color: #ffffff !important; text-decoration: none; padding: 13px 32px; border-radius: 8px; font-size: 14px; font-weight: 700; border-bottom: 3px solid #F5D000; }
        
        .remarks { background: #EFF6FF; border-left: 4px solid #2A4AA8; padding: 12px 16px; border-radius: 0 8px 8px 0; font-size: 13px; color: #1E3576; margin-top: 15px; }
        .footer { border-top: 1px solid #E4E7EE; padding: 20px 40px; text-align: center; font-size: 11.5px; color: #94A3B8; }
    </style>
</head>
<body>
    <div class="wrapper">
        <div class="header">
            <h1>SARAS<span>.</span></h1>
            <p>Saint Michael College of Caraga · College of Computing and Information Sciences</p>
        </div>
        <div class="body">
            <p>Hello, <strong>{{ $submission->student->name ?? 'Examinee' }}</strong>!</p>
            <p>Your official practical competency assessment for <strong>{{ strtoupper($submission->skill_area) }}</strong> has been officially confirmed and released by the examination committee.</p>
            
            <div class="score-box">
                <div style="font-size: 11px; font-weight: bold; color: #64748B; text-transform: uppercase;">Official Revalida Score</div>
                <div class="score-val">{{ number_format($finalScore->final_score ?? 0, 1) }} / 100</div>
                @php
                    $sc = $finalScore->final_score ?? 0;
                    $verdict = $sc >= 85 ? 'PASSED (EXEMPLARY)' : ($sc >= 75 ? 'PASSED (COMPETENT)' : 'CONDITIONAL / RETAKE');
                @endphp
                <div class="score-verdict">{{ $verdict }}</div>
            </div>

            @if(!empty($finalScore->faculty_feedback))
                <div class="remarks">
                    <strong>Faculty Evaluator Remarks:</strong><br>
                    {{ $finalScore->faculty_feedback }}
                </div>
            @endif

            <div class="btn-wrap">
                <a href="{{ $resultsUrl }}" class="btn">View Breakdown & Download Official PDF</a>
            </div>

            <p style="font-size: 12px; color: #64748B; margin-top: 20px;">
                You may log into the SARAS portal anytime to view your complete deterministic evidence logs and export your official institutional grade sheet.
            </p>
        </div>
        <div class="footer">
            &copy; {{ date('Y') }} Saint Michael College of Caraga · CCIS Examination Committee<br>
            Nasipit, Agusan del Norte, Philippines · PACUCOA Level II
        </div>
    </div>
</body>
</html>
