<?php

namespace Tests\Feature;

use App\Mail\PasswordResetMail;
use App\Models\Exam;
use App\Models\Room;
use App\Models\RoomAssignment;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

class StudentNumberLoginTest extends TestCase
{
    use RefreshDatabase;

    public function test_linked_student_signs_in_with_student_number_and_not_email(): void
    {
        $student = $this->user('student', 'student@smccnasipit.edu.ph');
        RoomAssignment::create([
            'student_id' => '2022-01438',
            'student_name' => $student->name,
            'student_user_id' => $student->id,
        ]);

        $this->postJson('/api/auth/login', [
            'identifier' => ' 2022-01438 ',
            'password' => 'password123',
        ])->assertOk()
            ->assertJsonPath('user.id', $student->id)
            ->assertJsonPath('user.role', 'student');

        $this->postJson('/api/auth/login', [
            'identifier' => 'student@smccnasipit.edu.ph',
            'password' => 'password123',
        ])->assertUnauthorized()
            ->assertExactJson(['error' => 'Invalid credentials']);
    }

    public function test_proctor_and_admin_continue_to_sign_in_with_email(): void
    {
        foreach (['proctor', 'admin'] as $role) {
            $user = $this->user($role, "{$role}@smccnasipit.edu.ph");

            $this->postJson('/api/auth/login', [
                'identifier' => strtoupper($user->email),
                'password' => 'password123',
            ])->assertOk()
                ->assertJsonPath('user.id', $user->id)
                ->assertJsonPath('user.role', $role);
        }
    }

    public function test_failed_student_number_logins_share_the_same_response(): void
    {
        $student = $this->user('student', 'linked@smccnasipit.edu.ph');
        RoomAssignment::create([
            'student_id' => '2022-01438',
            'student_name' => $student->name,
            'student_user_id' => $student->id,
        ]);
        RoomAssignment::create([
            'student_id' => '2022-09999',
            'student_name' => 'Unlinked Student',
        ]);

        foreach ([
            ['identifier' => '2022-01438', 'password' => 'wrong-password'],
            ['identifier' => '2022-00000', 'password' => 'password123'],
            ['identifier' => '2022-09999', 'password' => 'password123'],
        ] as $credentials) {
            $this->postJson('/api/auth/login', $credentials)
                ->assertUnauthorized()
                ->assertExactJson(['error' => 'Invalid credentials']);
        }
    }

    public function test_registered_student_can_sign_in_with_student_number(): void
    {
        $room = Room::create(['name' => 'Lab A', 'capacity' => 20]);
        $exam = Exam::create(['name' => 'Practical', 'code' => 'LOGIN-1', 'status' => 'active']);
        RoomAssignment::create([
            'student_id' => '2023-00123',
            'student_name' => 'Registering Student',
            'room_id' => $room->id,
            'exam_id' => $exam->id,
        ]);

        $this->postJson('/api/auth/register', [
            'student_id' => '2023-00123',
            'name' => 'Registering Student',
            'email' => '2023-00123@smccnasipit.edu.ph',
            'password' => 'password123',
            'password_confirmation' => 'password123',
        ])->assertOk();

        $this->postJson('/api/auth/login', [
            'identifier' => '2023-00123',
            'password' => 'password123',
        ])->assertOk()
            ->assertJsonPath('user.email', '2023-00123@smccnasipit.edu.ph')
            ->assertJsonPath('user.role', 'student');
    }

    public function test_unauthenticated_lookup_masks_pii_and_rejects_mismatched_identity(): void
    {
        $room = Room::create(['name' => 'Lab B', 'capacity' => 20]);
        $exam = Exam::create(['name' => 'Practical', 'code' => 'LOOKUP-1', 'status' => 'active']);
        RoomAssignment::create([
            'student_id'   => '2023-00777',
            'student_name' => 'Maria Angelica Sabornido',
            'room_id'      => $room->id,
            'exam_id'      => $exam->id,
        ]);

        // Unverified lookup masks the student's full name
        $this->postJson('/api/auth/register/lookup', [
            'student_id' => '2023-00777',
        ])->assertOk()
            ->assertJsonPath('identity_verified', false)
            ->assertJsonPath('student_name', 'M**** A**** S****');

        // Mismatched name is rejected
        $this->postJson('/api/auth/register/lookup', [
            'student_id' => '2023-00777',
            'full_name'  => 'Wrong Person',
        ])->assertStatus(422);

        $this->postJson('/api/auth/register', [
            'student_id'            => '2023-00777',
            'name'                  => 'Wrong Person',
            'email'                 => '2023-00777@smccnasipit.edu.ph',
            'password'              => 'password123',
            'password_confirmation' => 'password123',
        ])->assertStatus(422);

        // Verified name returns unmasked name and allows registration
        $this->postJson('/api/auth/register/lookup', [
            'student_id' => '2023-00777',
            'full_name'  => 'Maria Sabornido',
        ])->assertOk()
            ->assertJsonPath('identity_verified', true)
            ->assertJsonPath('student_name', 'Maria Angelica Sabornido');
    }

    public function test_student_email_still_starts_password_recovery(): void
    {
        Mail::fake();
        $student = $this->user('student', 'recovery@smccnasipit.edu.ph');

        $this->postJson('/api/auth/forgot-password', [
            'email' => $student->email,
        ])->assertOk()
            ->assertJsonPath('message', 'If that email exists, a reset link has been sent.');

        Mail::assertSent(PasswordResetMail::class, fn (PasswordResetMail $mail) => $mail->hasTo($student->email));
    }

    private function user(string $role, string $email): User
    {
        return User::create([
            'name' => ucfirst($role) . ' User',
            'email' => $email,
            'password' => 'password123',
            'role' => $role,
        ]);
    }
}
