# CineGo – Movie Ticket Reservation

A front-end demo for a movie ticket reservation system. Customers can book seats and snacks; staff and managers manage bookings, movies, and sales.

**Note:** This is a pure front-end demo. All data is stored in `localStorage`. Role checks are not real security.

## Features

- **Customer portal** (`customer.html`)
  - Browse movies and reserve seats
  - Optional snacks
  - Guest booking (keeps a reference number) or sign up / log in
  - Logged-in customers can view **My Bookings** and waitlist notifications
  - Senior/PWD discount applies to tickets only

- **Staff / Manager portal** (`staff.html`)
  - Single login page; access depends on role

| Role    | Login              | Access |
|---------|--------------------|--------|
| Manager | `manager` / `manager123` | Bookings & Waitlist (accept/deny) + Ticket Sales History + Snack Sales History + Movie Management + Snacks |
| Staff   | `staff1` / `staff1123` or `staff2` / `staff2123` | Bookings & Waitlist (accept/deny only) |

## Booking Flow

1. Customer books → status **"Waiting for staff"** (seats are held)
2. Staff or manager **Accept** or **Deny** on the Bookings & Waitlist tab
3. Denying frees the seats and notifies the next person on the waitlist
4. Accepted bookings are locked (cannot be cancelled)

Snacks: stock decreases on booking and is restored if the booking is denied.

## How to Run

Serve all pages from the **same origin** so they share `localStorage`:

```bash
# Using Python
python -m http.server 8000

# Or PHP
php -S localhost:8000

# Or VS Code Live Server
```

Then open:

- http://localhost:8000/          → choose portal
- http://localhost:8000/customer.html
- http://localhost:8000/staff.html

You can keep the customer page and staff panel open in two tabs; they stay in sync automatically.

## Project Structure

```
├── index.html          # Portal chooser
├── customer.html       # Customer booking interface
├── staff.html          # Staff / manager panel
├── style.css           # Shared styles
├── core.js             # Shared utilities / data layer
├── customer.js         # Customer logic
├── staff.js            # Staff / manager logic
├── images/             # Movie posters and logos
└── README.md
```

## Demo Credentials

- **Manager:** `manager` / `manager123`
- **Staff:** `staff1` / `staff1123` or `staff2` / `staff2123`
