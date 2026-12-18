<?php

namespace Tests\Feature;

use App\Models\CampusLocation;
use App\Models\Category;
use App\Models\Offer;
use App\Models\Payment;
use App\Models\ServiceJob;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class MarketplaceWorkflowTest extends TestCase
{
    use RefreshDatabase;

    public function test_accepting_an_offer_creates_a_pending_payment_for_the_customer(): void
    {
        $customer = $this->customer();
        $worker = $this->worker();
        $job = $this->createJob($customer);
        $offer = $this->createOffer($job, $worker, 35000);

        $this->authenticate($customer, 'customer-token');

        $this->postJson("/api/v1/offers/{$offer->id}/accept")
            ->assertOk()
            ->assertJsonPath('data.payment.status', 'pending')
            ->assertJsonPath('data.payment.amount', 35000);

        $this->assertDatabaseHas('service_jobs', ['id' => $job->id, 'status' => 'accepted']);
        $this->assertDatabaseHas('offers', ['id' => $offer->id, 'status' => 'accepted']);
        $this->assertDatabaseHas('payments', [
            'service_job_id' => $job->id,
            'offer_id' => $offer->id,
            'amount' => 35000,
            'status' => 'pending',
        ]);
    }

    public function test_customer_can_create_midtrans_checkout_and_worker_can_update_paid_active_jobs(): void
    {
        config([
            'services.midtrans.server_key' => 'SB-Mid-server-test',
            'services.midtrans.client_key' => 'SB-Mid-client-test',
            'services.midtrans.is_production' => false,
        ]);
        Http::fake([
            'https://app.sandbox.midtrans.com/snap/v1/transactions' => Http::response([
                'token' => 'snap-token-test',
                'redirect_url' => 'https://app.sandbox.midtrans.com/snap/v2/vtweb/snap-token-test',
            ], 201),
        ]);

        $customer = $this->customer();
        $worker = $this->worker();
        $job = $this->createJob($customer, ['status' => 'accepted']);
        $offer = $this->createOffer($job, $worker, 42000, 'accepted');
        $payment = Payment::create([
            'service_job_id' => $job->id,
            'offer_id' => $offer->id,
            'midtrans_order_id' => 'HY-test-order',
            'amount' => 42000,
            'method' => 'ewallet',
            'status' => 'pending',
        ]);
        $this->authenticate($customer, 'checkout-customer-token');

        $this->postJson("/api/v1/payments/{$payment->id}/checkout")
            ->assertOk()
            ->assertJsonPath('data.snap_token', 'snap-token-test')
            ->assertJsonPath('data.client_key', 'SB-Mid-client-test');

        $this->assertDatabaseHas('payments', ['id' => $payment->id, 'snap_token' => 'snap-token-test']);
        Http::assertSent(fn ($request) => $request->url() === 'https://app.sandbox.midtrans.com/snap/v1/transactions'
            && $request['transaction_details']['gross_amount'] === 42000);

        $this->postJson('/api/v1/payments/midtrans/notifications', [
            'order_id' => 'HY-test-order',
            'status_code' => '200',
            'gross_amount' => '42000.00',
            'signature_key' => hash('sha512', 'HY-test-order20042000.00SB-Mid-server-test'),
            'transaction_status' => 'settlement',
        ])->assertOk();

        $this->assertDatabaseHas('payments', ['id' => $payment->id, 'status' => 'paid']);
        $this->assertDatabaseHas('service_jobs', ['id' => $job->id, 'status' => 'accepted']);

        $this->authenticate($worker, 'active-worker-token');
        $this->getJson('/api/v1/worker/active-jobs')
            ->assertOk()
            ->assertJsonPath('data.0.id', $job->id)
            ->assertJsonPath('data.0.status', 'accepted');

        $this->patchJson("/api/v1/worker/jobs/{$job->id}/status", ['status' => 'in_progress'])
            ->assertOk();
        $this->patchJson("/api/v1/worker/jobs/{$job->id}/status", ['status' => 'completed'])
            ->assertOk();
        $this->assertDatabaseHas('service_jobs', ['id' => $job->id, 'status' => 'completed']);
    }

    public function test_worker_cannot_skip_the_accepted_stage_when_updating_job_status(): void
    {
        $customer = $this->customer();
        $worker = $this->worker();
        $job = $this->createJob($customer, ['status' => 'accepted']);
        $this->createOffer($job, $worker, 30000, 'accepted');

        $this->authenticate($worker, 'skipping-worker-token');

        $this->patchJson("/api/v1/worker/jobs/{$job->id}/status", ['status' => 'completed'])
            ->assertStatus(422);

        $this->assertDatabaseHas('service_jobs', ['id' => $job->id, 'status' => 'accepted']);
    }

    public function test_a_worker_cannot_move_a_job_that_belongs_to_another_worker(): void
    {
        $customer = $this->customer();
        $assignedWorker = $this->worker();
        $otherWorker = $this->worker();
        $job = $this->createJob($customer, ['status' => 'accepted']);
        $this->createOffer($job, $assignedWorker, 30000, 'accepted');

        $this->authenticate($otherWorker, 'other-worker-token');

        $this->patchJson("/api/v1/worker/jobs/{$job->id}/status", ['status' => 'in_progress'])
            ->assertStatus(403);
    }

    public function test_customer_cannot_read_or_cancel_a_job_that_is_not_theirs(): void
    {
        $owner = $this->customer();
        $stranger = $this->customer();
        $job = $this->createJob($owner);

        $this->authenticate($stranger, 'stranger-token');

        $this->getJson("/api/v1/jobs/{$job->id}")->assertStatus(403);
        $this->postJson("/api/v1/jobs/{$job->id}/cancel")->assertStatus(403);
        $this->assertDatabaseHas('service_jobs', ['id' => $job->id, 'status' => 'open']);
    }

    public function test_job_listing_is_scoped_to_the_role_of_the_caller(): void
    {
        $owner = $this->customer();
        $otherCustomer = $this->customer();
        $worker = $this->worker();
        $admin = $this->admin();

        $ownJob = $this->createJob($owner);
        $otherJob = $this->createJob($otherCustomer);

        $this->authenticate($owner, 'owner-token');
        $this->getJson('/api/v1/jobs')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $ownJob->id);

        $this->authenticate($worker, 'listing-worker-token');
        $this->getJson('/api/v1/jobs')
            ->assertOk()
            ->assertJsonCount(2, 'data');

        $this->authenticate($admin, 'listing-admin-token');
        $this->getJson('/api/v1/jobs')
            ->assertOk()
            ->assertJsonCount(2, 'data');
    }

    public function test_a_new_job_takes_its_owner_from_the_token_not_the_request_body(): void
    {
        $customer = $this->customer();
        $imposter = $this->customer();

        $this->authenticate($customer, 'owner-of-posting-token');

        $response = $this->postJson('/api/v1/jobs', [
            'customer_id' => $imposter->id,
            'category_id' => $this->categoryId(),
            'location_id' => $this->locationId(),
            'title' => 'Pick up a parcel',
            'description' => 'Collect the parcel at the front desk.',
            'difficulty' => 'easy',
            'budget_min' => 15000,
            'budget_max' => 25000,
        ])->assertCreated();

        $this->assertDatabaseHas('service_jobs', [
            'title' => 'Pick up a parcel',
            'customer_id' => $customer->id,
            'status' => 'open',
        ]);
        $this->assertDatabaseMissing('service_jobs', [
            'title' => 'Pick up a parcel',
            'customer_id' => $imposter->id,
        ]);
        $this->assertNotNull($response->json('data.id'));
    }

    public function test_a_customer_can_pin_the_exact_pickup_point_of_a_job(): void
    {
        $customer = $this->customer();
        $this->authenticate($customer, 'map-customer-token');

        $response = $this->postJson('/api/v1/jobs', [
            'category_id' => $this->categoryId(),
            'location_id' => $this->locationId(),
            'title' => 'Meet at the kiosk',
            'description' => 'Meet me at the kiosk in front of the library.',
            'difficulty' => 'easy',
            'budget_min' => 15000,
            'budget_max' => 25000,
            'address_detail' => 'In front of the library entrance',
            'pickup_latitude' => -6.9712345,
            'pickup_longitude' => 107.6287654,
        ])->assertCreated();

        $this->assertDatabaseHas('service_jobs', [
            'id' => $response->json('data.id'),
            'pickup_latitude' => -6.9712345,
            'pickup_longitude' => 107.6287654,
            'address_detail' => 'In front of the library entrance',
        ]);

        $this->assertSame(-6.9712345, $response->json('data.pickup_latitude'));
        $this->assertSame(107.6287654, $response->json('data.pickup_longitude'));
    }

    public function test_a_pickup_point_needs_both_coordinates_and_stays_on_the_map(): void
    {
        $customer = $this->customer();
        $this->authenticate($customer, 'broken-map-token');

        $this->postJson('/api/v1/jobs', [
            'category_id' => $this->categoryId(),
            'location_id' => $this->locationId(),
            'title' => 'Half a coordinate',
            'description' => 'Only the latitude was sent.',
            'difficulty' => 'easy',
            'budget_min' => 15000,
            'budget_max' => 25000,
            'pickup_latitude' => -6.9712345,
        ])->assertStatus(422)->assertJsonValidationErrors('pickup_longitude');

        $this->postJson('/api/v1/jobs', [
            'category_id' => $this->categoryId(),
            'location_id' => $this->locationId(),
            'title' => 'Off the planet',
            'description' => 'The latitude is not on earth.',
            'difficulty' => 'easy',
            'budget_min' => 15000,
            'budget_max' => 25000,
            'pickup_latitude' => 120,
            'pickup_longitude' => 107.6287654,
        ])->assertStatus(422)->assertJsonValidationErrors('pickup_latitude');

        $this->assertDatabaseMissing('service_jobs', ['title' => 'Half a coordinate']);
        $this->assertDatabaseMissing('service_jobs', ['title' => 'Off the planet']);
    }

    public function test_a_customer_can_pin_both_the_pickup_and_the_destination_point(): void
    {
        $customer = $this->customer();
        $this->authenticate($customer, 'delivery-customer-token');

        $response = $this->postJson('/api/v1/jobs', [
            'category_id' => $this->categoryId(),
            'location_id' => $this->locationId(),
            'title' => 'Deliver the parcel',
            'description' => 'Deliver the parcel from the kiosk to the dormitory.',
            'difficulty' => 'easy',
            'budget_min' => 15000,
            'budget_max' => 25000,
            'address_detail' => 'In front of the library entrance',
            'pickup_latitude' => -6.9712345,
            'pickup_longitude' => 107.6287654,
            'destination_latitude' => -6.9693480,
            'destination_longitude' => 107.6281410,
            'destination_note' => 'Dormitory B, second floor',
        ])->assertCreated();

        $this->assertDatabaseHas('service_jobs', [
            'id' => $response->json('data.id'),
            'pickup_latitude' => -6.9712345,
            'pickup_longitude' => 107.6287654,
            'destination_latitude' => -6.9693480,
            'destination_longitude' => 107.6281410,
            'destination_note' => 'Dormitory B, second floor',
        ]);

        $this->assertSame(-6.9693480, $response->json('data.destination_latitude'));
        $this->assertSame(107.6281410, $response->json('data.destination_longitude'));
    }

    public function test_a_destination_point_needs_both_coordinates(): void
    {
        $customer = $this->customer();
        $this->authenticate($customer, 'broken-destination-token');

        $this->postJson('/api/v1/jobs', [
            'category_id' => $this->categoryId(),
            'location_id' => $this->locationId(),
            'title' => 'Half a destination',
            'description' => 'Only the destination latitude was sent.',
            'difficulty' => 'easy',
            'budget_min' => 15000,
            'budget_max' => 25000,
            'destination_latitude' => -6.9693480,
        ])->assertStatus(422)->assertJsonValidationErrors('destination_longitude');

        $this->postJson('/api/v1/jobs', [
            'category_id' => $this->categoryId(),
            'location_id' => $this->locationId(),
            'title' => 'Destination off the planet',
            'description' => 'The destination longitude is not on earth.',
            'difficulty' => 'easy',
            'budget_min' => 15000,
            'budget_max' => 25000,
            'destination_latitude' => -6.9693480,
            'destination_longitude' => 200,
        ])->assertStatus(422)->assertJsonValidationErrors('destination_longitude');

        $this->assertDatabaseMissing('service_jobs', ['title' => 'Half a destination']);
        $this->assertDatabaseMissing('service_jobs', ['title' => 'Destination off the planet']);
    }

    public function test_the_assigned_helper_can_drag_the_meeting_point_to_the_exact_spot(): void
    {
        $customer = $this->customer();
        $worker = $this->worker();
        $job = $this->createJob($customer, [
            'status' => 'accepted',
            'pickup_latitude' => -6.9712345,
            'pickup_longitude' => 107.6287654,
            'destination_latitude' => -6.9693480,
            'destination_longitude' => 107.6281410,
        ]);
        $this->createOffer($job, $worker, 30000, 'accepted');

        $this->authenticate($worker, 'dragging-worker-token');

        $this->patchJson("/api/v1/worker/jobs/{$job->id}/points", [
            'pickup_latitude' => -6.9719000,
            'pickup_longitude' => 107.6291000,
            'destination_latitude' => -6.9693480,
            'destination_longitude' => 107.6281410,
        ])->assertOk()->assertJsonPath('data.pickup_latitude', -6.9719);

        $this->assertDatabaseHas('service_jobs', [
            'id' => $job->id,
            'pickup_latitude' => -6.9719000,
            'pickup_longitude' => 107.6291000,
            'destination_latitude' => -6.9693480,
            'points_adjusted_by' => $worker->id,
        ]);
    }

    public function test_a_worker_who_is_not_the_assigned_helper_cannot_move_the_meeting_point(): void
    {
        $customer = $this->customer();
        $assignedWorker = $this->worker();
        $otherWorker = $this->worker();
        $job = $this->createJob($customer, [
            'status' => 'accepted',
            'pickup_latitude' => -6.9712345,
            'pickup_longitude' => 107.6287654,
        ]);
        $this->createOffer($job, $assignedWorker, 30000, 'accepted');

        $this->authenticate($otherWorker, 'stranger-worker-token');

        $this->patchJson("/api/v1/worker/jobs/{$job->id}/points", [
            'pickup_latitude' => -6.9600000,
            'pickup_longitude' => 107.6000000,
        ])->assertStatus(403);

        $this->assertDatabaseHas('service_jobs', [
            'id' => $job->id,
            'pickup_latitude' => -6.9712345,
            'points_adjusted_by' => null,
        ]);
    }

    public function test_the_assigned_helper_can_open_the_job_they_were_taken_on(): void
    {
        $customer = $this->customer();
        $assignedWorker = $this->worker();
        $otherWorker = $this->worker();
        $job = $this->createJob($customer, ['status' => 'accepted']);
        $this->createOffer($job, $assignedWorker, 30000, 'accepted');

        $this->authenticate($assignedWorker, 'assigned-worker-token');

        $this->getJson("/api/v1/jobs/{$job->id}")->assertOk()->assertJsonPath('data.id', $job->id);

        $this->authenticate($otherWorker, 'other-worker-token');

        $this->getJson("/api/v1/jobs/{$job->id}")->assertStatus(403);
    }

    public function test_any_helper_can_propose_a_meeting_point_while_the_job_is_still_open(): void
    {
        $customer = $this->customer();
        $worker = $this->worker();
        $job = $this->createJob($customer, [
            'status' => 'open',
            'pickup_latitude' => -6.9712345,
            'pickup_longitude' => 107.6287654,
            'destination_latitude' => -6.9693480,
            'destination_longitude' => 107.6281410,
        ]);

        $this->authenticate($worker, 'browsing-worker-token');

        $this->patchJson("/api/v1/worker/jobs/{$job->id}/points", [
            'pickup_latitude' => -6.9725000,
            'pickup_longitude' => 107.6295000,
            'destination_latitude' => -6.9693480,
            'destination_longitude' => 107.6281410,
        ])->assertOk()->assertJsonPath('data.pickup_latitude', -6.9725);

        $this->assertDatabaseHas('service_jobs', [
            'id' => $job->id,
            'pickup_latitude' => -6.9725000,
            'points_adjusted_by' => $worker->id,
        ]);
    }

    public function test_a_dragged_meeting_point_needs_both_coordinates(): void
    {
        $customer = $this->customer();
        $worker = $this->worker();
        $job = $this->createJob($customer, ['status' => 'accepted']);
        $this->createOffer($job, $worker, 30000, 'accepted');

        $this->authenticate($worker, 'half-dragged-worker-token');

        $this->patchJson("/api/v1/worker/jobs/{$job->id}/points", [
            'pickup_latitude' => -6.9712345,
        ])->assertStatus(422)->assertJsonValidationErrors('pickup_longitude');

        $this->assertDatabaseHas('service_jobs', ['id' => $job->id, 'points_adjusted_by' => null]);
    }

    public function test_unverified_students_cannot_act_on_the_marketplace(): void
    {
        $pending = User::factory()->create([
            'role' => 'customer',
            'verification_status' => 'pending',
        ]);

        $this->authenticate($pending, 'pending-token');

        $this->getJson('/api/v1/jobs')
            ->assertStatus(403)
            ->assertJsonPath('verification_status', 'pending');

        $this->postJson('/api/v1/jobs', [
            'category_id' => $this->categoryId(),
            'location_id' => $this->locationId(),
            'title' => 'Blocked job',
            'description' => 'Should never be created.',
            'difficulty' => 'easy',
            'budget_min' => 15000,
            'budget_max' => 25000,
        ])->assertStatus(403);
    }

    public function test_role_middleware_rejects_a_customer_using_a_worker_endpoint(): void
    {
        $customer = $this->customer();

        $this->authenticate($customer, 'wrong-role-token');

        $this->getJson('/api/v1/worker/stats')->assertStatus(403);
        $this->getJson('/api/v1/customer/stats')->assertOk();
    }

    public function test_logout_revokes_the_token_and_auth_me_returns_the_profile(): void
    {
        $customer = $this->customer();

        $this->authenticate($customer, 'logout-token');

        $this->getJson('/api/v1/auth/me')
            ->assertOk()
            ->assertJsonPath('data.role', 'customer');

        $this->postJson('/api/v1/auth/logout')->assertOk();

        $this->getJson('/api/v1/auth/me')->assertStatus(401);
    }

    public function test_a_customer_reviews_a_completed_job_once_and_the_worker_rating_updates(): void
    {
        $customer = $this->customer();
        $worker = $this->worker();
        $job = $this->createJob($customer, ['status' => 'completed']);
        $this->createOffer($job, $worker, 30000, 'accepted');

        $this->authenticate($customer, 'reviewer-token');

        $this->postJson("/api/v1/jobs/{$job->id}/reviews", [
            'rating' => 5,
            'comment' => 'Fast and reliable.',
        ])->assertCreated();

        $this->assertDatabaseHas('reviews', [
            'service_job_id' => $job->id,
            'reviewer_id' => $customer->id,
            'worker_id' => $worker->id,
            'rating' => 5,
        ]);
        $this->assertDatabaseHas('users', [
            'id' => $worker->id,
            'rating_avg' => 5,
            'rating_count' => 1,
        ]);

        $this->postJson("/api/v1/jobs/{$job->id}/reviews", ['rating' => 1])->assertStatus(422);
        $this->assertSame(1, $worker->fresh()->rating_count);
    }

    public function test_a_customer_cancels_an_open_job_and_pending_offers_are_rejected(): void
    {
        $customer = $this->customer();
        $worker = $this->worker();
        $job = $this->createJob($customer);
        $offer = $this->createOffer($job, $worker, 25000, 'pending');

        $this->authenticate($customer, 'canceller-token');

        $this->postJson("/api/v1/jobs/{$job->id}/cancel")
            ->assertOk()
            ->assertJsonPath('data.status', 'cancelled');

        $this->assertDatabaseHas('offers', ['id' => $offer->id, 'status' => 'rejected']);
    }

    public function test_the_negotiation_thread_records_offers_counters_and_the_final_price(): void
    {
        $customer = $this->customer();
        $worker = $this->worker();
        $job = $this->createJob($customer);
        $offer = $this->createOffer($job, $worker, 30000, 'pending');

        $this->authenticate($customer, 'negotiator-token');
        $this->postJson("/api/v1/offers/{$offer->id}/counter", [
            'price' => 27000,
            'body' => 'Could you do it for 27k?',
        ])->assertOk();

        $this->assertDatabaseHas('offers', [
            'id' => $offer->id,
            'status' => 'countered',
            'counter_price' => 27000,
        ]);
        $this->assertDatabaseHas('offer_messages', [
            'offer_id' => $offer->id,
            'kind' => 'counter',
            'price' => 27000,
        ]);

        $this->authenticate($worker, 'countering-worker-token');
        $this->postJson("/api/v1/offers/{$offer->id}/respond", ['action' => 'accept'])
            ->assertOk()
            ->assertJsonPath('data.proposed_price', 27000)
            ->assertJsonPath('data.status', 'pending');
    }

    public function test_accepted_offers_agree_on_the_negotiated_price(): void
    {
        $customer = $this->customer();
        $worker = $this->worker();
        $job = $this->createJob($customer);
        $offer = $this->createOffer($job, $worker, 30000);

        $this->authenticate($customer, 'accepting-token');
        $this->postJson("/api/v1/offers/{$offer->id}/counter", ['price' => 27000])->assertOk();

        $this->authenticate($worker, 'negotiating-worker-token');
        $this->postJson("/api/v1/offers/{$offer->id}/respond", ['action' => 'accept'])->assertOk();

        $this->authenticate($customer, 'accepting-customer-token');
        $this->postJson("/api/v1/offers/{$offer->id}/accept")
            ->assertOk()
            ->assertJsonPath('data.offer.proposed_price', 27000);

        $this->assertDatabaseHas('payments', [
            'offer_id' => $offer->id,
            'amount' => 27000,
            'status' => 'pending',
        ]);
    }

    public function test_a_customer_cannot_accept_a_counter_offer_the_helper_has_not_answered(): void
    {
        $customer = $this->customer();
        $worker = $this->worker();
        $job = $this->createJob($customer);
        $offer = $this->createOffer($job, $worker, 30000, 'countered');
        $offer->update(['counter_price' => 27000]);

        $this->authenticate($customer, 'impatient-customer-token');

        $this->postJson("/api/v1/offers/{$offer->id}/accept")->assertStatus(422);

        $this->assertDatabaseHas('offers', ['id' => $offer->id, 'status' => 'countered']);
        $this->assertDatabaseMissing('payments', ['offer_id' => $offer->id]);
    }

    public function test_a_worker_can_counter_back_and_the_customer_can_answer_again(): void
    {
        $customer = $this->customer();
        $worker = $this->worker();
        $job = $this->createJob($customer);
        $offer = $this->createOffer($job, $worker, 30000);

        $this->authenticate($customer, 'first-customer-token');
        $this->postJson("/api/v1/offers/{$offer->id}/counter", ['price' => 27000])->assertOk();

        $this->authenticate($worker, 'countering-back-worker-token');
        $this->postJson("/api/v1/offers/{$offer->id}/respond", [
            'action' => 'counter',
            'price' => 29000,
        ])
            ->assertOk()
            ->assertJsonPath('data.status', 'pending')
            ->assertJsonPath('data.proposed_price', 29000);

        $this->assertDatabaseHas('offers', [
            'id' => $offer->id,
            'status' => 'pending',
            'proposed_price' => 29000,
            'counter_price' => null,
        ]);

        $this->authenticate($customer, 'second-customer-token');
        $this->postJson("/api/v1/offers/{$offer->id}/counter", ['price' => 28000])->assertOk();

        $this->assertDatabaseHas('offers', [
            'id' => $offer->id,
            'status' => 'countered',
            'counter_price' => 28000,
        ]);
    }

    public function test_each_negotiation_step_is_logged_with_its_kind(): void
    {
        $customer = $this->customer();
        $worker = $this->worker();
        $job = $this->createJob($customer);
        $offer = $this->createOffer($job, $worker, 30000);

        $this->authenticate($customer, 'logging-customer-token');
        $this->postJson("/api/v1/offers/{$offer->id}/counter", ['price' => 27000])->assertOk();

        $this->authenticate($worker, 'logging-worker-token');
        $this->postJson("/api/v1/offers/{$offer->id}/respond", ['action' => 'accept'])->assertOk();

        $this->assertDatabaseHas('offer_messages', [
            'offer_id' => $offer->id,
            'kind' => 'counter',
            'price' => 27000,
        ]);
        $this->assertDatabaseHas('offer_messages', [
            'offer_id' => $offer->id,
            'kind' => 'accept',
            'price' => 27000,
        ]);
    }

    public function test_suggested_price_respects_the_category_limits(): void
    {
        $customer = $this->customer();
        $this->authenticate($customer, 'pricing-token');

        $this->getJson("/api/v1/pricing/suggestion?category_id={$this->categoryId()}&difficulty=hard")
            ->assertOk()
            ->assertJsonPath('data.limit_min', 10000)
            ->assertJsonPath('data.limit_max', 50000);
    }

    public function test_a_job_beyond_the_category_budget_limits_is_rejected(): void
    {
        $customer = $this->customer();
        $this->authenticate($customer, 'budget-token');

        $this->postJson('/api/v1/jobs', [
            'category_id' => $this->categoryId(),
            'location_id' => $this->locationId(),
            'title' => 'Too expensive',
            'description' => 'Well beyond the allowed budget.',
            'difficulty' => 'easy',
            'budget_min' => 100000,
            'budget_max' => 200000,
        ])->assertStatus(422);
    }

    public function test_a_cash_payment_is_confirmed_without_a_gateway(): void
    {
        $customer = $this->customer();
        $worker = $this->worker();
        $job = $this->createJob($customer, ['status' => 'accepted']);
        $offer = $this->createOffer($job, $worker, 25000, 'accepted');
        $payment = Payment::create([
            'service_job_id' => $job->id,
            'offer_id' => $offer->id,
            'midtrans_order_id' => 'HY-cash-order',
            'amount' => 25000,
            'method' => 'cash',
            'status' => 'pending',
        ]);

        $this->authenticate($customer, 'cash-token');

        $this->postJson("/api/v1/payments/{$payment->id}/checkout")
            ->assertOk()
            ->assertJsonPath('data.requires_gateway', false)
            ->assertJsonPath('data.snap_token', null);

        // Customer tidak boleh mengonfirmasi sendiri.
        $this->postJson("/api/v1/worker/payments/{$payment->id}/confirm-cash")->assertStatus(403);
        $this->assertDatabaseHas('payments', ['id' => $payment->id, 'status' => 'pending']);

        // Worker yang menerima uang yang mengonfirmasi.
        $this->authenticate($worker, 'cash-worker-token');
        $this->postJson("/api/v1/worker/payments/{$payment->id}/confirm-cash")->assertOk();
        $this->assertDatabaseHas('payments', ['id' => $payment->id, 'status' => 'paid']);
    }

    public function test_a_worker_cannot_offer_twice_on_the_same_job(): void
    {
        $customer = $this->customer();
        $worker = $this->worker();
        $job = $this->createJob($customer);
        $this->createOffer($job, $worker, 25000, 'pending');

        $this->authenticate($worker, 'double-offer-token');

        $this->postJson("/api/v1/jobs/{$job->id}/offers", ['proposed_price' => 26000])
            ->assertStatus(422);
    }

    public function test_the_job_board_flips_to_negotiating_when_the_first_offer_arrives(): void
    {
        $customer = $this->customer();
        $worker = $this->worker();
        $job = $this->createJob($customer);

        $this->authenticate($worker, 'first-offer-token');

        $this->postJson("/api/v1/jobs/{$job->id}/offers", [
            'proposed_price' => 22000,
            'message' => 'I can help with this.',
        ])->assertCreated();

        $this->assertDatabaseHas('service_jobs', ['id' => $job->id, 'status' => 'negotiating']);
        $this->assertDatabaseHas('offer_messages', [
            'offer_id' => Offer::where('service_job_id', $job->id)->value('id'),
            'kind' => 'offer',
            'price' => 22000,
        ]);
    }

    public function test_an_admin_can_manage_users_jobs_and_settings(): void
    {
        $admin = $this->admin();
        $student = $this->customer();
        $job = $this->createJob($student);

        $this->authenticate($admin, 'admin-token');

        $this->getJson('/api/v1/admin/users')->assertOk()->assertJsonCount(1, 'data');
        $this->getJson('/api/v1/admin/jobs')->assertOk()->assertJsonCount(1, 'data');

        $this->patchJson("/api/v1/admin/users/{$student->id}", ['verification_status' => 'approved'])
            ->assertOk();
        $this->assertDatabaseHas('users', ['id' => $student->id, 'verification_status' => 'approved']);

        $this->patchJson("/api/v1/admin/jobs/{$job->id}", ['status' => 'cancelled'])->assertOk();
        $this->assertDatabaseHas('service_jobs', ['id' => $job->id, 'status' => 'cancelled']);

        $this->patchJson('/api/v1/admin/settings/chat_lock_hours', ['value' => '48'])->assertOk();
        $this->assertDatabaseHas('platform_settings', [
            'key' => 'chat_lock_hours',
            'value' => '48',
        ]);
    }

    public function test_a_customer_cannot_reach_the_admin_endpoints(): void
    {
        $customer = $this->customer();

        $this->authenticate($customer, 'not-admin-token');

        $this->getJson('/api/v1/admin/users')->assertStatus(403);
        $this->getJson('/api/v1/admin/stats')->assertStatus(403);
    }

    private function customer(): User
    {
        return User::factory()->create([
            'role' => 'customer',
            'verification_status' => 'approved',
        ]);
    }

    private function worker(): User
    {
        return User::factory()->create([
            'role' => 'worker',
            'verification_status' => 'approved',
        ]);
    }

    private function admin(): User
    {
        return User::factory()->create([
            'role' => 'admin',
            'verification_status' => 'approved',
        ]);
    }

    private function categoryId(): int
    {
        return Category::firstOrCreate(
            ['slug' => 'delivery'],
            ['name' => 'Delivery', 'base_price' => 20000, 'min_price' => 10000, 'max_price' => 50000],
        )->id;
    }

    private function locationId(): int
    {
        return CampusLocation::firstOrCreate(
            ['code' => 'GKU'],
            ['name' => 'Gedung Kuliah Umum', 'latitude' => -6.9730070, 'longitude' => 107.6303390],
        )->id;
    }

    private function createJob(User $customer, array $attributes = []): ServiceJob
    {
        return ServiceJob::create([
            'customer_id' => $customer->id,
            'category_id' => $this->categoryId(),
            'location_id' => $this->locationId(),
            'title' => 'Deliver documents',
            'description' => 'Pick up and deliver documents.',
            'difficulty' => 'easy',
            'budget_min' => 20000,
            'budget_max' => 50000,
            ...$attributes,
        ]);
    }

    private function createOffer(ServiceJob $job, User $worker, int $price, string $status = 'pending'): Offer
    {
        return Offer::create([
            'service_job_id' => $job->id,
            'worker_id' => $worker->id,
            'proposed_price' => $price,
            'status' => $status,
        ]);
    }

    private function authenticate(User $user, string $token): void
    {
        Cache::put("auth_token_{$token}", $user->id, now()->addHour());
        $this->withToken($token);
    }
}
