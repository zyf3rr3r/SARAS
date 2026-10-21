<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>SARAS — Password Reset</title>
    <style>
        body { font-family: 'Segoe UI', Arial, sans-serif; background: #F6F7FB; margin: 0; padding: 0; }
        .wrapper { max-width: 560px; margin: 40px auto; background: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 2px 12px rgba(0,0,0,0.08); }
        .header { background: #1E3576; padding: 32px 40px; text-align: center; }
        .header h1 { color: #ffffff; font-size: 28px; font-weight: 800; margin: 0; letter-spacing: -0.5px; }
        .header h1 span { color: #F5D000; }
        .header p { color: rgba(255,255,255,0.7); font-size: 13px; margin: 6px 0 0; }
        .body { padding: 36px 40px; }
        .body p { color: #444; font-size: 15px; line-height: 1.6; margin: 0 0 16px; }
        .btn-wrap { text-align: center; margin: 28px 0; }
        .btn { display: inline-block; background: #2A4AA8; color: #ffffff !important; text-decoration: none; padding: 14px 36px; border-radius: 8px; font-size: 15px; font-weight: 600; border-bottom: 3px solid #F5D000; }
        .note { background: #F6F7FB; border-radius: 8px; padding: 14px 18px; font-size: 13px; color: #667085; margin-top: 20px; }
        .note code { background: #E4E7EE; padding: 2px 6px; border-radius: 4px; font-size: 12px; word-break: break-all; }
        .footer { border-top: 1px solid #E4E7EE; padding: 20px 40px; text-align: center; font-size: 12px; color: #9AA5B4; }
    </style>
</head>
<body>
    <div class="wrapper">
        <div class="header">
            <h1>SARAS<span>.</span></h1>
            <p>Saint Michael College of Caraga · CCIS</p>
        </div>
        <div class="body">
            <p>Hello, <strong>{{ $userName }}</strong>!</p>
            <p>We received a request to reset the password for your SARAS account. Click the button below to choose a new password. This link is valid for <strong>1 hour</strong>.</p>
            <div class="btn-wrap">
                <a href="{{ $resetUrl }}" class="btn">Reset My Password</a>
            </div>
            <div class="note">
                <p style="margin:0 0 8px;">If the button above doesn't work, copy and paste this link into your browser:</p>
                <code>{{ $resetUrl }}</code>
            </div>
            <p style="margin-top:20px;">If you did not request a password reset, you can safely ignore this email. Your password will not be changed.</p>
        </div>
        <div class="footer">
            SARAS · Developed by Group 8 · College of Computing and Information Sciences<br>
            Nasipit, Agusan del Norte · Lux Mundi · Sal Terrae
        </div>
    </div>
</body>
</html>
