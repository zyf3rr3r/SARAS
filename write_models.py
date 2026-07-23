#!/usr/bin/env python3
"""Write all SARAS Laravel models with relationships."""
import os

base = "/home/ubuntu/SARAS/server-backend/app/Models"

models = {}

models["Exam.php"] = '''<?php
namespace App\\Models;

use Illuminate\\Database\\Eloquent\\Model;
use Illuminate\\Database\\Eloquent\\Factories\\HasFactory;

class Exam extends Model
{
    use HasFactory;

    protected $fillable = [\'name\', \'code\', \'year_level\', \'date\', \'deadline\', \'status\', \'created_by\'];

    public function skills() { return $this->hasMany(ExamSkill::class); }
    public function submissions() { return $this->hasMany(Submission::class); }
    public function rubrics() { return $this->hasMany(Rubric::class); }
    public function creator() { return $this->belongsTo(User::class, \'created_by\'); }
}
'''

models["ExamSkill.php"] = '''<?php
namespace App\\Models;

use Illuminate\\Database\\Eloquent\\Model;

class ExamSkill extends Model
{
    protected $fillable = [\'exam_id\', \'skill_type\', \'task_description\', \'enabled\'];

    public function exam() { return $this->belongsTo(Exam::class); }
}
'''

models["Submission.php"] = '''<?php
namespace App\\Models;

use Illuminate\\Database\\Eloquent\\Model;
use Illuminate\\Database\\Eloquent\\Factories\\HasFactory;

class Submission extends Model
{
    use HasFactory;

    protected $fillable = [\'student_id\', \'exam_id\', \'skill_area\', \'status\', \'submitted_at\'];

    public function student() { return $this->belongsTo(User::class, \'student_id\'); }
    public function exam() { return $this->belongsTo(Exam::class); }
    public function files() { return $this->hasMany(SubmissionFile::class); }
    public function deterministicChecks() { return $this->hasMany(DeterministicCheck::class); }
    public function aiAssessment() { return $this->hasOne(AiAssessment::class); }
    public function finalScore() { return $this->hasOne(FinalScore::class); }
}
'''

models["SubmissionFile.php"] = '''<?php
namespace App\\Models;

use Illuminate\\Database\\Eloquent\\Model;

class SubmissionFile extends Model
{
    protected $fillable = [\'submission_id\', \'file_type\', \'file_path\', \'original_name\', \'file_size\', \'mime_type\'];

    public function submission() { return $this->belongsTo(Submission::class); }
}
'''

models["Rubric.php"] = '''<?php
namespace App\\Models;

use Illuminate\\Database\\Eloquent\\Model;

class Rubric extends Model
{
    protected $fillable = [\'exam_id\', \'created_by\', \'version\', \'name\'];

    public function exam() { return $this->belongsTo(Exam::class); }
    public function criteria() { return $this->hasMany(RubricCriterion::class); }
    public function creator() { return $this->belongsTo(User::class, \'created_by\'); }
}
'''

models["RubricCriterion.php"] = '''<?php
namespace App\\Models;

use Illuminate\\Database\\Eloquent\\Model;

class RubricCriterion extends Model
{
    protected $fillable = [\'rubric_id\', \'skill_type\', \'criteria\', \'description\', \'max_points\', \'weight\'];

    public function rubric() { return $this->belongsTo(Rubric::class); }
}
'''

models["DeterministicCheck.php"] = '''<?php
namespace App\\Models;

use Illuminate\\Database\\Eloquent\\Model;

class DeterministicCheck extends Model
{
    protected $fillable = [\'submission_id\', \'check_type\', \'status\', \'details\', \'score\'];
    protected $casts = [\'details\' => \'array\'];

    public function submission() { return $this->belongsTo(Submission::class); }
}
'''

models["AiAssessment.php"] = '''<?php
namespace App\\Models;

use Illuminate\\Database\\Eloquent\\Model;

class AiAssessment extends Model
{
    protected $fillable = [\'submission_id\', \'model_used\', \'score\', \'confidence\', \'feedback\', \'rubric_breakdown\', \'assessed_at\'];
    protected $casts = [\'rubric_breakdown\' => \'array\'];

    public function submission() { return $this->belongsTo(Submission::class); }
}
'''

models["FinalScore.php"] = '''<?php
namespace App\\Models;

use Illuminate\\Database\\Eloquent\\Model;

class FinalScore extends Model
{
    protected $fillable = [\'submission_id\', \'rubric_score\', \'ai_score\', \'faculty_score\', \'final_score\', \'faculty_feedback\', \'reviewed_by\', \'status\', \'confirmed_at\'];

    public function submission() { return $this->belongsTo(Submission::class); }
    public function reviewer() { return $this->belongsTo(User::class, \'reviewed_by\'); }
}
'''

models["AuditLog.php"] = '''<?php
namespace App\\Models;

use Illuminate\\Database\\Eloquent\\Model;

class AuditLog extends Model
{
    protected $fillable = [\'user_id\', \'action\', \'resource_type\', \'resource_id\', \'old_values\', \'new_values\', \'ip_address\', \'user_agent\'];
    protected $casts = [\'old_values\' => \'array\', \'new_values\' => \'array\'];

    public function user() { return $this->belongsTo(User::class); }
}
'''

models["Room.php"] = '''<?php
namespace App\\Models;

use Illuminate\\Database\\Eloquent\\Model;

class Room extends Model
{
    protected $fillable = [\'name\', \'capacity\', \'time_slot\'];

    public function assignments() { return $this->hasMany(RoomAssignment::class); }
}
'''

models["Instructor.php"] = '''<?php
namespace App\\Models;

use Illuminate\\Database\\Eloquent\\Model;

class Instructor extends Model
{
    protected $fillable = [\'name\', \'department\', \'email\'];

    public function assignments() { return $this->hasMany(RoomAssignment::class); }
}
'''

models["RoomAssignment.php"] = '''<?php
namespace App\\Models;

use Illuminate\\Database\\Eloquent\\Model;

class RoomAssignment extends Model
{
    protected $fillable = [\'student_id\', \'student_name\', \'section\', \'room_id\', \'instructor_id\', \'time_slot\', \'date\'];

    public function room() { return $this->belongsTo(Room::class); }
    public function instructor() { return $this->belongsTo(Instructor::class); }
}
'''

models["Role.php"] = '''<?php
namespace App\\Models;

use Illuminate\\Database\\Eloquent\\Model;

class Role extends Model
{
    protected $fillable = [\'name\', \'description\'];
}
'''

for filename, content in models.items():
    path = os.path.join(base, filename)
    with open(path, 'w') as f:
        f.write(content)
    print(f"Written: {filename}")

print("All models written!")
