<?php
namespace App\Models;

use App\Support\AssessmentScope;
use Illuminate\Database\Eloquent\Model;

class ExamSkill extends Model
{
    protected $fillable = ['exam_id', 'skill_type', 'programming_language', 'task_description', 'enabled'];

    protected $appends = ['allowed_extensions'];

    public function getAllowedExtensionsAttribute(): array
    {
        return AssessmentScope::formatsFor($this->skill_type, $this->programming_language);
    }

    public function exam() { return $this->belongsTo(Exam::class); }
}
