<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class FinalScore extends Model
{
    protected $fillable = ['submission_id', 'rubric_score', 'ai_score', 'faculty_score', 'final_score', 'faculty_feedback', 'reviewed_by', 'status', 'confirmed_at'];

    public function submission() { return $this->belongsTo(Submission::class); }
    public function reviewer() { return $this->belongsTo(User::class, 'reviewed_by'); }
}
