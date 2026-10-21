<?php

namespace Tests\Feature;

use App\Models\Exam;
use App\Models\Room;
use App\Models\RoomAssignment;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Tests\TestCase;

class AdminUserManagementAndCsvTest extends TestCase
{
    use RefreshDatabase;

    private function createAdmin(): User
    {
        return User::factory()->create([
            'email' => 'admin_test@smccnasipit.edu.ph',
            'role' => 'admin',
        ]);
    }

    public function test_admin_can_create_student_with_student_id_and_links_room_assignment(): void
    {
        $admin = $this->createAdmin();

        $assignment = RoomAssignment::create([
            'student_id' => '2022-09999',
            'student_name' => 'Pending Student',
        ]);

        $response = $this->actingAs($admin, 'api')->postJson('/api/admin/users', [
            'name' => 'Pending Student',
            'email' => 'pstudent@smccnasipit.edu.ph',
            'student_id' => '2022-09999',
            'role' => 'student',
            'password' => 'password123',
        ]);

        $response->assertCreated();
        $this->assertEquals('2022-09999', $response->json('student_id'));

        $this->assertDatabaseHas('users', [
            'email' => 'pstudent@smccnasipit.edu.ph',
            'student_id' => '2022-09999',
            'role' => 'student',
        ]);

        $this->assertEquals($response->json('id'), $assignment->fresh()->student_user_id);
    }

    public function test_admin_can_update_student_id(): void
    {
        $admin = $this->createAdmin();
        $student = User::factory()->create([
            'email' => 'update_student@smccnasipit.edu.ph',
            'role' => 'student',
            'student_id' => '2022-00001',
        ]);

        $response = $this->actingAs($admin, 'api')->putJson("/api/admin/users/{$student->id}", [
            'student_id' => '2022-00002',
        ]);

        $response->assertOk();
        $this->assertEquals('2022-00002', $response->json('student_id'));
        $this->assertEquals('2022-00002', $student->fresh()->student_id);
    }

    public function test_admin_can_download_user_template_csv(): void
    {
        $admin = $this->createAdmin();

        $response = $this->actingAs($admin, 'api')->get('/api/admin/users/template-csv');

        $response->assertOk();
        $response->assertHeader('Content-Type', 'text/csv; charset=UTF-8');
        $this->assertStringContainsString('student_id,name,email,role,password', $response->streamedContent());
        $this->assertStringContainsString('2022-01438', $response->streamedContent());
        $this->assertStringContainsString('fferrer@smccnasipit.edu.ph', $response->streamedContent());
    }

    public function test_admin_can_download_room_assignment_template_csv(): void
    {
        $admin = $this->createAdmin();

        $response = $this->actingAs($admin, 'api')->get('/api/admin/room-assignments/template-csv');

        $response->assertOk();
        $response->assertHeader('Content-Type', 'text/csv; charset=UTF-8');
        $this->assertStringContainsString('student_id,student_name,program,year_level,section,room,time_slot,date,instructor', $response->streamedContent());
        $this->assertStringContainsString('2022-01438', $response->streamedContent());
        $this->assertStringContainsString('Room 301', $response->streamedContent());
    }

    public function test_room_assignment_import_stores_explicit_academic_fields_and_infers_legacy_sections(): void
    {
        $admin = $this->createAdmin();
        $room = Room::create(['name' => 'Academic Filter Lab', 'capacity' => 20]);
        $exam = Exam::create(['name' => 'Academic Filter Exam', 'code' => 'FILTER-1', 'status' => 'active']);
        $csvContent = implode("\n", [
            'student_id,student_name,program,year_level,section',
            'S-EXPLICIT,Explicit Student,BSCS,2,BSCS 2-A',
            'S-LEGACY,Legacy Student,,,BLIS-3B',
            'S-LEGACY-SPACE,Legacy Space Student,,,BSIT 4-A',
            'S-BAD,Bad Student,BSED,5,BSED 5-A',
        ]);

        $response = $this->actingAs($admin, 'api')->post('/api/admin/room-assignments/upload', [
            'file' => UploadedFile::fake()->createWithContent('assignments.csv', $csvContent),
            'exam_id' => $exam->id,
            'room_id' => $room->id,
        ]);

        $response->assertOk()->assertJsonPath('imported', 3)->assertJsonCount(1, 'warnings');
        $this->assertDatabaseHas('room_assignments', [
            'student_id' => 'S-EXPLICIT',
            'program' => 'BSCS',
            'year_level' => 2,
        ]);
        $this->assertDatabaseHas('room_assignments', [
            'student_id' => 'S-LEGACY',
            'program' => 'BLIS',
            'year_level' => 3,
        ]);
        $this->assertDatabaseHas('room_assignments', [
            'student_id' => 'S-LEGACY-SPACE',
            'program' => 'BSIT',
            'year_level' => 4,
        ]);
        $this->assertDatabaseMissing('room_assignments', ['student_id' => 'S-BAD']);
    }

    public function test_admin_can_bulk_import_users_via_csv(): void
    {
        $admin = $this->createAdmin();

        $assignment = RoomAssignment::create([
            'student_id' => '2022-05555',
            'student_name' => 'CSV Student',
        ]);

        $csvContent = implode("\n", [
            'student_id,name,email,role,password',
            '2022-05555,CSV Student,csv_student@smccnasipit.edu.ph,student,student123',
            ',CSV Proctor,csv_proctor@smccnasipit.edu.ph,proctor,proctor123',
        ]);

        $file = UploadedFile::fake()->createWithContent('users.csv', $csvContent);

        $response = $this->actingAs($admin, 'api')->post('/api/admin/users/bulk-import', [
            'file' => $file,
        ]);

        $response->assertOk();
        $response->assertJsonPath('imported', 2);
        $response->assertJsonPath('created', 2);

        $this->assertDatabaseHas('users', [
            'email' => 'csv_student@smccnasipit.edu.ph',
            'student_id' => '2022-05555',
            'role' => 'student',
        ]);

        $this->assertDatabaseHas('users', [
            'email' => 'csv_proctor@smccnasipit.edu.ph',
            'role' => 'proctor',
        ]);

        $importedStudent = User::where('email', 'csv_student@smccnasipit.edu.ph')->first();
        $this->assertEquals($importedStudent->id, $assignment->fresh()->student_user_id);
    }
}
