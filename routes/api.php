<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\ProjectController;
use App\Http\Controllers\Api\TagController;
use App\Http\Controllers\Api\TaskController;
use App\Http\Controllers\Api\TaskListController;
use App\Http\Controllers\Api\TaskTimeController;
use App\Http\Controllers\Api\WorkspaceController;
use App\Http\Controllers\Api\WorkspaceCredentialController;
use App\Http\Controllers\Dashboard;
use App\Http\Controllers\NotificationController;
use App\Http\Controllers\ReportController;
use Illuminate\Support\Facades\Route;

Route::prefix('auth')->group(function () {
    Route::post('/register', [AuthController::class, 'register']);
    Route::post('/login', [AuthController::class, 'login']);
    Route::post('/forgot-password', [AuthController::class, 'forgotPassword']);
    Route::post('/reset-password', [AuthController::class, 'resetPassword']);
});

Route::middleware('auth:sanctum')->group(function () {
    Route::prefix('auth')->group(function () {
        Route::post('/logout', [AuthController::class, 'logout']);
        Route::get('/me', [AuthController::class, 'me']);
        Route::put('/profile', [AuthController::class, 'updateProfile']);
        Route::put('/password', [AuthController::class, 'updatePassword']);
    });

    // Workspaces
    Route::get('/workspaces', [WorkspaceController::class, 'index']);
    Route::post('/workspaces', [WorkspaceController::class, 'store']);
    Route::get('/workspaces/{workspace}', [WorkspaceController::class, 'show']);
    Route::post('/workspaces/{workspace}/switch', [WorkspaceController::class, 'switchWorkspace']);
    Route::put('/workspaces/{workspace}', [WorkspaceController::class, 'update']);
    Route::delete('/workspaces/{workspace}', [WorkspaceController::class, 'destroy']);
    Route::get('/workspaces/{workspace}/members', [WorkspaceController::class, 'members']);
    Route::post('/workspaces/{workspace}/members', [WorkspaceController::class, 'addMember']);
    Route::put('/workspaces/{workspace}/members/{user}', [WorkspaceController::class, 'updateMember']);
    Route::delete('/workspaces/{workspace}/members/{user}', [WorkspaceController::class, 'removeMember']);
    Route::get('/workspaces/{workspace}/credentials', [WorkspaceCredentialController::class, 'index']);
    Route::post('/workspaces/{workspace}/credentials', [WorkspaceCredentialController::class, 'store']);
    Route::put('/workspaces/{workspace}/credentials/{credential}', [WorkspaceCredentialController::class, 'update']);
    Route::delete('/workspaces/{workspace}/credentials/{credential}', [WorkspaceCredentialController::class, 'destroy']);

    // Projects
    Route::get('/projects', [ProjectController::class, 'index']);
    Route::post('/projects', [ProjectController::class, 'store']);
    Route::get('/projects/{project}', [ProjectController::class, 'show']);
    Route::put('/projects/{project}', [ProjectController::class, 'update']);
    Route::delete('/projects/{project}', [ProjectController::class, 'destroy']);
    Route::get('/projects/{project}/members', [ProjectController::class, 'members']);
    Route::post('/projects/{project}/members', [ProjectController::class, 'addMember']);
    Route::delete('/projects/{project}/members/{user}', [ProjectController::class, 'removeMember']);
    Route::get('/projects/{project}/lists', [ProjectController::class, 'lists']);
    Route::post('/projects/{project}/lists', [ProjectController::class, 'storeList']);

    // Lists
    Route::put('/lists/{list}', [TaskListController::class, 'update']);
    Route::delete('/lists/{list}', [TaskListController::class, 'destroy']);

    // Tasks
    Route::get('/tasks', [TaskController::class, 'index']);
    Route::post('/tasks', [TaskController::class, 'store']);
    Route::post('/tasks/reorder', [TaskController::class, 'reorder']);
    Route::post('/tasks/bulk', [TaskController::class, 'bulk']);
    Route::get('/tasks/{task}', [TaskController::class, 'show']);
    Route::put('/tasks/{task}', [TaskController::class, 'update']);
    Route::delete('/tasks/{task}', [TaskController::class, 'destroy']);
    Route::post('/tasks/{task}/duplicate', [TaskController::class, 'duplicate']);
    Route::patch('/tasks/{task}/status', [TaskController::class, 'updateStatus']);
    Route::patch('/tasks/{task}/priority', [TaskController::class, 'updatePriority']);
    Route::put('/tasks/{task}/assignees', [TaskController::class, 'updateAssignees']);
    Route::post('/tasks/{task}/subtasks', [TaskController::class, 'storeSubtask']);
    Route::post('/tasks/{task}/comments', [TaskController::class, 'storeComment']);
    Route::put('/comments/{comment}', [TaskController::class, 'updateComment']);
    Route::delete('/comments/{comment}', [TaskController::class, 'destroyComment']);
    Route::post('/tasks/{task}/attachments', [TaskController::class, 'storeAttachment']);
    Route::get('/attachments/{attachment}/download', [TaskController::class, 'downloadAttachment'])->name('api.attachments.download');
    Route::delete('/attachments/{attachment}', [TaskController::class, 'destroyAttachment']);

    // Time Tracking & Desktop Work Screenshots
    Route::get('/time-tracker/active', [TaskTimeController::class, 'active']);
    Route::post('/tasks/{task}/time-entries/start', [TaskTimeController::class, 'start']);
    Route::post('/tasks/{task}/time-entries/manual', [TaskTimeController::class, 'storeManual']);
    Route::post('/time-entries/{entry}/stop', [TaskTimeController::class, 'stop']);
    Route::delete('/time-entries/{entry}', [TaskTimeController::class, 'destroyEntry']);
    Route::post('/time-entries/{entry}/screenshots', [TaskTimeController::class, 'storeScreenshot']);
    Route::get('/time-screenshots/{screenshot}/image', [TaskTimeController::class, 'viewScreenshot'])->name('api.time-screenshots.image');
    Route::delete('/time-screenshots/{screenshot}', [TaskTimeController::class, 'destroyScreenshot']);

    // Tags & Saved Views
    Route::get('/tags', [TagController::class, 'index']);
    Route::post('/tags', [TagController::class, 'store']);
    Route::get('/saved-views', [TaskController::class, 'indexSavedViews']);
    Route::post('/saved-views', [TaskController::class, 'storeSavedView']);
    Route::put('/saved-views/{savedView}', [TaskController::class, 'updateSavedView']);
    Route::delete('/saved-views/{savedView}', [TaskController::class, 'destroySavedView']);

    // Dashboard, Reports & Notifications
    Route::get('/dashboard', [Dashboard::class, 'apiIndex']);
    Route::get('/reports', [ReportController::class, 'apiIndex']);
    Route::get('/notifications', [NotificationController::class, 'apiIndex']);
    Route::post('/notifications/{id}/read', [NotificationController::class, 'markRead']);
    Route::post('/notifications/read-all', [NotificationController::class, 'markAllRead']);
});
