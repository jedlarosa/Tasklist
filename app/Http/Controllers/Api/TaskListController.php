<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\TaskListResource;
use App\Models\TaskList;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class TaskListController extends Controller
{
    public function update(Request $request, TaskList $list): JsonResponse
    {
        Gate::authorize('update', $list);

        $validated = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:100'],
            'description' => ['nullable', 'string', 'max:500'],
            'color' => ['nullable', 'string', 'max:20'],
            'position' => ['sometimes', 'integer', 'min:0'],
            'is_archived' => ['sometimes', 'boolean'],
        ]);

        $list->update($validated);

        return response()->json(['data' => new TaskListResource($list)]);
    }

    public function destroy(TaskList $list): JsonResponse
    {
        Gate::authorize('delete', $list);
        $list->delete();

        return response()->json(['message' => 'List deleted.']);
    }
}
