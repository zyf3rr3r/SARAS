<?php

namespace Tests\Feature;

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
        $this->assertStringContainsString('student_id,student_name,section,room,time_slot,date,instructor', $response->streamedContent());
        $this->assertStringContainsString('2022-01438', $response->streamedContent());
        $this->assertStringContainsString('Room 301', $response->streamedContent());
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
