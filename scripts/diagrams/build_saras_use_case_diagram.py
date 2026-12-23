"""
Build Publication-Grade UML Use Case Diagram for SARAS
Skill-Based Automated Revalida Assessment System
Saint Michael College of Caraga

Generates:
  1. saras-use-case-diagram.svg & saras-use-case-diagram.png (SARAS Edition)
  2. saras-use-case-diagram-literal.svg & saras-use-case-diagram-literal.png (Literal SMCC EDP Template Edition)
  3. saras-use-case-viewer.html (Interactive Pan & Zoom viewer with Edition Toggle)
"""

import os
import math
import subprocess
import shutil

def get_ellipse_point(cx, cy, rx, ry, target_x, target_y):
    """Computes exact intersection point on ellipse boundary facing (target_x, target_y)."""
    dx = target_x - cx
    dy = target_y - cy
    if dx == 0 and dy == 0:
        return cx, cy
    factor = 1.0 / math.sqrt((dx * dx) / (rx * rx) + (dy * dy) / (ry * ry))
    return cx + factor * dx, cy + factor * dy

def generate_svg(mode="saras"):
    W, H = 1600, 1020
    BX, BY, BW, BH = 265, 75, 1070, 850
    
    title_header = "2.5 Use Case Diagram"
    figure_caption = "Figure 4. Use Case Diagram"

    if mode == "saras":
        system_name_1 = "Skill-Based Automated Revalida Assessment System"
        system_name_2 = "Saint Michael College of Caraga"
        
        actor_labels = {
            "student": "Student",
            "personnel": "Faculty /\nProctor",
            "admin_staff": "Admin /\nEvaluator",
            "super_admin": "CCIS Program\nChair",
            "finance": "Finance /\nDean",
            "head_edp": "Head EDP /\nHRDO",
        }
        
        case_texts = {
            "login": ["Log in"],
            "submit_req": ["Submit Practical", "Revalida Output"],
            "upload_files": ["Upload Requirements /", "Supporting Files"],
            "sign_agreement": ["Sign Academic", "Integrity Pledge"],
            "track_status": ["Track Reference Number", "and Assessment Status"],
            "receive_notif": ["Receive Notifications"],
            "claim_completed": ["Claim Completed", "Rating Sheet / Score"],

            "login_approval": ["Login Approval"],
            "login_failed": ["Login Failed"],
            "select_type": ["Select Competency", "Domain"],
            "req_doc": ["Word Processing (.docx)"],
            "req_etarp": ["Spreadsheet Analysis (.xlsx)"],
            "reset_pw": ["Reset Password"],
            "gsuite": ["Gsuite"],
            "lms": ["LMS"],
            "req_id": ["Programming Code (.py/.c)"],
            "req_refund": ["Database Script (.sql)"],
            "req_wifi": ["Request Exam Extension"],

            "review_request": ["Review and Validate", "Submission"],
            "approve_reject": ["Approve / Reject", "Request"],
            "add_remarks": ["Add Remarks and", "Update Status"],
            "upload_approved": ["Upload Approved", "File or Rating Sheet"],
            "update_claim": ["Update Evaluation", "Status"],
            "manage_notif": ["Manage System", "Notifications"],
            "manage_ref_data": ["Manage School", "Reference Data"],
            "manage_accounts": ["Manage Accounts,", "Roles, and Signatures"],

            "manage_providers": ["Manage Rubric", "Benchmark Criteria"],
            "verify_refund": ["Verify Revalida", "Clearance"],
            "approve_wifi": ["Approve Exam", "Extension"],
        }
    else:
        # Literal SMCC EDP template matching reference image exactly
        system_name_1 = "Integrated Service Portal for Electronic Data Processing"
        system_name_2 = "Saint Michael College of Caraga"
        
        actor_labels = {
            "student": "Student",
            "personnel": "Personnel",
            "admin_staff": "Admin /\nEDP Staff",
            "super_admin": "Super\nAdmin",
            "finance": "Finance /\nCashier",
            "head_edp": "Head EDP /\nHRDO",
        }
        
        case_texts = {
            "login": ["Log in"],
            "submit_req": ["Submit Service", "Request"],
            "upload_files": ["Upload Requirements /", "Supporting Files"],
            "sign_agreement": ["Sign Document", "Agreement"],
            "track_status": ["Track Reference Number", "and Request Status"],
            "receive_notif": ["Receive", "Notifications"],
            "claim_completed": ["Claim Completed", "Request"],

            "login_approval": ["Login Approval"],
            "login_failed": ["Login Failed"],
            "select_type": ["Select Request Type"],
            "req_doc": ["Request Document Form"],
            "req_etarp": ["Request E-Tarp Design"],
            "reset_pw": ["Reset Password"],
            "gsuite": ["Gsuite"],
            "lms": ["LMS"],
            "req_id": ["Request ID Replacement"],
            "req_refund": ["Request Refund"],
            "req_wifi": ["Request Wi-Fi Extension"],

            "review_request": ["Review and Validate", "Request"],
            "approve_reject": ["Approve / Reject", "Request"],
            "add_remarks": ["Add Remarks and", "Update Status"],
            "upload_approved": ["Upload Approved", "File or Link"],
            "update_claim": ["Update Claim", "Status"],
            "manage_notif": ["Manage System", "Notifications"],
            "manage_ref_data": ["Manage School", "Reference Data"],
            "manage_accounts": ["Manage Accounts,", "Roles, and Signatures"],

            "manage_providers": ["Manage Agreement", "Providers"],
            "verify_refund": ["Verify Refund", "Clearance"],
            "approve_wifi": ["Approve Wi-Fi", "Extension"],
        }

    # Use case coordinates
    cases = {
        # Column 1: Left primary
        "login": {"cx": 415, "cy": 185, "rx": 80, "ry": 20, "lines": case_texts["login"]},
        "submit_req": {"cx": 415, "cy": 280, "rx": 90, "ry": 21, "lines": case_texts["submit_req"]},
        "upload_files": {"cx": 415, "cy": 375, "rx": 90, "ry": 21, "lines": case_texts["upload_files"]},
        "sign_agreement": {"cx": 415, "cy": 470, "rx": 88, "ry": 21, "lines": case_texts["sign_agreement"]},
        "track_status": {"cx": 415, "cy": 585, "rx": 94, "ry": 22, "lines": case_texts["track_status"]},
        "receive_notif": {"cx": 415, "cy": 680, "rx": 84, "ry": 20, "lines": case_texts["receive_notif"]},
        "claim_completed": {"cx": 415, "cy": 770, "rx": 88, "ry": 21, "lines": case_texts["claim_completed"]},

        # Column 2: Center-left breakdown
        "login_approval": {"cx": 685, "cy": 150, "rx": 80, "ry": 19, "lines": case_texts["login_approval"]},
        "login_failed": {"cx": 685, "cy": 215, "rx": 76, "ry": 19, "lines": case_texts["login_failed"]},
        "select_type": {"cx": 685, "cy": 280, "rx": 86, "ry": 20, "lines": case_texts["select_type"]},
        "req_doc": {"cx": 685, "cy": 365, "rx": 88, "ry": 20, "lines": case_texts["req_doc"]},
        "req_etarp": {"cx": 685, "cy": 435, "rx": 88, "ry": 20, "lines": case_texts["req_etarp"]},
        "reset_pw": {"cx": 685, "cy": 505, "rx": 86, "ry": 20, "lines": case_texts["reset_pw"]},
        "gsuite": {"cx": 605, "cy": 570, "rx": 48, "ry": 16, "lines": case_texts["gsuite"]},
        "lms": {"cx": 765, "cy": 570, "rx": 48, "ry": 16, "lines": case_texts["lms"]},
        "req_id": {"cx": 685, "cy": 635, "rx": 88, "ry": 20, "lines": case_texts["req_id"]},
        "req_refund": {"cx": 685, "cy": 700, "rx": 86, "ry": 20, "lines": case_texts["req_refund"]},
        "req_wifi": {"cx": 685, "cy": 765, "rx": 86, "ry": 20, "lines": case_texts["req_wifi"]},

        # Column 3: Center-right evaluation & admin
        "review_request": {"cx": 940, "cy": 185, "rx": 88, "ry": 21, "lines": case_texts["review_request"]},
        "approve_reject": {"cx": 940, "cy": 280, "rx": 86, "ry": 21, "lines": case_texts["approve_reject"]},
        "add_remarks": {"cx": 940, "cy": 370, "rx": 90, "ry": 21, "lines": case_texts["add_remarks"]},
        "upload_approved": {"cx": 940, "cy": 470, "rx": 88, "ry": 21, "lines": case_texts["upload_approved"]},
        "update_claim": {"cx": 940, "cy": 560, "rx": 84, "ry": 20, "lines": case_texts["update_claim"]},
        "manage_notif": {"cx": 940, "cy": 650, "rx": 88, "ry": 20, "lines": case_texts["manage_notif"]},
        "manage_ref_data": {"cx": 940, "cy": 740, "rx": 88, "ry": 20, "lines": case_texts["manage_ref_data"]},
        "manage_accounts": {"cx": 940, "cy": 835, "rx": 96, "ry": 21, "lines": case_texts["manage_accounts"]},

        # Column 4: Rightmost actions
        "manage_providers": {"cx": 1135, "cy": 470, "rx": 86, "ry": 21, "lines": case_texts["manage_providers"]},
        "verify_refund": {"cx": 1135, "cy": 665, "rx": 82, "ry": 20, "lines": case_texts["verify_refund"]},
        "approve_wifi": {"cx": 1135, "cy": 835, "rx": 82, "ry": 20, "lines": case_texts["approve_wifi"]},
    }

    # Actor coordinates
    actors = {
        "student": {"x": 140, "y": 280, "label": actor_labels["student"], "attach_x": 160, "attach_y": 280},
        "personnel": {"x": 140, "y": 645, "label": actor_labels["personnel"], "attach_x": 160, "attach_y": 645},
        "admin_staff": {"x": 1465, "y": 265, "label": actor_labels["admin_staff"], "attach_x": 1445, "attach_y": 265},
        "super_admin": {"x": 1465, "y": 510, "label": actor_labels["super_admin"], "attach_x": 1445, "attach_y": 510},
        "finance": {"x": 1465, "y": 700, "label": actor_labels["finance"], "attach_x": 1445, "attach_y": 700},
        "head_edp": {"x": 1465, "y": 855, "label": actor_labels["head_edp"], "attach_x": 1445, "attach_y": 855},
    }

    svg = []
    svg.append(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" style="background:#FFFFFF; font-family: -apple-system, BlinkMacSystemFont, \'Segoe UI\', Roboto, Helvetica, Arial, sans-serif;">')
    
    # Defs
    svg.append('''  <defs>
    <!-- Open Arrow Marker for <<include>> and <<extend>> -->
    <marker id="open-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto">
      <path d="M 1 2 L 8 5 L 1 8" fill="none" stroke="#000000" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" />
    </marker>
    <!-- Generalization Arrow (Hollow triangle) -->
    <marker id="triangle-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7.5" markerHeight="7.5" orient="auto">
      <polygon points="1,2 9,5 1,8" fill="#FFFFFF" stroke="#000000" stroke-width="1.2" />
    </marker>
  </defs>''')

    # Top Section Title (Academic Chapter Heading)
    svg.append(f'  <!-- Academic Header -->')
    svg.append(f'  <text x="65" y="48" fill="#000000" font-size="23" font-weight="800" letter-spacing="-0.3">{title_header}</text>')

    # System Boundary Box
    svg.append(f'  <!-- System Boundary -->')
    svg.append(f'  <rect x="{BX}" y="{BY}" width="{BW}" height="{BH}" fill="#FFFFFF" stroke="#000000" stroke-width="1.3" />')
    
    # System Titles (Centered inside boundary box)
    svg.append(f'  <text x="{BX + BW/2}" y="{BY + 32}" text-anchor="middle" fill="#000000" font-size="14.5" font-weight="700">{system_name_1}</text>')
    svg.append(f'  <text x="{BX + BW/2}" y="{BY + 50}" text-anchor="middle" fill="#000000" font-size="12.5" font-weight="500">{system_name_2}</text>')

    # Bottom Caption
    svg.append(f'  <!-- Caption -->')
    svg.append(f'  <text x="{BX + BW/2}" y="{BY + BH + 45}" text-anchor="middle" fill="#000000" font-size="17" font-weight="700" font-style="italic">{figure_caption}</text>')

    # ─────────────────────────────────────────────────────────────
    # ASSOCIATION LINES
    # ─────────────────────────────────────────────────────────────
    svg.append('  <!-- Association Lines (Actor to Use Case) -->')
    
    associations = [
        # Student -> Column 1
        ("student", "login"),
        ("student", "submit_req"),
        ("student", "upload_files"),
        ("student", "sign_agreement"),
        ("student", "track_status"),
        # Student -> Column 2 (Fanning across into specific request types)
        ("student", "req_doc"),
        ("student", "req_etarp"),
        ("student", "reset_pw"),
        ("student", "req_id"),
        ("student", "req_refund"),
        ("student", "req_wifi"),

        # Personnel -> Column 1
        ("personnel", "login"),
        ("personnel", "submit_req"),
        ("personnel", "upload_files"),
        ("personnel", "sign_agreement"),
        ("personnel", "track_status"),
        ("personnel", "claim_completed"),
        # Personnel -> Column 2
        ("personnel", "req_doc"),
        ("personnel", "req_etarp"),
        ("personnel", "reset_pw"),
        ("personnel", "req_id"),
        ("personnel", "req_refund"),
        ("personnel", "req_wifi"),

        # Admin / EDP Staff -> Column 3 & 4
        ("admin_staff", "review_request"),
        ("admin_staff", "approve_reject"),
        ("admin_staff", "add_remarks"),
        ("admin_staff", "upload_approved"),
        ("admin_staff", "manage_providers"),
        ("admin_staff", "update_claim"),

        # Super Admin -> Column 3 & 4
        ("super_admin", "manage_providers"),
        ("super_admin", "manage_notif"),
        ("super_admin", "manage_ref_data"),
        ("super_admin", "manage_accounts"),

        # Finance / Cashier
        ("finance", "verify_refund"),

        # Head EDP / HRDO
        ("head_edp", "approve_wifi"),
    ]

    for actor_id, case_id in associations:
        act = actors[actor_id]
        uc = cases[case_id]
        ax, ay = act["attach_x"], act["attach_y"]
        ux, uy = get_ellipse_point(uc["cx"], uc["cy"], uc["rx"], uc["ry"], ax, ay)
        svg.append(f'  <line x1="{ax:.1f}" y1="{ay:.1f}" x2="{ux:.1f}" y2="{uy:.1f}" stroke="#000000" stroke-width="1.1" />')

    # ─────────────────────────────────────────────────────────────
    # STEREOTYPE RELATIONSHIPS (<<include>> and <<extend>>)
    # ─────────────────────────────────────────────────────────────
    svg.append('  <!-- Stereotype Relationships (Include / Extend) -->')

    def draw_stereotype_arrow(from_id, to_id, label, label_pos=0.5, offset_y=-6, offset_x=0):
        c1 = cases[from_id]
        c2 = cases[to_id]
        x1, y1 = get_ellipse_point(c1["cx"], c1["cy"], c1["rx"], c1["ry"], c2["cx"], c2["cy"])
        x2, y2 = get_ellipse_point(c2["cx"], c2["cy"], c2["rx"], c2["ry"], c1["cx"], c1["cy"])
        
        lx = x1 + (x2 - x1) * label_pos + offset_x
        ly = y1 + (y2 - y1) * label_pos + offset_y

        out = []
        out.append(f'  <line x1="{x1:.1f}" y1="{y1:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" stroke="#000000" stroke-width="1.1" stroke-dasharray="4,3" marker-end="url(#open-arrow)" />')
        out.append(f'  <text x="{lx:.1f}" y="{ly:.1f}" text-anchor="middle" fill="#000000" font-size="9" font-weight="600" paint-order="stroke fill" stroke="#FFFFFF" stroke-width="3px">&lt;&lt;{label}&gt;&gt;</text>')
        return "\n".join(out)

    # login -> login_approval (<<include>>)
    svg.append(draw_stereotype_arrow("login", "login_approval", "include", label_pos=0.48, offset_y=-5))
    # login -> login_failed (<<extend>>)
    svg.append(draw_stereotype_arrow("login", "login_failed", "extend", label_pos=0.48, offset_y=-5))
    
    # submit_req -> select_type (<<include>>)
    svg.append(draw_stereotype_arrow("submit_req", "select_type", "include", label_pos=0.5, offset_y=-5))
    
    # select_type -> req_doc (<<include>>)
    svg.append(draw_stereotype_arrow("select_type", "req_doc", "include", label_pos=0.5, offset_x=28, offset_y=0))
    
    # track_status -> receive_notif (<<include>>)
    svg.append(draw_stereotype_arrow("track_status", "receive_notif", "include", label_pos=0.5, offset_x=26, offset_y=0))

    # review_request -> approve_reject (<<include>>)
    svg.append(draw_stereotype_arrow("review_request", "approve_reject", "include", label_pos=0.5, offset_x=26, offset_y=0))

    # approve_reject -> add_remarks (<<include>>)
    svg.append(draw_stereotype_arrow("approve_reject", "add_remarks", "include", label_pos=0.5, offset_x=26, offset_y=0))

    # add_remarks -> req_doc (<<extend>>)
    p1 = get_ellipse_point(cases["add_remarks"]["cx"], cases["add_remarks"]["cy"], cases["add_remarks"]["rx"], cases["add_remarks"]["ry"], cases["req_doc"]["cx"], cases["req_doc"]["cy"])
    p2 = get_ellipse_point(cases["req_doc"]["cx"], cases["req_doc"]["cy"], cases["req_doc"]["rx"], cases["req_doc"]["ry"], cases["add_remarks"]["cx"], cases["add_remarks"]["cy"])
    svg.append(f'  <line x1="{p1[0]:.1f}" y1="{p1[1]:.1f}" x2="{p2[0]:.1f}" y2="{p2[1]:.1f}" stroke="#000000" stroke-width="1.1" stroke-dasharray="4,3" marker-end="url(#open-arrow)" />')
    mid_x = (p1[0] + p2[0]) / 2
    mid_y = (p1[1] + p2[1]) / 2 - 5
    svg.append(f'  <text x="{mid_x:.1f}" y="{mid_y:.1f}" text-anchor="middle" fill="#000000" font-size="9" font-weight="600" paint-order="stroke fill" stroke="#FFFFFF" stroke-width="3px">&lt;&lt;extend&gt;&gt;</text>')

    # Dotted bracket line from approve_reject down to upload_approved
    bx_start = cases["approve_reject"]["cx"] - cases["approve_reject"]["rx"] - 8
    by_start = cases["approve_reject"]["cy"] + 6
    bx_turn = cases["approve_reject"]["cx"] - cases["approve_reject"]["rx"] - 25
    by_end = cases["upload_approved"]["cy"]
    bx_end = cases["upload_approved"]["cx"] - cases["upload_approved"]["rx"]
    svg.append(f'  <path d="M {bx_start} {by_start} L {bx_turn} {by_start} L {bx_turn} {by_end} L {bx_end} {by_end}" fill="none" stroke="#000000" stroke-width="1" stroke-dasharray="2,2" />')

    # Specialization: Gsuite and LMS -> Reset Password
    gsuite_x = cases["gsuite"]["cx"]
    gsuite_y = cases["gsuite"]["cy"] - cases["gsuite"]["ry"]
    lms_x = cases["lms"]["cx"]
    lms_y = cases["lms"]["cy"] - cases["lms"]["ry"]
    reset_x = cases["reset_pw"]["cx"]
    reset_bot = cases["reset_pw"]["cy"] + cases["reset_pw"]["ry"]
    
    branch_y = (gsuite_y + reset_bot) / 2
    svg.append(f'  <line x1="{gsuite_x}" y1="{gsuite_y}" x2="{gsuite_x}" y2="{branch_y}" stroke="#000000" stroke-width="1.1" />')
    svg.append(f'  <line x1="{lms_x}" y1="{lms_y}" x2="{lms_x}" y2="{branch_y}" stroke="#000000" stroke-width="1.1" />')
    svg.append(f'  <line x1="{gsuite_x}" y1="{branch_y}" x2="{lms_x}" y2="{branch_y}" stroke="#000000" stroke-width="1.1" />')
    svg.append(f'  <line x1="{reset_x}" y1="{branch_y}" x2="{reset_x}" y2="{reset_bot}" stroke="#000000" stroke-width="1.1" marker-end="url(#triangle-arrow)" />')

    # ─────────────────────────────────────────────────────────────
    # USE CASE OVALS & LABELS
    # ─────────────────────────────────────────────────────────────
    svg.append('  <!-- Use Case Ovals -->')
    for cid, uc in cases.items():
        cx, cy, rx, ry, lines = uc["cx"], uc["cy"], uc["rx"], uc["ry"], uc["lines"]
        svg.append(f'  <g id="uc-{cid}">')
        svg.append(f'    <ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" fill="#FFFFFF" stroke="#000000" stroke-width="1.2" />')
        
        if len(lines) == 1:
            svg.append(f'    <text x="{cx}" y="{cy + 4}" text-anchor="middle" fill="#000000" font-size="10.2" font-weight="500">{lines[0]}</text>')
        elif len(lines) == 2:
            svg.append(f'    <text x="{cx}" y="{cy - 2}" text-anchor="middle" fill="#000000" font-size="9.5" font-weight="500">{lines[0]}</text>')
            svg.append(f'    <text x="{cx}" y="{cy + 11}" text-anchor="middle" fill="#000000" font-size="9.5" font-weight="500">{lines[1]}</text>')
        elif len(lines) == 3:
            svg.append(f'    <text x="{cx}" y="{cy - 8}" text-anchor="middle" fill="#000000" font-size="9" font-weight="500">{lines[0]}</text>')
            svg.append(f'    <text x="{cx}" y="{cy + 4}" text-anchor="middle" fill="#000000" font-size="9" font-weight="500">{lines[1]}</text>')
            svg.append(f'    <text x="{cx}" y="{cy + 16}" text-anchor="middle" fill="#000000" font-size="9" font-weight="500">{lines[2]}</text>')
        svg.append('  </g>')

    # ─────────────────────────────────────────────────────────────
    # ACTORS (Stick figures)
    # ─────────────────────────────────────────────────────────────
    svg.append('  <!-- Actors (Stick Figures) -->')
    
    def draw_stick_actor(x, y, label):
        out = [f'  <g id="actor-{label.split()[0].lower()}">']
        head_r = 15
        head_cy = y - 40
        out.append(f'    <circle cx="{x}" cy="{head_cy}" r="{head_r}" fill="#FFFFFF" stroke="#000000" stroke-width="1.6" />')
        torso_top = head_cy + head_r
        torso_bot = y + 14
        out.append(f'    <line x1="{x}" y1="{torso_top}" x2="{x}" y2="{torso_bot}" stroke="#000000" stroke-width="1.6" />')
        arm_y = head_cy + 24
        out.append(f'    <line x1="{x - 22}" y1="{arm_y}" x2="{x + 22}" y2="{arm_y}" stroke="#000000" stroke-width="1.6" />')
        out.append(f'    <line x1="{x}" y1="{torso_bot}" x2="{x - 18}" y2="{torso_bot + 32}" stroke="#000000" stroke-width="1.6" />')
        out.append(f'    <line x1="{x}" y1="{torso_bot}" x2="{x + 18}" y2="{torso_bot + 32}" stroke="#000000" stroke-width="1.6" />')
        text_y = torso_bot + 48
        lines = label.split("\n")
        if len(lines) == 1:
            out.append(f'    <text x="{x}" y="{text_y}" text-anchor="middle" fill="#000000" font-size="11.5" font-weight="700">{lines[0]}</text>')
        else:
            for idx, ln in enumerate(lines):
                out.append(f'    <text x="{x}" y="{text_y + idx * 14}" text-anchor="middle" fill="#000000" font-size="11" font-weight="700">{ln}</text>')
        out.append('  </g>')
        return "\n".join(out)

    for aid, act in actors.items():
        svg.append(draw_stick_actor(act["x"], act["y"], act["label"]))

    svg.append('</svg>')
    return "\n".join(svg)

def render_png_with_chrome(svg_content, png_path, temp_html):
    html_content = f'''<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    * {{ box-sizing: border-box; margin: 0; padding: 0; }}
    body {{
      background-color: #FFFFFF;
      width: 1600px;
      height: 1020px;
      overflow: hidden;
    }}
  </style>
</head>
<body>
{svg_content}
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
        "--window-size=1600,1020",
        "--force-device-scale-factor=2",
        f"file:///{os.path.abspath(temp_html)}"
    ]
    subprocess.run(cmd, capture_output=True, text=True)

def main():
    workspace = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
    artifact_dir = r"C:\Users\gabri\.gemini\antigravity\brain\bd1d26bb-51e9-498c-b644-92e67740ef09"

    # 1. Generate SARAS Edition
    saras_svg = generate_svg(mode="saras")
    saras_svg_path = os.path.join(workspace, "saras-use-case-diagram.svg")
    saras_png_path = os.path.join(workspace, "saras-use-case-diagram.png")
    temp_html_1 = os.path.join(workspace, "render_use_case_saras.html")
    
    with open(saras_svg_path, "w", encoding="utf-8") as f:
        f.write(saras_svg)
    print(f"[OK] Written SARAS SVG: {saras_svg_path}")
    render_png_with_chrome(saras_svg, saras_png_path, temp_html_1)
    if os.path.exists(saras_png_path):
        print(f"[SUCCESS] Generated SARAS PNG: {saras_png_path} ({os.path.getsize(saras_png_path)/1024:.1f} KB)")
        shutil.copy2(saras_png_path, os.path.join(artifact_dir, "saras-use-case-diagram.png"))

    # 2. Generate Literal SMCC EDP Template Edition
    literal_svg = generate_svg(mode="literal")
    literal_svg_path = os.path.join(workspace, "saras-use-case-diagram-literal.svg")
    literal_png_path = os.path.join(workspace, "saras-use-case-diagram-literal.png")
    temp_html_2 = os.path.join(workspace, "render_use_case_literal.html")

    with open(literal_svg_path, "w", encoding="utf-8") as f:
        f.write(literal_svg)
    print(f"[OK] Written Literal SVG: {literal_svg_path}")
    render_png_with_chrome(literal_svg, literal_png_path, temp_html_2)
    if os.path.exists(literal_png_path):
        print(f"[SUCCESS] Generated Literal PNG: {literal_png_path} ({os.path.getsize(literal_png_path)/1024:.1f} KB)")
        shutil.copy2(literal_png_path, os.path.join(artifact_dir, "saras-use-case-diagram-literal.png"))

    # 3. Create interactive pan & zoom HTML viewer with Edition Switcher
    viewer_path = os.path.join(workspace, "saras-use-case-viewer.html")
    viewer_html = f'''<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Figure 4: SARAS Use Case Diagram — SMCC Research Paper</title>
  <style>
    * {{ box-sizing: border-box; margin: 0; padding: 0; }}
    body {{
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
      background: #F8FAFC;
      color: #0F172A;
      display: flex;
      flex-direction: column;
      height: 100vh;
      overflow: hidden;
    }}
    header {{
      background: #FFFFFF;
      border-bottom: 1px solid #E2E8F0;
      padding: 12px 24px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      box-shadow: 0 1px 3px rgba(0,0,0,0.05);
      z-index: 10;
    }}
    .title-group h1 {{
      font-size: 17px;
      font-weight: 800;
      color: #0F172A;
    }}
    .title-group p {{
      font-size: 12px;
      color: #64748B;
      margin-top: 2px;
    }}
    .toolbar {{
      display: flex;
      align-items: center;
      gap: 8px;
    }}
    .toggle-group {{
      display: flex;
      background: #E2E8F0;
      padding: 3px;
      border-radius: 8px;
      gap: 2px;
    }}
    .toggle-btn {{
      border: none;
      background: transparent;
      padding: 5px 12px;
      font-size: 12px;
      font-weight: 600;
      color: #475569;
      border-radius: 6px;
      cursor: pointer;
      transition: all 0.15s ease;
    }}
    .toggle-btn.active {{
      background: #FFFFFF;
      color: #1E3A8A;
      box-shadow: 0 1px 2px rgba(0,0,0,0.08);
      font-weight: 700;
    }}
    .btn {{
      background: #FFFFFF;
      border: 1px solid #CBD5E1;
      padding: 6px 12px;
      border-radius: 6px;
      font-size: 12px;
      font-weight: 600;
      color: #334155;
      cursor: pointer;
      display: flex;
      align-items: center;
      gap: 6px;
      text-decoration: none;
      transition: all 0.15s ease;
    }}
    .btn:hover {{
      background: #F1F5F9;
      border-color: #94A3B8;
      color: #0F172A;
    }}
    .btn-primary {{
      background: #1E3A8A;
      color: #FFFFFF;
      border-color: #1E3A8A;
    }}
    .btn-primary:hover {{
      background: #172554;
      border-color: #172554;
      color: #FFFFFF;
    }}
    .canvas-container {{
      flex: 1;
      position: relative;
      overflow: hidden;
      background: #EAEEF3;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: grab;
    }}
    .canvas-container:active {{
      cursor: grabbing;
    }}
    .canvas-wrapper {{
      transform-origin: 0 0;
      box-shadow: 0 10px 25px -5px rgba(0,0,0,0.1), 0 8px 10px -6px rgba(0,0,0,0.1);
      background: #FFFFFF;
    }}
    .badge {{
      background: #EFF6FF;
      color: #1E40AF;
      font-size: 11px;
      font-weight: 700;
      padding: 3px 8px;
      border-radius: 4px;
      border: 1px solid #BFDBFE;
    }}
    .view-saras, .view-literal {{
      display: block;
    }}
  </style>
</head>
<body>
  <header>
    <div class="title-group">
      <div style="display:flex; align-items:center; gap:8px;">
        <span class="badge">FIGURE 4</span>
        <h1>SARAS Use Case Diagram (UML 2.5)</h1>
      </div>
      <p>Saint Michael College of Caraga — College of Computing and Information Sciences</p>
    </div>
    
    <div class="toolbar">
      <div class="toggle-group">
        <button class="toggle-btn active" id="btn-saras" onclick="switchView('saras')">SARAS Edition</button>
        <button class="toggle-btn" id="btn-literal" onclick="switchView('literal')">SMCC EDP Template Edition</button>
      </div>
      <button class="btn" onclick="zoomIn()">Zoom In (+)</button>
      <button class="btn" onclick="zoomOut()">Zoom Out (-)</button>
      <button class="btn" onclick="resetZoom()">Fit View</button>
      <a class="btn btn-primary" id="download-png" href="saras-use-case-diagram.png" download>Download 300 DPI PNG</a>
      <a class="btn" id="download-svg" href="saras-use-case-diagram.svg" download>Download SVG</a>
    </div>
  </header>

  <div class="canvas-container" id="container">
    <div class="canvas-wrapper" id="wrapper">
      <div id="svg-saras">{saras_svg}</div>
      <div id="svg-literal" style="display:none;">{literal_svg}</div>
    </div>
  </div>

  <script>
    let currentMode = 'saras';
    const container = document.getElementById('container');
    const wrapper = document.getElementById('wrapper');
    const svgSaras = document.getElementById('svg-saras');
    const svgLiteral = document.getElementById('svg-literal');
    const btnSaras = document.getElementById('btn-saras');
    const btnLiteral = document.getElementById('btn-literal');
    const dlPng = document.getElementById('download-png');
    const dlSvg = document.getElementById('download-svg');

    function switchView(mode) {{
      currentMode = mode;
      if (mode === 'saras') {{
        svgSaras.style.display = 'block';
        svgLiteral.style.display = 'none';
        btnSaras.classList.add('active');
        btnLiteral.classList.remove('active');
        dlPng.href = 'saras-use-case-diagram.png';
        dlSvg.href = 'saras-use-case-diagram.svg';
      }} else {{
        svgSaras.style.display = 'none';
        svgLiteral.style.display = 'block';
        btnSaras.classList.remove('active');
        btnLiteral.classList.add('active');
        dlPng.href = 'saras-use-case-diagram-literal.png';
        dlSvg.href = 'saras-use-case-diagram-literal.svg';
      }}
    }}

    let scale = 0.85;
    let pointX = 0;
    let pointY = 0;
    let startX = 0;
    let startY = 0;
    let isPanning = false;

    function setTransform() {{
      wrapper.style.transform = `translate(${{pointX}}px, ${{pointY}}px) scale(${{scale}})`;
    }}

    function resetZoom() {{
      const cw = container.clientWidth;
      const ch = container.clientHeight;
      scale = Math.min(cw / 1650, ch / 1070);
      pointX = (cw - 1600 * scale) / 2;
      pointY = (ch - 1020 * scale) / 2;
      setTransform();
    }}

    function zoomIn() {{
      scale = Math.min(scale * 1.2, 3);
      setTransform();
    }}

    function zoomOut() {{
      scale = Math.max(scale / 1.2, 0.3);
      setTransform();
    }}

    container.addEventListener('wheel', (e) => {{
      e.preventDefault();
      const xs = (e.clientX - container.offsetLeft - pointX) / scale;
      const ys = (e.clientY - container.offsetTop - pointY) / scale;
      const delta = -e.deltaY;
      if (delta > 0) {{
        scale = Math.min(scale * 1.1, 3);
      }} else {{
        scale = Math.max(scale / 1.1, 0.3);
      }}
      pointX = e.clientX - container.offsetLeft - xs * scale;
      pointY = e.clientY - container.offsetTop - ys * scale;
      setTransform();
    }});

    container.addEventListener('mousedown', (e) => {{
      isPanning = true;
      startX = e.clientX - pointX;
      startY = e.clientY - pointY;
    }});

    window.addEventListener('mousemove', (e) => {{
      if (!isPanning) return;
      pointX = e.clientX - startX;
      pointY = e.clientY - startY;
      setTransform();
    }});

    window.addEventListener('mouseup', () => {{
      isPanning = false;
    }});

    window.addEventListener('resize', resetZoom);
    resetZoom();
  </script>
</body>
</html>'''

    with open(viewer_path, "w", encoding="utf-8") as f:
        f.write(viewer_html)
    print(f"[SUCCESS] Created Interactive Multi-Edition Viewer: {viewer_path}")

if __name__ == "__main__":
    main()
