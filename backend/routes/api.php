<?php

use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\AppLoginController;
use App\Http\Controllers\Api\CompanyController;
use App\Http\Controllers\Api\MappingController;
use App\Http\Controllers\Api\TenantAdminController;
use App\Http\Controllers\Api\ProfileController;
use App\Http\Controllers\Api\SuperAdminUserController;
use App\Http\Controllers\Api\HelpDeskController;

// Auth Routes
Route::post('/auth/login', [AuthController::class, 'login']);

// App users (readers) sign in to an app with their book's scratch code.
// Throttled so codes cannot be guessed by trying many in a row.
Route::post('/app/login', [AppLoginController::class, 'login'])->middleware('throttle:20,1');

// Super Admin & Multi-tenant Companies
Route::get('/companies', [CompanyController::class, 'index']);
Route::post('/companies', [CompanyController::class, 'store']);
Route::get('/companies/{key}', [CompanyController::class, 'show']);
Route::put('/companies/{key}', [CompanyController::class, 'update']);
Route::delete('/companies/{key}', [CompanyController::class, 'destroy']);

Route::get('/superadmin/companies', [CompanyController::class, 'index']);
Route::post('/superadmin/companies', [CompanyController::class, 'store']);
Route::get('/superadmin/companies/{key}', [CompanyController::class, 'show']);
Route::put('/superadmin/companies/{key}', [CompanyController::class, 'update']);
Route::delete('/superadmin/companies/{key}', [CompanyController::class, 'destroy']);

// Super Admin Mappings & Batch Scratch Code generation
Route::get('/superadmin/mappings', [MappingController::class, 'index']);
Route::post('/superadmin/mappings', [MappingController::class, 'store']);
Route::get('/superadmin/mappings/{id}', [MappingController::class, 'show']);
Route::put('/superadmin/mappings/{id}', [MappingController::class, 'update']);
Route::delete('/superadmin/mappings/{id}', [MappingController::class, 'destroy']);
Route::post('/superadmin/mappings/{id}/generate-codes', [MappingController::class, 'generateCodes']);
Route::post('/superadmin/mappings/{id}/sync-users', [MappingController::class, 'syncUsers']);

// Super Admin platform-wide Users
Route::get('/superadmin/users', [SuperAdminUserController::class, 'index']);
Route::get('/superadmin/users/app-stats', [SuperAdminUserController::class, 'appStats']); // before {id}
Route::post('/superadmin/users', [SuperAdminUserController::class, 'store']);
Route::get('/superadmin/users/{id}', [SuperAdminUserController::class, 'show']);
Route::put('/superadmin/users/{id}', [SuperAdminUserController::class, 'update']);
Route::delete('/superadmin/users/{id}', [SuperAdminUserController::class, 'destroy']);

// Super Admin Contact Help: reserve codes for damaged books
Route::get('/superadmin/help/books', [HelpDeskController::class, 'books']);
Route::get('/superadmin/help/books/{id}/reserve', [HelpDeskController::class, 'reserveCodes']);
Route::post('/superadmin/help/books/{id}/reserve', [HelpDeskController::class, 'generateReserve']);
Route::delete('/superadmin/help/books/{id}/reserve', [HelpDeskController::class, 'deleteReserve']);
Route::put('/superadmin/help/reserve/{codeId}', [HelpDeskController::class, 'markReserveCode']);
Route::get('/superadmin/help/tickets', [HelpDeskController::class, 'tickets']);
Route::post('/superadmin/help/tickets', [HelpDeskController::class, 'storeTicket']);
Route::put('/superadmin/help/tickets/{id}', [HelpDeskController::class, 'updateTicket']);
Route::post('/superadmin/help/tickets/{id}/issue', [HelpDeskController::class, 'issueReplacement']);

// Profiles
Route::get('/superadmin/profile', [ProfileController::class, 'getSuperadminProfile']);
Route::put('/superadmin/profile', [ProfileController::class, 'updateSuperadminProfile']);
Route::get('/admin/profile', [ProfileController::class, 'getAdminProfile']);
Route::put('/admin/profile', [ProfileController::class, 'updateAdminProfile']);

// Company Admin Dashboard & Apps
Route::get('/admin/dashboard', [TenantAdminController::class, 'dashboard']);
Route::get('/admin/apps', [TenantAdminController::class, 'apps']);
Route::put('/admin/apps/{id}', [TenantAdminController::class, 'updateApp']);
Route::post('/admin/apps/{id}/generate-codes', [TenantAdminController::class, 'generateCodes']);
Route::post('/admin/apps/{id}/sync-users', [TenantAdminController::class, 'syncAppUsers']);

// Company Admin Users
Route::get('/admin/users', [TenantAdminController::class, 'users']);
Route::post('/admin/users', [TenantAdminController::class, 'storeUser']);
Route::get('/admin/users/{id}', [TenantAdminController::class, 'showUser']);
Route::put('/admin/users/{id}', [TenantAdminController::class, 'updateUser']);
Route::delete('/admin/users/{id}', [TenantAdminController::class, 'destroyUser']);
