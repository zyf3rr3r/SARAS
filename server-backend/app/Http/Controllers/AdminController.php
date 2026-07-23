<?php
namespace App\Http\Controllers;

use App\Models\AuditLog;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

class AdminController extends Controller
{
    public function auditLogs(Request $request)
    {
        $logs = AuditLog::with('user')->latest()->paginate(50);
        return response()->json($logs);
    }

    public function auditLog($id)
    {
        return response()->json(AuditLog::with('user')->findOrFail($id));
    }

    public function users()
    {
        return response()->json(User::select(['id', 'name', 'email', 'role', 'created_at'])->get());
    }

    public function createUser(Request $request)
    {
        $user = User::create([
            'name'     => $request->name,
            'email'    => $request->email,
            'password' => Hash::make($request->password),
            'role'     => $request->role ?? 'student',
        ]);
        return response()->json($user, 201);
    }

    public function updateUser(Request $request, $id)
    {
        $user = User::findOrFail($id);
        $data = $request->only(['name', 'email', 'role']);
        if ($request->has('password')) $data['password'] = Hash::make($request->password);
        $user->update($data);
        return response()->json($user);
    }

    public function deleteUser($id)
    {
        User::findOrFail($id)->delete();
        return response()->json(['message' => 'User deleted']);
    }
}
