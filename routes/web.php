<?php

use App\Http\Controllers\Auth\EmailVerificationController;
use App\Http\Controllers\Auth\Login;
use App\Http\Controllers\Auth\PasswordResetController;
use App\Http\Controllers\Auth\ProfileController;
use App\Http\Controllers\Auth\RegisterController;
use App\Http\Controllers\Dashboard;
use App\Http\Controllers\NotificationController;
use App\Http\Controllers\ProjectController;
use App\Http\Controllers\ReportController;
use App\Http\Controllers\TaskController;
use App\Http\Controllers\UserController;
use App\Http\Controllers\WorkspaceController;
use App\Http\Controllers\WorkspaceCredentialController;
use App\Http\Middleware\EnsurePlatformAdmin;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::middleware('guest')->group(function () {
    Route::get('/', [Login::class, 'showLoginForm'])->name('login');
    Route::post('/login', [Login::class, 'login'])->name('login.submit');

    Route::get('/register', [RegisterController::class, 'showRegistrationForm'])->name('register');
    Route::post('/register', [RegisterController::class, 'register'])->name('register.submit');

    Route::get('/forgot-password', [PasswordResetController::class, 'showForgotForm'])->name('password.request');
    Route::post('/forgot-password', [PasswordResetController::class, 'sendResetLink'])->name('password.email');
    Route::get('/reset-password/{token}', [PasswordResetController::class, 'showResetForm'])->name('password.reset');
    Route::post('/reset-password', [PasswordResetController::class, 'reset'])->name('password.update');
});

Route::get('/invitations/{token}/accept', [WorkspaceController::class, 'acceptInvitation'])->name('invitations.accept');

Route::middleware('auth')->group(function () {
    Route::get('/dashboard', [Dashboard::class, 'index'])->name('dashboard');
    Route::get('/my-tasks', [TaskController::class, 'myTasks'])->name('tasks.my');
    Route::get('/tasks', [TaskController::class, 'index'])->name('tasks.index');
    Route::get('/calendar', [TaskController::class, 'calendar'])->name('calendar.index');
    Route::get('/inbox', [NotificationController::class, 'index'])->name('inbox.index');
    Route::post('/inbox/{id}/read', [NotificationController::class, 'markRead'])->name('inbox.read');
    Route::post('/inbox/read-all', [NotificationController::class, 'markAllRead'])->name('inbox.read_all');
    Route::get('/reports', [ReportController::class, 'index'])->name('reports.index');
    Route::get('/reports/export', [ReportController::class, 'export'])->name('reports.export');

    // Projects & Lists
    Route::get('/projects', [ProjectController::class, 'index'])->name('projects.index');
    Route::post('/projects', [ProjectController::class, 'store'])->name('projects.store');
    Route::get('/projects/{project}', [ProjectController::class, 'show'])->name('projects.show');
    Route::put('/projects/{project}', [ProjectController::class, 'update'])->name('projects.update');
    Route::delete('/projects/{project}', [ProjectController::class, 'destroy'])->name('projects.destroy');
    Route::post('/projects/{project}/duplicate', [ProjectController::class, 'duplicate'])->name('projects.duplicate');
    Route::post('/projects/{project}/template', [ProjectController::class, 'storeTemplate'])->name('projects.template');
    Route::post('/projects/{project}/members', [ProjectController::class, 'addMember'])->name('projects.members.store');
    Route::delete('/projects/{project}/members/{user}', [ProjectController::class, 'removeMember'])->name('projects.members.destroy');

    Route::post('/projects/{project}/lists', [ProjectController::class, 'storeList'])->name('lists.store');
    Route::post('/projects/{project}/lists/reorder', [ProjectController::class, 'reorderLists'])->name('lists.reorder');
    Route::put('/lists/{list}', [ProjectController::class, 'updateList'])->name('lists.update');
    Route::delete('/lists/{list}', [ProjectController::class, 'destroyList'])->name('lists.destroy');

    // Workspaces & Settings
    Route::get('/workspaces', [WorkspaceController::class, 'index'])->name('workspaces.index');
    Route::get('/settings/workspace', [WorkspaceController::class, 'settings'])->name('workspace.settings');
    Route::post('/workspaces', [WorkspaceController::class, 'store'])->name('workspaces.store');
    Route::post('/workspaces/{workspace}/switch', [WorkspaceController::class, 'switchWorkspace'])->name('workspaces.switch');
    Route::put('/workspaces/{workspace}', [WorkspaceController::class, 'update'])->name('workspaces.update');
    Route::delete('/workspaces/{workspace}', [WorkspaceController::class, 'destroy'])->name('workspaces.destroy');
    Route::post('/workspaces/{workspace}/transfer', [WorkspaceController::class, 'transferOwnership'])->name('workspaces.transfer');
    Route::post('/workspaces/{workspace}/invite', [WorkspaceController::class, 'invite'])->name('workspaces.invite');
    Route::post('/workspaces/{workspace}/invitations/{invitation}/resend', [WorkspaceController::class, 'resendInvitation'])->name('workspaces.invitations.resend');
    Route::delete('/workspaces/{workspace}/invitations/{invitation}', [WorkspaceController::class, 'cancelInvitation'])->name('workspaces.invitations.destroy');
    Route::put('/workspaces/{workspace}/members/{user}', [WorkspaceController::class, 'updateMemberRole'])->name('workspaces.members.update');
    Route::delete('/workspaces/{workspace}/members/{user}', [WorkspaceController::class, 'removeMember'])->name('workspaces.members.destroy');
    Route::post('/workspaces/{workspace}/roles', [WorkspaceController::class, 'storeRole'])->name('workspaces.roles.store');
    Route::delete('/workspaces/{workspace}/roles/{role}', [WorkspaceController::class, 'destroyRole'])->name('workspaces.roles.destroy');
    Route::post('/workspaces/{workspace}/statuses', [WorkspaceController::class, 'storeStatus'])->name('workspaces.statuses.store');
    Route::put('/workspaces/{workspace}/statuses/{status}', [WorkspaceController::class, 'updateStatus'])->name('workspaces.statuses.update');
    Route::delete('/workspaces/{workspace}/statuses/{status}', [WorkspaceController::class, 'deleteStatus'])->name('workspaces.statuses.destroy');

    // Workspace Credentials Vault
    Route::get('/workspaces/{workspace}/credentials', [WorkspaceCredentialController::class, 'index'])->name('workspaces.credentials.index');
    Route::post('/workspaces/{workspace}/credentials', [WorkspaceCredentialController::class, 'store'])->name('workspaces.credentials.store');
    Route::put('/workspaces/{workspace}/credentials/{credential}', [WorkspaceCredentialController::class, 'update'])->name('workspaces.credentials.update');
    Route::delete('/workspaces/{workspace}/credentials/{credential}', [WorkspaceCredentialController::class, 'destroy'])->name('workspaces.credentials.destroy');

    // Profile & Password
    Route::get('/profile', [ProfileController::class, 'edit'])->name('profile.edit');
    Route::put('/profile', [ProfileController::class, 'update'])->name('profile.update');
    Route::put('/profile/password', [ProfileController::class, 'updatePassword'])->name('profile.password');

    // Email Verification
    Route::get('/email/verify', [EmailVerificationController::class, 'notice'])->name('verification.notice');
    Route::get('/email/verify/{id}/{hash}', [EmailVerificationController::class, 'verify'])
        ->middleware(['signed', 'throttle:6,1'])
        ->name('verification.verify');
    Route::post('/email/verification-notification', [EmailVerificationController::class, 'send'])
        ->middleware('throttle:6,1')
        ->name('verification.send');

    // User directory & management (platform administrators only)
    Route::middleware(EnsurePlatformAdmin::class)->group(function () {
        Route::resource('users', UserController::class)->names('users');
    });

    Route::post('/logout', [Login::class, 'logout'])->name('logout');
});

Route::fallback(function () {
    return Inertia::render('Errors/NotFound')->toResponse(request())->setStatusCode(404);
});
