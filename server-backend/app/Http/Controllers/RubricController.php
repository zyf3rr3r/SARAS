<?php
namespace App\Http\Controllers;

use App\Models\Rubric;
use App\Models\RubricCriterion;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class RubricController extends Controller
{
    public function index()
    {
        return response()->json(Rubric::with('criteria', 'exam')->latest()->get());
    }

    public function store(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'exam_id'  => 'required|exists:exams,id',
            'name'     => 'nullable|string',
            'criteria' => 'nullable|array',
        ]);
        if ($validator->fails()) return response()->json($validator->errors(), 400);

        $rubric = Rubric::create([
            'exam_id'    => $request->exam_id,
            'name'       => $request->name,
            'created_by' => auth('api')->id(),
            'version'    => 1,
        ]);

        if ($request->has('criteria')) {
            foreach ($request->criteria as $criterion) {
                RubricCriterion::create(array_merge($criterion, ['rubric_id' => $rubric->id]));
            }
        }

        return response()->json($rubric->load('criteria'), 201);
    }

    public function show($id)
    {
        return response()->json(Rubric::with('criteria', 'exam')->findOrFail($id));
    }

    public function update(Request $request, $id)
    {
        $rubric = Rubric::findOrFail($id);
        $rubric->update($request->only(['name']));
        return response()->json($rubric);
    }

    public function destroy($id)
    {
        Rubric::findOrFail($id)->delete();
        return response()->json(['message' => 'Rubric deleted']);
    }

    public function templates()
    {
        return response()->json([
            ['id' => 'word_basic', 'name' => 'Word Processing Basic', 'skill_type' => 'word'],
            ['id' => 'spreadsheet_basic', 'name' => 'Spreadsheet Basic', 'skill_type' => 'spreadsheet'],
            ['id' => 'programming_basic', 'name' => 'Programming Basic', 'skill_type' => 'programming'],
            ['id' => 'database_basic', 'name' => 'Database Basic', 'skill_type' => 'database'],
        ]);
    }

    public function fromTemplate(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'template_id' => 'required|string',
            'exam_id'     => 'required|exists:exams,id',
        ]);
        if ($validator->fails()) return response()->json($validator->errors(), 400);

        $rubric = Rubric::create([
            'exam_id'    => $request->exam_id,
            'name'       => $request->template_id,
            'created_by' => auth('api')->id(),
            'version'    => 1,
        ]);

        return response()->json($rubric, 201);
    }

    public function bulkCriteria(Request $request, $id)
    {
        $rubric = Rubric::findOrFail($id);
        $criteria = $request->input('criteria', []);
        // Delete existing criteria and replace with new ones
        $rubric->criteria()->delete();
        foreach ($criteria as $criterion) {
            RubricCriterion::create(array_merge($criterion, ['rubric_id' => $rubric->id]));
        }
        return response()->json($rubric->load('criteria'));
    }
}
