<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Tag;
use App\Support\WorkspaceContext;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class TagController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $workspace = WorkspaceContext::resolve($request->user());
        if (! $workspace) {
            return response()->json(['data' => []]);
        }

        return response()->json(['data' => $workspace->tags()->orderBy('name')->get()]);
    }

    public function store(Request $request): JsonResponse
    {
        $workspace = WorkspaceContext::resolve($request->user());
        abort_if(! $workspace, 404);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:50'],
            'color' => ['nullable', 'string', 'max:20'],
        ]);

        $tag = Tag::firstOrCreate(
            ['workspace_id' => $workspace->id, 'name' => $validated['name']],
            ['color' => $validated['color'] ?? '#465fff']
        );

        return response()->json(['data' => $tag], 201);
    }
}
