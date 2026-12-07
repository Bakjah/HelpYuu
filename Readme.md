<div align="center">

# HelpYuu

### Your Campus, Your Helper

A campus-based service marketplace that connects Telkom University students who need help with students ready to provide it.

[Explore the Figma Design](https://www.figma.com/design/9ipaEmMWoYl9b5D6dsGFHi)

</div>

---

## About

**HelpYuu** is a web-based service marketplace designed exclusively for Telkom University students. It helps students request everyday services and gives other students an opportunity to earn extra income by completing those requests.

Customers can publish a job, set a budget, receive offers from Workers, compare profiles and prices, negotiate, and track the job through its lifecycle.

HelpYuu aims to build a more connected, helpful, and trusted campus community through student verification and a structured job-management experience.

## Key Features

- **Campus-focused marketplace** — designed for the Telkom University student community.
- **Student verification** — registration includes an active Student ID Card (KTM) for Admin review.
- **Flexible pricing** — customers set a price or budget, while Workers can submit offers and negotiate.
- **Centralized job management** — customers manage the entire job process from **My Jobs**.
- **Offer comparison** — compare Worker offers, profiles, and ratings before choosing.
- **24-hour chat** — WhatsApp-inspired conversations that become read-only after 24 hours.
- **Multiple payment methods** — Bank Transfer, E-Wallet, QRIS, and Cash.
- **Ratings and reviews** — customers can review Workers after a completed job.
- **Role-based experience** — separate Customer, Worker, and Admin workflows.

## Service Categories

| Category | Description |
| --- | --- |
| Ride / Pickup | Help with student pickup or drop-off |
| Item Delivery | Delivery of documents, packages, and other items |
| Cleaning | Cleaning rooms, dorms, or specific areas |
| Other Services | Custom jobs created by the Customer |

For **Other Services**, customers can define their own job title, description, and price, then discuss details and negotiate with interested Workers.

## User Roles

### Customer
Students who need a service can:
- Create and manage job requests.
- Set job details, location, schedule, and budget.
- Receive, compare, and negotiate offers.
- Select a Worker and monitor job progress.
- Manage payments and view payment history.
- Rate and review completed work.

### Worker
Students who provide services can:
- Browse available jobs.
- Search and filter jobs by category, location, and price.
- Submit and manage offers.
- View job details and Customer information.
- Track active work and completed jobs.
- View work history, earnings, ratings, and reviews.

### Admin
Platform administrators can:
- Review and approve or reject KTM verification.
- Manage users and account status.
- Monitor and manage jobs.
- Manage job categories and platform pricing.
- Monitor transactions and payment status.
- View platform statistics, reports, and activity.

## How It Works

### Customer workflow

1. Register from the Landing Page and choose the Customer role.
2. Complete student information and upload an active KTM.
3. Wait for Admin verification.
4. Create a job with its description, category, location, schedule, and price.
5. Review incoming Worker offers in **My Jobs**.
6. Compare offers, negotiate, and select a Worker.
7. Coordinate through Messages and follow the job status.
8. Complete payment and leave a rating and review.

### Worker workflow

1. Register and choose the Worker role.
2. Complete student verification.
3. Browse available jobs in **Find Jobs**.
4. Open a job and submit an offer.
5. Negotiate with the Customer if needed.
6. Complete the agreed job and update its progress.
7. View completed work and earnings in Work History.

## Job Management

Customer jobs are managed through **My Jobs**. There is no separate **Find a Helper** page on the Customer side.

My Jobs groups requests into:

- **Finding Helper** — waiting for offers or a Worker.
- **Choosing Helper** — offers are available and the Customer is choosing.
- **Active Jobs** — a Worker has been selected and the job is underway.
- **Completed** — the job has been completed.
- **Cancelled** — the job has been cancelled.

### Job Statuses

| Status | Meaning |
| --- | --- |
| `Open` | Published and waiting for offers |
| `Negotiating` | Customer and Worker are discussing the job |
| `Accepted` | An offer has been accepted |
| `In Progress` | The job is being completed |
| `Completed` | The job is finished |
| `Cancelled` | The job has been cancelled |

## Pricing & Offers

HelpYuu uses a flexible pricing model.

- For predefined categories, the platform can provide recommended prices based on job difficulty.
- Customers can adjust their price within the platform's configured limits.
- Workers can submit offers.
- Customers can compare offers and negotiate before selecting a Worker.
- For custom jobs, Customers set the price themselves and can negotiate directly with interested Workers.

## 24-Hour Messaging

Messages are designed with a familiar, WhatsApp-inspired chat experience.

- Users can discuss job details, location, schedule, and price.
- Conversations display messages, timestamps, and the conversation history.
- Chat access is limited to **24 hours**.
- After 24 hours, the conversation is automatically locked.
- Locked chats are **read-only**: users can still view the history but cannot send new messages.
- Locked conversations remain visible in the Messages list with a `Locked` status.

## Payments & Reputation

Available payment methods:

- Bank Transfer
- E-Wallet
- QRIS
- Cash

Customers can view payment details, transaction status, and payment history. Payment gateway integration and automatic payment validation are part of the backend development scope.

After a job is completed, Customers can give a star rating and written feedback. Worker profiles can display ratings, completed-job counts, and work history to help Customers make informed decisions.

## Tech Stack

The planned development stack includes:

| Area | Technology |
| --- | --- |
| Frontend | React |
| Routing | React Router |
| Styling | CSS / Tailwind CSS |
| Backend | Laravel API |
| Database | MySQL |
| Local Development | Laragon |
| UI/UX Design | Figma |
| Version Control | Git & GitHub |

## UI/UX Design

HelpYuu's Figma design is organized into:

1. Brand & Design System
2. Public & Authentication
3. Customer Experience
4. Worker Experience
5. Admin Dashboard
6. Mobile Responsive

**Design file:** [HelpYuu — Telkom University Service Marketplace](https://www.figma.com/design/9ipaEmMWoYl9b5D6dsGFHi)

### Visual Identity

| Token | Value |
| --- | --- |
| Telkom Red | `#C70A2D` |
| White | `#FFFFFF` |
| Light Gray | `#F7F7F8` |
| Charcoal | `#242424` |

Typography: **Inter**

The visual direction is modern, minimal, professional, campus-oriented, and responsive. The logo uses an **H/Y monogram** with a red visual identity inspired by the campus atmosphere, without copying the official university logo.

## Project Status

HelpYuu is being developed as a campus service marketplace. Core product planning covers the Customer, Worker, and Admin experiences, job workflows, offers, messaging, payments, and reputation.

Features such as notifications, favorite Workers, live job tracking, user reports, cancellation policies, and extended analytics are considered future enhancements.

## Future Improvements

- Job and offer notifications
- Favorite Workers
- Worker availability controls
- Live job tracking
- User reporting
- Job cancellation policy
- Advanced analytics
- User activity history

## Project Goals

HelpYuu is built to:

- Make everyday student needs easier to handle.
- Create additional income opportunities for students.
- Provide a service marketplace dedicated to the campus community.
- Improve trust through student verification.
- Support transparent job progress and flexible price negotiation.

---

<div align="center">

**HelpYuu — Your Campus, Your Helper**

Made for the Telkom University student community.

</div>
