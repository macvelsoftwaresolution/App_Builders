<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class TenantUser extends Model
{
    protected $primaryKey = 'id';
    public $incrementing = false;
    protected $keyType = 'string';

    protected $fillable = [
        'id',
        'company_key',
        'name',
        'email',
        'phone',
        'role',
        'department',
        'app_access',
        'status',
        'notes',
        'source',
        'last_login_at',
        'last_app',
        'login_count'
    ];

    protected $casts = [
        'last_login_at' => 'datetime',
        'login_count' => 'integer',
    ];

    /** User IDs are a global primary key, so number them across all companies. */
    public static function nextId(): string
    {
        $max = static::where('id', 'like', 'USR-%')->pluck('id')
            ->map(fn ($id) => (int) substr($id, 4))
            ->max() ?? 0;

        return sprintf('USR-%03d', $max + 1);
    }

    public function company()
    {
        return $this->belongsTo(Company::class, 'company_key', 'key');
    }
}
