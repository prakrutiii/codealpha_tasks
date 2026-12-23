# Simple E-commerce Store: ScoopCart

An online ice cream store built for the CodeAlpha Full Stack Development Internship (Task 1).

![Home](docs/screenshots/home.png)

## Features
- User registration and login (JWT in httpOnly cookies)
- Product listing with search and filters
- Product details page
- Shopping cart
- Order processing with Cash on Delivery
- Order history, order details and cancellation

## Tech stack
React (Vite), Tailwind CSS, Node.js, Express.js, MongoDB (Mongoose)

## Screenshots
| | |
|---|---|
| ![Product](docs/screenshots/product.png) | ![Cart](docs/screenshots/cart.png) |
| ![Checkout](docs/screenshots/checkout.png) | ![Order success](docs/screenshots/order-success.png) |

## Run locally
Requires Node.js 20+ and a MongoDB connection string.

    cd server
    npm install
    copy .env.example .env
    npm run seed
    npm run dev

In a second terminal:

    cd client
    npm install
    npm run dev

## Author
Prakruti Donga
