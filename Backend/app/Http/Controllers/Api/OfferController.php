<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Offer;
use App\Models\OfferMessage;
use App\Models\Payment;
use App\Models\ServiceJob;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class OfferController extends Controller
{
    /**
     * A worker submits a price for a job.
     */
    public function store(Request $request, ServiceJob $job): JsonResponse
    {
        if (! $job->isOpenForOffers()) {
            return response()->json([
                'status' => 'error',
                'message' => 'Tugas ini sudah tidak menerima penawaran.',
            ], 422);
        }

        $validated = $request->validate([
            'proposed_price' => ['required', 'integer', 'min:5000'],
            'message' => ['nullable', 'string', 'max:500'],
        ]);

        if ($job->offers()->where('worker_id', $request->user()->id)->exists()) {
            return response()->json([
                'status' => 'error',
                'message' => 'Anda sudah menawarkan untuk tugas ini.',
            ], 422);
        }

        $offer = DB::transaction(function () use ($request, $job, $validated): Offer {
            $offer = Offer::create([
                'service_job_id' => $job->id,
                'worker_id' => $request->user()->id,
                'proposed_price' => $validated['proposed_price'],
                'message' => $validated['message'] ?? null,
                'status' => Offer::STATUS_PENDING,
            ]);

            OfferMessage::create([
                'offer_id' => $offer->id,
                'sender_id' => $request->user()->id,
                'price' => $offer->proposed_price,
                'body' => $offer->message,
                'kind' => 'offer',
            ]);

            if ($job->status === ServiceJob::STATUS_OPEN) {
                $job->update(['status' => ServiceJob::STATUS_NEGOTIATING]);
            }

            return $offer;
        });

        return response()->json([
            'status' => 'success',
            'message' => 'Penawaran berhasil dikirim.',
            'data' => $offer->load('worker:id,name,rating_avg'),
        ], 201);
    }

    /**
     * The offers a worker sent, newest first.
     */
    public function myOffers(Request $request): JsonResponse
    {
        $offers = Offer::with([
            'job:id,title,status,location_id,customer_id',
            'job.location:id,name,code,latitude,longitude',
            'job.customer:id,name',
        ])
            ->where('worker_id', $request->user()->id)
            ->latest()
            ->get();

        return response()->json([
            'status' => 'success',
            'data' => $offers,
        ]);
    }

    /**
     * The negotiation thread for one offer.
     */
    public function thread(Request $request, Offer $offer): JsonResponse
    {
        $this->authorizeParticipant($request, $offer);

        return response()->json([
            'status' => 'success',
            'data' => $offer->load([
                'worker:id,name,nim,rating_avg,rating_count',
                'job:id,title,status,budget_min,budget_max,customer_id,category_id,location_id',
                'job.customer:id,name,nim',
                'job.category:id,name',
                'job.location:id,name,code,latitude,longitude',
                'messages.sender:id,name,role',
            ]),
        ]);
    }

    /**
     * The customer proposes a different price.
     */
    public function counter(Request $request, Offer $offer): JsonResponse
    {
        if ($offer->status !== Offer::STATUS_PENDING) {
            return response()->json([
                'status' => 'error',
                'message' => 'Penawaran ini sudah tidak bisa dinegosiasi.',
            ], 422);
        }

        if ($offer->job->customer_id !== $request->user()->id) {
            return response()->json([
                'status' => 'error',
                'message' => 'Anda tidak memiliki tugas ini.',
            ], 403);
        }

        $validated = $request->validate([
            'price' => ['required', 'integer', 'min:5000'],
            'body' => ['nullable', 'string', 'max:500'],
        ]);

        DB::transaction(function () use ($offer, $request, $validated) {
            $offer->update([
                'counter_price' => $validated['price'],
                'countered_at' => now(),
                'status' => Offer::STATUS_COUNTERED,
            ]);

            OfferMessage::create([
                'offer_id' => $offer->id,
                'sender_id' => $request->user()->id,
                'price' => $validated['price'],
                'body' => $validated['body'] ?? null,
                'kind' => 'counter',
            ]);
        });

        return response()->json([
            'status' => 'success',
            'message' => 'Tawaran balasan berhasil dikirim.',
            'data' => $offer->fresh('messages.sender'),
        ]);
    }

    /**
     * The worker answers a counter-offer, either by accepting it or by proposing a new price.
     */
    public function respond(Request $request, Offer $offer): JsonResponse
    {
        if ($offer->status !== Offer::STATUS_COUNTERED) {
            return response()->json([
                'status' => 'error',
                'message' => 'Tidak ada tawaran balasan yang perlu dijawab.',
            ], 422);
        }

        if ($offer->worker_id !== $request->user()->id) {
            return response()->json([
                'status' => 'error',
                'message' => 'Anda bukan pemilik penawaran ini.',
            ], 403);
        }

        $validated = $request->validate([
            'action' => ['required', 'in:accept,counter'],
            'price' => ['nullable', 'integer', 'min:5000'],
            'body' => ['nullable', 'string', 'max:500'],
        ]);

        if ($validated['action'] === 'counter' && empty($validated['price'])) {
            return response()->json([
                'status' => 'error',
                'message' => 'Harga baru wajib diisi saat mengirim tawaran balasan.',
            ], 422);
        }

        DB::transaction(function () use ($offer, $request, $validated) {
            if ($validated['action'] === 'accept') {
                $offer->update([
                    'proposed_price' => $offer->counter_price,
                    'counter_price' => null,
                    'countered_at' => null,
                    'status' => Offer::STATUS_PENDING,
                ]);

                OfferMessage::create([
                    'offer_id' => $offer->id,
                    'sender_id' => $request->user()->id,
                    'price' => $offer->proposed_price,
                    'body' => $validated['body'] ?? null,
                    'kind' => 'accept',
                ]);

                return;
            }

            $offer->update([
                'proposed_price' => $validated['price'],
                'counter_price' => null,
                'countered_at' => now(),
                'status' => Offer::STATUS_PENDING,
            ]);

            OfferMessage::create([
                'offer_id' => $offer->id,
                'sender_id' => $request->user()->id,
                'price' => $validated['price'],
                'body' => $validated['body'] ?? null,
                'kind' => 'counter',
            ]);
        });

        return response()->json([
            'status' => 'success',
            'message' => 'Tawaran berhasil diperbarui.',
            'data' => $offer->fresh('messages.sender'),
        ]);
    }

    public function accept(Request $request, Offer $offer): JsonResponse
    {
        $result = DB::transaction(function () use ($request, $offer): array {
            $job = ServiceJob::query()->lockForUpdate()->findOrFail($offer->service_job_id);
            if ($job->customer_id !== $request->user()->id) {
                return ['error' => 'Anda tidak memiliki tugas ini.', 'code' => 403];
            }

            $lockedOffer = Offer::query()->lockForUpdate()->findOrFail($offer->id);
            if ($lockedOffer->status !== Offer::STATUS_ACCEPTED) {
                if ($lockedOffer->status !== Offer::STATUS_PENDING) {
                    $message = $lockedOffer->status === Offer::STATUS_COUNTERED
                        ? 'Penawaran ini sedang dinegosiasi. Tunggu balasan helper.'
                        : 'Penawaran ini sudah tidak bisa diterima.';

                    return ['error' => $message, 'code' => 422];
                }

                if (! $job->isOpenForOffers()) {
                    return ['error' => 'Penawaran untuk tugas ini sudah dipilih.', 'code' => 422];
                }

                $lockedOffer->update([
                    'status' => Offer::STATUS_ACCEPTED,
                    'proposed_price' => $lockedOffer->current_price,
                ]);

                Offer::where('service_job_id', $job->id)
                    ->where('id', '!=', $lockedOffer->id)
                    ->where('status', '!=', Offer::STATUS_ACCEPTED)
                    ->update(['status' => Offer::STATUS_REJECTED]);

                OfferMessage::create([
                    'offer_id' => $lockedOffer->id,
                    'sender_id' => $request->user()->id,
                    'price' => $lockedOffer->proposed_price,
                    'kind' => 'accept',
                ]);

                $job->update(['status' => ServiceJob::STATUS_ACCEPTED]);
            }

            $payment = Payment::firstOrCreate(
                ['offer_id' => $lockedOffer->id],
                [
                    'service_job_id' => $job->id,
                    'midtrans_order_id' => 'HY-'.Str::uuid(),
                    'amount' => $lockedOffer->proposed_price,
                    'method' => $request->input('method', 'ewallet'),
                    'status' => 'pending',
                ],
            );

            return [
                'offer' => $lockedOffer->fresh(['worker:id,name']),
                'payment' => $payment,
            ];
        });

        if (isset($result['error'])) {
            return response()->json([
                'status' => 'error',
                'message' => $result['error'],
            ], $result['code']);
        }

        return response()->json([
            'status' => 'success',
            'message' => 'Penawaran diterima. Silakan lanjutkan ke pembayaran.',
            'data' => $result,
        ]);
    }

    public function reject(Request $request, Offer $offer): JsonResponse
    {
        if ($offer->job->customer_id !== $request->user()->id) {
            return response()->json([
                'status' => 'error',
                'message' => 'Anda tidak memiliki tugas ini.',
            ], 403);
        }

        if ($offer->status === Offer::STATUS_ACCEPTED) {
            return response()->json([
                'status' => 'error',
                'message' => 'Penawaran yang sudah diterima tidak bisa ditolak.',
            ], 422);
        }

        $offer->update(['status' => Offer::STATUS_REJECTED]);

        OfferMessage::create([
            'offer_id' => $offer->id,
            'sender_id' => $request->user()->id,
            'kind' => 'reject',
        ]);

        return response()->json([
            'status' => 'success',
            'message' => 'Penawaran ditolak.',
            'data' => $offer->fresh(),
        ]);
    }

    private function authorizeParticipant(Request $request, Offer $offer): void
    {
        $user = $request->user();

        if ($user->role === 'admin'
            || $offer->worker_id === $user->id
            || $offer->job->customer_id === $user->id) {
            return;
        }

        abort(403, 'Anda tidak memiliki akses ke penawaran ini.');
    }
}
