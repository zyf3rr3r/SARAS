<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class DeterministicCheck extends Model
{
    protected $fillable = ['submission_id', 'check_type', 'status', 'details', 'score'];
    protected $casts = ['details' => 'array'];

    public function submission()
    {
        return $this->belongsTo(Submission::class);
    }
}
