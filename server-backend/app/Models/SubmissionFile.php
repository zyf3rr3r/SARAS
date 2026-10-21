<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class SubmissionFile extends Model
{
    protected $fillable = ['submission_id', 'file_type', 'file_path', 'original_name', 'file_size', 'mime_type', 'file_hash_sha256'];

    public function submission() { return $this->belongsTo(Submission::class); }
}
