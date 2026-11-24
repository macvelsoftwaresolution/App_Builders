<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AppMapping;
use App\Models\HelpTicket;
use App\Models\ReserveCode;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Contact Help: spare ("reserve") scratch codes per book, and help requests
 * for damaged books that are resolved by issuing one of those spare codes.
 */
class HelpDeskController extends Controller
{
    public const ISSUE_TYPES = ['Damaged book', 'Scratch code not readable', 'Code not working', 'Other'];

    /** Books with printed-code and reserve-code counts. */
    public function books(Request $request)
    {
        $companyKey = $request->query('company');
        $reserve = ReserveCode::select('mapping_id', 'status', DB::raw('count(*) as total'))
            ->groupBy('mapping_id', 'status')->get()
            ->groupBy('mapping_id');

        $books = collect($this->allBooks())
            ->when($companyKey, fn ($c) => $c->filter(fn ($b) => ($b['company_key'] ?? null) === $companyKey))
            ->map(function ($b) use ($reserve) {
            $rows = $reserve->get($b['id'], collect());
            $available = (int) ($rows->firstWhere('status', 'Available')->total ?? 0);
            $issued = (int) ($rows->firstWhere('status', 'Issued')->total ?? 0);

            return [
                'id' => (int) $b['id'],
                'name' => $b['name'] ?? 'Untitled',
                'company_key' => $b['company_key'] ?? null,
                'printed_codes' => count($b['scratch_codes'] ?? []),
                'reserve_total' => $available + $issued,
                'reserve_available' => $available,
                'reserve_issued' => $issued,
            ];
        })->values();

        return response()->json(['success' => true, 'data' => $books, 'issueTypes' => self::ISSUE_TYPES]);
    }

    /** Generate extra codes for a book and keep them in reserve. */
    public function generateReserve(Request $request, $id)
    {
        $data = $request->validate([
            'count' => 'required|integer|min:1|max:1000',
            'prefix' => 'nullable|string|max:30|regex:/^[A-Za-z0-9-]+$/',
        ]);

        $book = $this->findBook($id);
        if (!$book) {
            return response()->json(['success' => false, 'error' => 'Book not found'], 404);
        }

        $prefix = strtoupper($data['prefix'] ?? '') ?: strtoupper(($book['company_key'] ?? 'APP') . '-APP' . $book['id']) . '-R';

        $codes = DB::transaction(function () use ($data, $book, $prefix) {
            $codes = [];
            while (count($codes) < $data['count']) {
                $code = $prefix . '-' . strtoupper(bin2hex(random_bytes(4)));
                if (isset($codes[$code]) || ReserveCode::where('code', $code)->exists()) {
                    continue;
                }
                $codes[$code] = true;
                ReserveCode::create([
                    'mapping_id' => $book['id'],
                    'company_key' => $book['company_key'] ?? null,
                    'code' => $code,
                    'status' => 'Available',
                ]);
            }
            return array_keys($codes);
        });

        return response()->json(['success' => true, 'count' => count($codes), 'codes' => $codes], 201);
    }

    /**
     * Delete a book's unused spare codes. Given codes are kept: they are in a
     * customer's hands and must stay on record so they are never reissued.
     */
    public function deleteReserve($id)
    {
        $deleted = ReserveCode::where('mapping_id', $id)->where('status', 'Available')->delete();
        $kept = ReserveCode::where('mapping_id', $id)->where('status', 'Issued')->count();

        return response()->json(['success' => true, 'deleted' => $deleted, 'kept' => $kept]);
    }

    /** All reserve codes for one book. */
    public function reserveCodes($id)
    {
        $codes = ReserveCode::where('mapping_id', $id)
            ->orderByRaw("case when status = 'Available' then 0 else 1 end")
            ->orderBy('id')
            ->get(['id', 'code', 'status', 'help_ticket_id', 'issued_to', 'issued_at', 'created_at']);

        return response()->json(['success' => true, 'data' => $codes]);
    }

    /**
     * Tick a spare code as given out by hand (or untick it).
     * A given code is never handed out again by a help request.
     */
    public function markReserveCode(Request $request, $codeId)
    {
        $data = $request->validate([
            'given' => 'required|boolean',
            'issued_to' => 'nullable|string|max:255',
        ]);

        $result = DB::transaction(function () use ($codeId, $data) {
            $code = ReserveCode::lockForUpdate()->find($codeId);
            if (!$code) {
                return [404, 'Code not found'];
            }

            if ($data['given']) {
                if ($code->status === 'Issued') {
                    return [409, "{$code->code} was already given out" . ($code->help_ticket_id ? " for {$code->help_ticket_id}" : '') . '.'];
                }
                $code->update(['status' => 'Issued', 'issued_to' => $data['issued_to'] ?? null, 'issued_at' => now()]);
                return [200, $code];
            }

            if ($code->help_ticket_id) {
                return [409, "{$code->code} belongs to help request {$code->help_ticket_id} and can't be unmarked."];
            }
            $code->update(['status' => 'Available', 'issued_to' => null, 'issued_at' => null]);
            return [200, $code];
        });

        [$status, $payload] = $result;
        if ($status !== 200) {
            return response()->json(['success' => false, 'error' => $payload], $status);
        }

        if ($data['given']) {
            $this->addToBookCodes($payload->mapping_id, $payload->code);
        } else {
            $this->removeFromBookCodes($payload->mapping_id, $payload->code);
        }

        return response()->json(['success' => true, 'data' => $payload->only(['id', 'code', 'status', 'help_ticket_id', 'issued_to', 'issued_at', 'created_at'])]);
    }

    public function tickets(Request $request)
    {
        $companyKey = $request->query('company');
        $scoped = fn () => HelpTicket::query()->when($companyKey, fn ($q) => $q->where('company_key', $companyKey));
        $query = $scoped()->orderBy('created_at', 'desc');

        if (($status = $request->query('status')) && $status !== 'all') {
            $query->where('status', $status);
        }
        if ($search = $request->query('search')) {
            $query->where(function ($q) use ($search) {
                $q->where('id', 'like', "%{$search}%")
                  ->orWhere('customer_name', 'like', "%{$search}%")
                  ->orWhere('phone', 'like', "%{$search}%")
                  ->orWhere('email', 'like', "%{$search}%")
                  ->orWhere('damaged_code', 'like', "%{$search}%")
                  ->orWhere('replacement_code', 'like', "%{$search}%");
            });
        }

        return response()->json([
            'success' => true,
            'data' => $query->get(),
            'summary' => [
                'open' => $scoped()->where('status', 'Open')->count(),
                'resolved' => $scoped()->where('status', 'Resolved')->count(),
                'total' => $scoped()->count(),
            ],
        ]);
    }

    /** Record a help request; optionally issue a replacement code straight away. */
    public function storeTicket(Request $request)
    {
        $data = $request->validate([
            'mapping_id' => 'required|integer',
            'customer_name' => 'required|string|max:255',
            'phone' => 'nullable|string|max:30',
            'email' => 'nullable|email|max:255',
            'issue_type' => 'required|string|in:' . implode(',', self::ISSUE_TYPES),
            'damaged_code' => 'nullable|string|max:100',
            'description' => 'nullable|string|max:2000',
            'issue_now' => 'boolean',
        ]);

        if (empty($data['phone']) && empty($data['email'])) {
            return response()->json(['success' => false, 'error' => 'Enter a phone number or email so the customer can be contacted.'], 422);
        }

        $book = $this->findBook($data['mapping_id']);
        if (!$book) {
            return response()->json(['success' => false, 'error' => 'Book not found'], 404);
        }

        $ticket = HelpTicket::create([
            'id' => $this->nextTicketId(),
            'mapping_id' => $book['id'],
            'book_name' => $book['name'] ?? 'Untitled',
            'company_key' => $book['company_key'] ?? null,
            'customer_name' => $data['customer_name'],
            'phone' => $data['phone'] ?? null,
            'email' => $data['email'] ?? null,
            'issue_type' => $data['issue_type'],
            'damaged_code' => $data['damaged_code'] ?? null,
            'description' => $data['description'] ?? null,
            'status' => 'Open',
        ]);

        if (!empty($data['issue_now'])) {
            $result = $this->issueCode($ticket);
            if ($result !== true) {
                // Ticket is saved; tell the admin why no code was issued.
                return response()->json(['success' => true, 'data' => $ticket->fresh(), 'warning' => $result], 201);
            }
        }

        return response()->json(['success' => true, 'data' => $ticket->fresh()], 201);
    }

    /** Give the customer the next unused reserve code for their book. */
    public function issueReplacement($id)
    {
        $ticket = HelpTicket::find($id);
        if (!$ticket) {
            return response()->json(['success' => false, 'error' => 'Help request not found'], 404);
        }
        if ($ticket->replacement_code) {
            return response()->json(['success' => false, 'error' => 'A replacement code was already issued for this request.'], 409);
        }

        $result = $this->issueCode($ticket);
        if ($result !== true) {
            return response()->json(['success' => false, 'error' => $result], 409);
        }

        return response()->json(['success' => true, 'data' => $ticket->fresh()]);
    }

    /** Close or reopen a request without issuing a code. */
    public function updateTicket(Request $request, $id)
    {
        $ticket = HelpTicket::find($id);
        if (!$ticket) {
            return response()->json(['success' => false, 'error' => 'Help request not found'], 404);
        }

        $data = $request->validate(['status' => 'required|string|in:Open,Closed']);
        if ($ticket->replacement_code) {
            return response()->json(['success' => false, 'error' => 'This request already has a replacement code.'], 409);
        }

        $ticket->update(['status' => $data['status'], 'resolved_at' => $data['status'] === 'Closed' ? now() : null]);

        return response()->json(['success' => true, 'data' => $ticket]);
    }

    /** @return true|string true on success, otherwise the reason it failed */
    private function issueCode(HelpTicket $ticket)
    {
        $code = DB::transaction(function () use ($ticket) {
            $reserve = ReserveCode::where('mapping_id', $ticket->mapping_id)
                ->where('status', 'Available')
                ->orderBy('id')
                ->lockForUpdate()
                ->first();

            if (!$reserve) {
                return null;
            }

            $reserve->update(['status' => 'Issued', 'help_ticket_id' => $ticket->id, 'issued_at' => now()]);
            $ticket->update(['replacement_code' => $reserve->code, 'status' => 'Resolved', 'resolved_at' => now()]);

            return $reserve->code;
        });

        if (!$code) {
            return "No reserve codes left for \"{$ticket->book_name}\". Generate extra codes in the Reserve codes tab first.";
        }

        $this->addToBookCodes($ticket->mapping_id, $code);
        return true;
    }

    /** Make an issued code a regular scratch code of the book, like the printed ones. */
    private function addToBookCodes(int $mappingId, string $code): void
    {
        $this->editBookCodes($mappingId, fn (array $codes) => array_values(array_unique(array_merge($codes, [$code]))));
    }

    private function removeFromBookCodes(int $mappingId, string $code): void
    {
        $this->editBookCodes($mappingId, fn (array $codes) => array_values(array_diff($codes, [$code])));
    }

    private function editBookCodes(int $mappingId, callable $change): void
    {
        $path = storage_path('app/mappings.json');
        if (file_exists($path)) {
            $list = json_decode(file_get_contents($path) ?: '[]', true) ?: [];
            foreach ($list as &$item) {
                if (($item['id'] ?? null) == $mappingId) {
                    $item['scratch_codes'] = $change($item['scratch_codes'] ?? []);
                }
            }
            unset($item);
            file_put_contents($path, json_encode(array_values($list), JSON_PRETTY_PRINT));
        }

        try {
            $app = AppMapping::find($mappingId);
            if ($app) {
                $app->scratch_codes = $change($app->scratch_codes ?? []);
                $app->save();
            }
        } catch (\Throwable $e) {
            // JSON storage above is the primary store for mappings.
        }
    }

    /** Books come from the same source the Property & Mapping page uses. */
    private function allBooks(): array
    {
        $response = app(MappingController::class)->index(new Request());
        return $response->getData(true)['data'] ?? [];
    }

    private function findBook($id): ?array
    {
        foreach ($this->allBooks() as $b) {
            if (($b['id'] ?? null) == $id) {
                return $b;
            }
        }
        return null;
    }

    private function nextTicketId(): string
    {
        $max = HelpTicket::where('id', 'like', 'TKT-%')->pluck('id')
            ->map(fn ($id) => (int) substr($id, 4))
            ->max() ?? 0;

        return sprintf('TKT-%04d', $max + 1);
    }
}
