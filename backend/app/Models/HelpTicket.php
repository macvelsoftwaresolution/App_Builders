<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class HelpTicket extends Model
{
    protected $primaryKey = 'id';
    public $incrementing = false;
    protected $keyType = 'string';

    protected $fillable = [
        'id',
        'mapping_id',
        'book_name',
        'company_key',
        'customer_name',
        'phone',
        'email',
        'issue_type',
        'damaged_code',
        'description',
        'status',
        'replacement_code',
        'resolved_at',
    ];

    protected $casts = [
        'mapping_id' => 'integer',
        'resolved_at' => 'datetime',
    ];
}
