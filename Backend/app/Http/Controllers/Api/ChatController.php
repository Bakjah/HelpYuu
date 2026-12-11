<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ChatMessage;
use App\Models\Conversation;
use App\Models\Offer;
use App\Models\ServiceJob;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ChatController extends Controller
{
    /**
     * Every conversation the caller takes part in, newest activity first.
     */
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();

        $conversations = Conversation::with([
            'job:id,title',
            'customer:id,name,nim,role',
            'worker:id,name,nim,role',
        ])
            ->where(fn ($query) => $query->where('customer_id', $user->id)->orWhere('worker_id', $user->id))
            ->get()
            ->sortByDesc(fn (Conversation $conversation) => $conversation->last_message_at ?? $conversation->created_at)
            ->values();

        $data = $conversations->map(function (Conversation $conversation) use ($user) {
            $last = $conversation->messages()->latest()->first();

            return [
                ...$this->present($conversation, $user),
                'last_message' => $last ? [
                    'body' => $last->body,
                    'sender_id' => $last->sender_id,
                    'created_at' => $last->created_at?->toIso8601String(),
                ] : null,
                'unread' => $conversation->messages()
                    ->where('sender_id', '!=', $user->id)
                    ->whereNull('read_at')
                    ->count(),
            ];
        })->all();

        return response()->json([
            'status' => 'success',
            'data' => $data,
        ]);
    }

    /**
     * The people the caller can open a chat with, each tied to one of their jobs.
     */
    public function contacts(Request $request): JsonResponse
    {
        $user = $request->user();
        $contacts = [];

        if ($user->role === 'customer') {
            $jobs = ServiceJob::with('offers.worker:id,name,nim,role')
                ->where('customer_id', $user->id)
                ->get();

            foreach ($jobs as $job) {
                foreach ($job->offers as $offer) {
                    if (! $offer->worker) {
                        continue;
                    }

                    $contacts[] = [
                        'partner' => [
                            'id' => $offer->worker->id,
                            'name' => $offer->worker->name,
                            'nim' => $offer->worker->nim,
                            'role' => $offer->worker->role,
                        ],
                        'job' => ['id' => $job->id, 'title' => $job->title],
                    ];
                }
            }
        } else {
            $offers = Offer::with('job:id,title,customer_id', 'job.customer:id,name,nim,role')
                ->where('worker_id', $user->id)
                ->get();

            foreach ($offers as $offer) {
                if (! $offer->job?->customer) {
                    continue;
                }

                $contacts[] = [
                    'partner' => [
                        'id' => $offer->job->customer->id,
                        'name' => $offer->job->customer->name,
                        'nim' => $offer->job->customer->nim,
                        'role' => $offer->job->customer->role,
                    ],
                    'job' => ['id' => $offer->job->id, 'title' => $offer->job->title],
                ];
            }
        }

        return response()->json([
            'status' => 'success',
            'data' => $contacts,
        ]);
    }

    /**
     * Opens (or reuses) the conversation between the caller and one partner.
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'service_job_id' => ['required', 'integer', 'exists:service_jobs,id'],
            'partner_id' => ['required', 'integer', 'exists:users,id'],
        ]);

        $user = $request->user();
        $job = ServiceJob::findOrFail($validated['service_job_id']);
        $partner = User::findOrFail($validated['partner_id']);

        if ($user->role === 'customer') {
            if ($job->customer_id !== $user->id) {
                return $this->denied('Anda tidak memiliki tugas ini.');
            }

            if ($partner->role !== 'worker' || ! $job->offers()->where('worker_id', $partner->id)->exists()) {
                return $this->denied('Helper ini belum menawarkan untuk tugas ini.');
            }

            $customerId = $user->id;
            $workerId = $partner->id;
        } else {
            if (! $job->offers()->where('worker_id', $user->id)->exists()) {
                return $this->denied('Anda belum menawarkan untuk tugas ini.');
            }

            if ($partner->id !== $job->customer_id) {
                return $this->denied('Percakapan hanya bisa dibuka dengan pemilik tugas.');
            }

            $customerId = $job->customer_id;
            $workerId = $user->id;
        }

        $conversation = DB::transaction(function () use ($job, $customerId, $workerId) {
            $conversation = Conversation::firstOrCreate(
                [
                    'service_job_id' => $job->id,
                    'customer_id' => $customerId,
                    'worker_id' => $workerId,
                ],
                [
                    'expires_at' => now()->addHours(Conversation::LOCK_WINDOW_HOURS),
                ],
            );

            if ($conversation->isLocked()) {
                $conversation->lock();
            }

            return $conversation;
        });

        $conversation->loadMissing([
            'job:id,title',
            'customer:id,name,nim,role',
            'worker:id,name,nim,role',
        ]);

        return response()->json([
            'status' => 'success',
            'message' => 'Percakapan siap.',
            'data' => $this->present($conversation, $user),
        ], 201);
    }

    /**
     * The message history of one conversation.
     */
    public function show(Request $request, Conversation $conversation): JsonResponse
    {
        $user = $request->user();

        if (! $conversation->involves($user) && $user->role !== 'admin') {
            return $this->denied('Anda tidak memiliki akses ke percakapan ini.');
        }

        $conversation->loadMissing([
            'job:id,title',
            'customer:id,name,nim,role',
            'worker:id,name,nim,role',
        ]);

        if ($conversation->isLocked()) {
            $conversation->lock();
        }

        $messages = $conversation->messages()
            ->with('sender:id,name,role')
            ->orderBy('created_at')
            ->limit(200)
            ->get()
            ->map(fn (ChatMessage $message) => [
                'id' => $message->id,
                'body' => $message->body,
                'sender_id' => $message->sender_id,
                'sender' => $message->sender ? [
                    'id' => $message->sender->id,
                    'name' => $message->sender->name,
                    'role' => $message->sender->role,
                ] : null,
                'read_at' => $message->read_at?->toIso8601String(),
                'created_at' => $message->created_at?->toIso8601String(),
            ])
            ->all();

        return response()->json([
            'status' => 'success',
            'data' => [
                ...$this->present($conversation, $user),
                'messages' => $messages,
            ],
        ]);
    }

    /**
     * Posts a message — unless the 24-hour window has already closed.
     */
    public function send(Request $request, Conversation $conversation): JsonResponse
    {
        $user = $request->user();

        if (! $conversation->involves($user)) {
            return $this->denied('Anda tidak memiliki akses ke percakapan ini.');
        }

        if ($conversation->isLocked()) {
            $conversation->lock();

            return response()->json([
                'status' => 'error',
                'message' => 'Percakapan ini terkunci. Chat hanya bisa dibuka 24 jam setelah pesan terakhir.',
            ], 422);
        }

        $validated = $request->validate([
            'body' => ['required', 'string', 'max:1000'],
        ]);

        $message = ChatMessage::create([
            'conversation_id' => $conversation->id,
            'sender_id' => $user->id,
            'body' => $validated['body'],
        ]);

        $conversation->extendWindow();

        return response()->json([
            'status' => 'success',
            'message' => 'Pesan terkirim.',
            'data' => [
                'message' => [
                    'id' => $message->id,
                    'body' => $message->body,
                    'sender_id' => $message->sender_id,
                    'created_at' => $message->created_at?->toIso8601String(),
                ],
                'conversation' => $this->present($conversation->fresh(), $user),
            ],
        ], 201);
    }

    /**
     * Marks the messages the other side sent as read.
     */
    public function markRead(Request $request, Conversation $conversation): JsonResponse
    {
        $user = $request->user();

        if (! $conversation->involves($user)) {
            return $this->denied('Anda tidak memiliki akses ke percakapan ini.');
        }

        $conversation->messages()
            ->where('sender_id', '!=', $user->id)
            ->whereNull('read_at')
            ->update(['read_at' => now()]);

        return response()->json([
            'status' => 'success',
            'message' => 'Pesan ditandai sudah dibaca.',
            'data' => ['conversation_id' => $conversation->id],
        ]);
    }

    private function present(Conversation $conversation, User $user): array
    {
        $partner = $conversation->partnerFor($user);

        return [
            'id' => $conversation->id,
            'job' => [
                'id' => $conversation->job?->id,
                'title' => $conversation->job?->title,
            ],
            'partner' => $partner ? [
                'id' => $partner->id,
                'name' => $partner->name,
                'nim' => $partner->nim,
                'role' => $partner->role,
            ] : null,
            'last_message_at' => $conversation->last_message_at?->toIso8601String(),
            'expires_at' => $conversation->expires_at?->toIso8601String(),
            'locked_at' => $conversation->locked_at?->toIso8601String(),
            'is_locked' => $conversation->isLocked(),
            'seconds_until_lock' => $conversation->secondsUntilLock(),
        ];
    }

    private function denied(string $message): JsonResponse
    {
        return response()->json([
            'status' => 'error',
            'message' => $message,
        ], 403);
    }
}
