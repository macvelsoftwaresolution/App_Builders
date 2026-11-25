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

    /**
     * Search by name, email, ID or app name. App names match even when a letter is typed once
     * instead of twice (or the other way), so "Eluthukal" finds "Eluthukkal app".
     */
    public function scopeSearch($query, string $search)
    {
        $search = trim($search);
        if ($search === '') {
            return $query;
        }

        // "Eluthukal" -> "e+l+u+t+h+u+k+a+l+": each letter may appear one or more times.
        $letters = mb_str_split(preg_replace('/(.)\1+/u', '$1', mb_strtolower($search)));
        $appPattern = implode('', array_map(fn ($c) => preg_quote($c) . '+', $letters));

        return $query->where(function ($q) use ($search, $appPattern) {
            $q->where('name', 'like', "%{$search}%")
              ->orWhere('email', 'like', "%{$search}%")
              ->orWhere('id', 'like', "%{$search}%")
              ->orWhere('app_access', 'like', "%{$search}%")
              ->orWhereRaw('LOWER(app_access) REGEXP ?', [$appPattern]);
        });
    }

    public function company()
    {
        return $this->belongsTo(Company::class, 'company_key', 'key');
    }
}
