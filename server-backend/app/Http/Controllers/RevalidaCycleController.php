<?php

namespace App\Http\Controllers;

use App\Models\AuditLog;
use App\Models\RevalidaCycle;
use App\Models\StudentRevalidaAssignment;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class RevalidaCycleController extends Controller
{
    /**
     * List all Revalida cycles.
     */
    public function index(Request $request)
    {
        $query = RevalidaCycle::query()->orderBy('start_date', 'desc')->orderBy('id', 'desc');

        if ($request->boolean('active_only')) {
            $query->where('is_active', true);
        }

        return response()->json($query->get());
    }

    /**
     * Returns cycles available to the currently authenticated user.
     * Students receive only cycles they are authorized to access.
     * Proctors and Administrators receive all available cycles.
     */
    public function myCycles(Request $request)
    {
        $user = auth('api')->user();

        if (!$user) {
            return response()->json(['message' => 'Unauthenticated.'], 401);
        }

        if (in_array($user->role, ['proctor', 'admin'])) {
            return response()->json(
                RevalidaCycle::query()->orderBy('start_date', 'desc')->orderBy('id', 'desc')->get()
            );
        }

        // Student role: only assigned cycles or historical cycles with submissions
        $assignedCycleIds = StudentRevalidaAssignment::where('student_id', $user->id)
            ->pluck('revalida_cycle_id')
            ->toArray();

        $cycles = RevalidaCycle::whereIn('id', $assignedCycleIds)
            ->orderBy('start_date', 'desc')
            ->get();

        // If no explicit assignment exists yet, fall back to the currently active cycle
        if ($cycles->isEmpty()) {
            $activeCycle = RevalidaCycle::activeCycle();
            if ($activeCycle) {
                StudentRevalidaAssignment::firstOrCreate(
                    [
                        'student_id'        => $user->id,
                        'revalida_cycle_id' => $activeCycle->id,
                    ],
                    [
                        'status' => 'assigned',
                    ]
                );
                $cycles = collect([$activeCycle]);
            }
        }

        return response()->json($cycles);
    }

    /**
     * Validates whether a student user has legitimate authorization to access a given cycle.
     */
    public function checkAccess(Request $request)
    {
        $user = auth('api')->user();

        if (!$user) {
            return response()->json(['message' => 'Unauthenticated.'], 401);
        }

        $cycleId = $request->query('cycle_id');
        $cycleLabel = $request->query('school_year_label');

        $cycle = null;
        if ($cycleId) {
            $cycle = RevalidaCycle::find($cycleId);
        } elseif ($cycleLabel) {
            $cycle = RevalidaCycle::where('school_year_label', $cycleLabel)->first();
        }

        if (!$cycle) {
            return response()->json([
                'authorized' => false,
                'message'    => 'Revalida School Year not found.',
            ], 404);
        }

        // Proctors and Admins are always authorized
        if (in_array($user->role, ['proctor', 'admin'])) {
            return response()->json([
                'authorized' => true,
                'cycle'      => $cycle,
            ]);
        }

        // Student validation against assigned record
        $isAssigned = StudentRevalidaAssignment::where('student_id', $user->id)
            ->where('revalida_cycle_id', $cycle->id)
            ->exists();

        if (!$isAssigned) {
            AuditLog::create([
                'user_id'       => $user->id,
                'action'        => 'school_year_access_denied',
                'resource_type' => 'RevalidaCycle',
                'resource_id'   => $cycle->id,
                'details'       => 'Unauthorized attempt to access ' . $cycle->school_year_label,
            ]);

            return response()->json([
                'authorized' => false,
                'message'    => 'You are not assigned to the selected Revalida School Year. Please choose your assigned School Year or contact your Proctor/Administrator.',
            ], 403);
        }

        return response()->json([
            'authorized' => true,
            'cycle'      => $cycle,
        ]);
    }

    /**
     * Create a new Revalida Cycle (Admin only).
     */
    public function store(Request $request)
    {
        abort_unless(auth('api')->user()?->role === 'admin', 403, 'Administrator access required.');

        $validator = Validator::make($request->all(), [
            'school_year_label' => 'required|string|unique:revalida_cycles,school_year_label|max:100',
            'start_date'        => 'nullable|date',
            'end_date'          => 'nullable|date|after_or_equal:start_date',
            'status'            => 'nullable|in:active,inactive,archived',
            'is_active'         => 'nullable|boolean',
            'description'       => 'nullable|string|max:1000',
        ]);

        if ($validator->fails()) {
            return response()->json($validator->errors(), 422);
        }

        $data = $validator->validated();

        if (!empty($data['is_active']) && $data['is_active']) {
            RevalidaCycle::where('is_active', true)->update(['is_active' => false]);
            $data['status'] = 'active';
        }

        $cycle = RevalidaCycle::create($data);

        AuditLog::create([
            'user_id'       => auth('api')->id(),
            'action'        => 'create_revalida_cycle',
            'resource_type' => 'RevalidaCycle',
            'resource_id'   => $cycle->id,
        ]);

        return response()->json($cycle, 201);
    }

    /**
     * Update an existing cycle (Admin only).
     */
    public function update(Request $request, $id)
    {
        abort_unless(auth('api')->user()?->role === 'admin', 403, 'Administrator access required.');

        $cycle = RevalidaCycle::findOrFail($id);

        $validator = Validator::make($request->all(), [
            'school_year_label' => 'sometimes|required|string|max:100|unique:revalida_cycles,school_year_label,' . $id,
            'start_date'        => 'nullable|date',
            'end_date'          => 'nullable|date|after_or_equal:start_date',
            'status'            => 'nullable|in:active,inactive,archived',
            'is_active'         => 'nullable|boolean',
            'description'       => 'nullable|string|max:1000',
        ]);

        if ($validator->fails()) {
            return response()->json($validator->errors(), 422);
        }

        $data = $validator->validated();

        if (isset($data['is_active']) && $data['is_active']) {
            RevalidaCycle::where('id', '!=', $cycle->id)->update(['is_active' => false]);
            $data['status'] = 'active';
        }

        $cycle->update($data);

        AuditLog::create([
            'user_id'       => auth('api')->id(),
            'action'        => 'update_revalida_cycle',
            'resource_type' => 'RevalidaCycle',
            'resource_id'   => $cycle->id,
        ]);

        return response()->json($cycle);
    }

    /**
     * Delete an unreferenced cycle (Admin only).
     */
    public function destroy($id)
    {
        abort_unless(auth('api')->user()?->role === 'admin', 403, 'Administrator access required.');

        $cycle = RevalidaCycle::findOrFail($id);

        if ($cycle->is_active) {
            return response()->json([
                'message' => 'Cannot delete the currently active Revalida School Year. Please set another School Year as active first.'
            ], 422);
        }

        $cycle->delete();

        AuditLog::create([
            'user_id'       => auth('api')->id(),
            'action'        => 'delete_revalida_cycle',
            'resource_type' => 'RevalidaCycle',
            'resource_id'   => $id,
        ]);

        return response()->json(['message' => 'Revalida cycle deleted successfully.']);
    }
}
