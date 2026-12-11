# PingBoard

Full-stack uptime monitoring and public status page platform built with the MERN stack.

## Live Deployment

* **Frontend (Vercel):** https://ping-board.vercel.app
* **Backend API (Render):** https://pingboard-api-kv56.onrender.com

## Architecture & Tech Stack

* **Frontend:** React 19, Vite, Tailwind CSS, React Router (`client/`)
* **Backend:** Node.js, Express, JWT Authentication, Zod Validation (`server/`)
* **Database:** MongoDB Atlas with Mongoose ODM
* **Background Scheduler:** Automated HTTP health-check worker with SSRF protection, latency tracking, and automatic incident lifecycle detection

## Local Setup

### 1. Backend (`server/`)

    cd server
    cp .env.example .env
    npm install
    npm start

### 2. Frontend (`client/`)

    cd client
    echo "VITE_API_URL=http://localhost:5001/api" > .env
    npm install
    npm run dev
