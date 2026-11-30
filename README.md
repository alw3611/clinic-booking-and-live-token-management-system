<div align="center">

# Advanced Clinic Management & Live Token Booking System

**A real-time outpatient clinic management and live token orchestration platform built with the MERN stack and TypeScript.**

![React](https://img.shields.io/badge/React-19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-5.x-007ACC?style=for-the-badge&logo=typescript&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-Express-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-Atlas-47A248?style=for-the-badge&logo=mongodb&logoColor=white)
![Socket.IO](https://img.shields.io/badge/Socket.IO-Real--Time-010101?style=for-the-badge&logo=socketdotio&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)

</div>

---

## 📋 Overview

The **Advanced Clinic Management and Live Token Booking System** is designed to modernize outpatient dermatology and skin care clinics. Traditional clinics struggle with crowded waiting rooms, static token queues, and manual record keeping. This platform solves these operational bottlenecks by combining session-based advance scheduling, WebSocket real-time queue broadcasting, dynamic wait-time estimation, and longitudinal skin condition tracking into a single, secure web application.

---

## ✨ Key Features

* 📅 **Session-Based Advance Booking & Atomic Token Engine:** Divides daily clinic hours into structured sessions (**Morning**, **Afternoon**, and **Evening**) with configurable slot quotas. Generates sequential, conflict-free tokens automatically for both online bookings and reception walk-ins.
* ⚡ **Real-Time Live Queue Synchronization (`Socket.IO`):** Broadcasts live consultation status updates (`WAITING`, `IN CABIN`, `COMPLETED`, `ABSENT`) instantaneously across patient and doctor/admin dashboards without page reloads.
* ⏱️ **Smart Wait-Time Predictor (Dynamic ETA):** Tracks actual consultation durations from completed visits in the active session to compute a rolling average pace, displaying accurate, live estimated wait times to waiting patients.
* 🔄 **Dynamic "I'm Running Late" Token Swap:** Empowers delayed patients to shift their queue position back by 2–3 slots with a single click, avoiding missed appointments and eliminating manual rescheduling overhead for receptionists.
* 📸 **Pre-Consultation Skin Condition Upload & Visual Timeline:** Allows patients to upload photos of skin symptoms during booking and provides doctors with a chronological **Before & After** comparison view across follow-up visits.
* 💳 **Digital Prescriptions & Online Payment Integration:** Enforces strict Role-Based Access Control (`JWT` + `bcryptjs`) where doctors/admins upload format-verified digital prescriptions (`Multer`) for secure patient download alongside integrated consultation fee settlement.

---

## 🛠️ Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, TypeScript, Vite, Tailwind CSS, Socket.IO Client |
| **Backend** | Node.js, Express.js, TypeScript, Socket.IO |
| **Database** | MongoDB Atlas (Mongoose ODM) |
| **Authentication & Security** | JSON Web Tokens (JWT), bcryptjs |
| **File Handling & Payments** | Multer (Multipart Uploads), Online Payment Gateway SDK |

---

## 📂 Project Structure

```text
clinic-booking-and-live-token-management-system/
├── server/               # Backend controllers, models, routes & Socket.IO logic
├── src/                  # React frontend components, pages & state management
├── .env.example          # Sample environment variables template
├── index.html            # Application entry HTML
├── server.ts             # Express & Socket.IO server entry point
├── package.json          # Project dependencies & scripts
└── tsconfig.json         # TypeScript configuration
```

---

## 🚀 Local Setup & Installation

### Prerequisites
* **Node.js** (v18 or higher)
* **MongoDB Atlas** cluster (or a local MongoDB instance)

### 1. Clone the Repository
```bash
git clone https://github.com/alw3611/clinic-booking-and-live-token-management-system.git
cd clinic-booking-and-live-token-management-system
```

### 2. Install Dependencies
```bash
npm install
```

### 3. Configure Environment Variables
Create a `.env` file in the root directory from the provided template:

**Windows (PowerShell):**
```powershell
Copy-Item .env.example .env
```

**macOS / Linux (Bash):**
```bash
cp .env.example .env
```

Update the `.env` file with your credentials:
```env
PORT=3000
MONGODB_URI=your_mongodb_atlas_connection_string
JWT_SECRET=your_super_secret_jwt_key
```
> **Note:** `.env` is ignored by Git to protect your credentials. If your MongoDB password contains special characters, make sure to URL-encode them.

### 4. Run the Application
Start the development server:
```bash
npm run dev
```

Once running, verify the database connection by visiting `http://localhost:3000/api/health`:
```json
{ "database": "connected" }
```
Any initial seed data from `.data/clinic_store.json` will automatically populate empty MongoDB collections on startup.