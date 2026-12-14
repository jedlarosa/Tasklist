<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Models\WorkspaceInvitation;
use App\Services\WorkspaceService;
use Illuminate\Auth\Events\Registered;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rules\Password;
use Inertia\Inertia;
use Inertia\Response;

class RegisterController extends Controller
{
    public function showRegistrationForm(Request $request): Response
    {
        $invitation = null;
        if ($token = $request->query('invitation')) {
            $inv = WorkspaceInvitation::with('workspace')
                ->where('token', $token)
                ->whereNull('accepted_at')
                ->where('expires_at', '>', now())
                ->first();

            if ($inv) {
                $invitation = [
                    'token' => $inv->token,
                    'email' => $inv->email,
                    'role_name' => $inv->role_name,
                    'workspace_name' => $inv->workspace->name,
                ];
            }
        }

        return Inertia::render('Auth/Register', [
            'invitation' => $invitation,
        ]);
    }

    public function register(Request $request, WorkspaceService $workspaceService): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'username' => ['required', 'string', 'max:60', 'alpha_dash', 'unique:users,username'],
            'email' => ['required', 'string', 'email', 'max:255', 'unique:users,email'],
            'password' => ['required', 'confirmed', Password::min(8)],
            'workspace_name' => ['nullable', 'string', 'max:120'],
            'invitation_token' => ['nullable', 'string'],
        ]);

        $user = DB::transaction(function () use ($validated, $workspaceService) {
            $user = User::create([
                'name' => $validated['name'],
                'username' => $validated['username'],
                'email' => $validated['email'],
                'password' => $validated['password'],
                'role' => 'user',
            ]);

            if (! empty($validated['invitation_token'])) {
                $invitation = WorkspaceInvitation::with('workspace')
                    ->where('token', $validated['invitation_token'])
                    ->whereNull('accepted_at')
                    ->where('expires_at', '>', now())
                    ->first();

                if ($invitation) {
                    $workspaceService->addMember($invitation->workspace, $user, $invitation->role_name);
                    $invitation->update(['accepted_at' => now()]);
                }
            }

            if (! $user->current_workspace_id) {
                $workspaceService->createWorkspace($user, [
                    'name' => $validated['workspace_name'] ?: "{$user->name}'s Workspace",
                ]);
            }

            return $user;
        });

        event(new Registered($user));

        Auth::login($user);

        return redirect()->route('verification.notice');
    }
}
