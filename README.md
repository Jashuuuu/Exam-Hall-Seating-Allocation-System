# Exam Hall Seating Allocation System

A complete MERN stack web application for managing exam hall seating allocations with a modern, elegant UI.

## Features

- **Admin Dashboard**: Overview of students, halls, exams, and allocations
- **Student Management**: Upload students via CSV or add manually
- **Hall Management**: Create and manage exam halls with capacity and grid configuration
- **Exam Management**: Schedule exams with dates and subjects
- **Seating Allocation**: Automatic row-wise seating algorithm with visualization
- **Seating Reports**: View, filter, search, and export seating data as PDF
- **Authentication**: JWT-based admin authentication
- **Modern UI**: Dark theme with glass morphism effects using the original design

## Tech Stack

### Frontend
- React 18
- React Router v6
- Tailwind CSS
- Axios
- PapaParse (CSV parsing)
- jsPDF (PDF generation)
- Vite

### Backend
- Node.js
- Express
- MongoDB with Mongoose
- JWT Authentication
- bcryptjs (password hashing)

## Prerequisites

- Node.js (v18 or higher)
- MongoDB Atlas account (or local MongoDB)
- npm or yarn

## Setup Instructions

### 1. Clone/Download the Project

The project is located at: `c:\full stack 3`

### 2. Backend Setup

```bash
cd backend
```

#### Configure Environment Variables

Edit `backend/.env` file:

```env
PORT=5000
MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/exam_seating?retryWrites=true&w=majority
JWT_SECRET=your_jwt_secret_key_change_this_in_production
```

**Replace:**
- `username:password@cluster.mongodb.net` with your MongoDB Atlas credentials
- `your_jwt_secret_key_change_this_in_production` with a secure random string

#### Install Dependencies

```bash
npm install
```

#### Start Backend Server

```bash
npm run dev
```

The backend will run on `http://localhost:5000`

### 3. Frontend Setup

```bash
cd frontend
```

#### Install Dependencies

```bash
npm install
```

#### Start Frontend Development Server

```bash
npm run dev
```

The frontend will run on `http://localhost:3000`

### 4. Create Admin Account

**Recommended: Use the seed script**

```bash
cd backend
node seedAdmin.js
```

This will create an admin account with:
- Email: `admin@sas.io`
- Password: `admin123`

**Alternative: Using the API endpoint**

```bash
curl -X POST http://localhost:5000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Admin",
    "email": "admin@sas.io",
    "password": "admin123"
  }'
```

**Default credentials after creation:**
- Email: `admin@sas.io`
- Password: `admin123`

## Usage

### 1. Login

Navigate to `http://localhost:3000` and login with your admin credentials.

### 2. Upload Students

- Go to **Upload** page
- Upload a CSV file with columns: `name, rollNumber, department`
- Or add students manually using the form
- Click "Commit" to save to database

**CSV Format Example:**
```csv
name,rollNumber,department
John Doe,202400001,Computer Science
Jane Smith,202400002,Mathematics
```

### 3. Manage Exam Halls

- Go to **Halls** page
- Click "Add New Hall"
- Enter hall name, capacity, rows, and columns
- Example: Main Auditorium, 200, 10, 20

### 4. Create Exams

- Go to **Halls** page
- Click "Add Exam"
- Enter exam name, subject, and date
- Example: CS102-FINAL, Data Structures, 2024-05-15

### 5. Generate Seating Allocation

- Go to **Allocation** page
- Select an exam from the dropdown
- Select a hall to view the seating grid
- Click "Generate Auto-Allocation" to assign students
- The algorithm fills halls row-wise based on capacity

### 6. View Reports

- Go to **Reports** page
- View all seating allocations
- Filter by hall, department, or search by name/student ID
- Download as PDF using the "Download PDF" button

## API Endpoints

### Authentication
- `POST /api/auth/login` - Login admin
- `POST /api/auth/register` - Create admin account

### Students
- `GET /api/students` - Get all students
- `POST /api/students` - Add single student
- `POST /api/students/bulk` - Bulk add students
- `DELETE /api/students/:id` - Delete student

### Halls
- `GET /api/halls` - Get all halls
- `POST /api/halls` - Add new hall
- `PUT /api/halls/:id` - Update hall
- `DELETE /api/halls/:id` - Delete hall

### Exams
- `GET /api/exams` - Get all exams
- `POST /api/exams` - Add new exam
- `DELETE /api/exams/:id` - Delete exam

### Seating
- `GET /api/seating` - Get all allocations
- `GET /api/seating/exam/:examId/hall/:hallId` - Get allocations for specific exam/hall
- `POST /api/seating/generate` - Generate seating allocation
- `DELETE /api/seating/:id` - Delete allocation

## Seating Algorithm

The allocation algorithm:
1. Sorts halls by capacity (largest first)
2. Sorts students by roll number
3. Fills halls row-wise from top-left
4. Assigns seat numbers in format: `A-001`, `A-002`, etc.
5. Ensures no overflow beyond hall capacity
6. Prevents duplicate allocations

## Project Structure

```
c:\full stack 3\
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── Sidebar.jsx
│   │   │   └── TopNav.jsx
│   │   ├── context/
│   │   │   └── AuthContext.jsx
│   │   ├── pages/
│   │   │   ├── Login.jsx
│   │   │   ├── AdminDashboard.jsx
│   │   │   ├── UploadStudents.jsx
│   │   │   ├── ManageExamHalls.jsx
│   │   │   ├── SeatingAllocation.jsx
│   │   │   └── SeatingReport.jsx
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   ├── api.js
│   │   └── index.css
│   ├── index.html
│   ├── package.json
│   ├── tailwind.config.js
│   └── vite.config.js
├── backend/
│   ├── models/
│   │   ├── Student.js
│   │   ├── Exam.js
│   │   ├── Hall.js
│   │   ├── SeatingAllocation.js
│   │   └── Admin.js
│   ├── controllers/
│   │   ├── authController.js
│   │   ├── studentController.js
│   │   ├── hallController.js
│   │   ├── examController.js
│   │   └── seatingController.js
│   ├── routes/
│   │   ├── auth.js
│   │   ├── students.js
│   │   ├── halls.js
│   │   ├── exams.js
│   │   └── seating.js
│   ├── middleware/
│   │   └── auth.js
│   ├── config/
│   ├── server.js
│   ├── package.json
│   └── .env
└── README.md
```

## Troubleshooting

### MongoDB Connection Error
- Verify your MongoDB Atlas connection string
- Ensure IP whitelist includes your IP address (0.0.0.0/0 for all)
- Check database user has correct permissions

### Frontend Not Connecting to Backend
- Ensure backend is running on port 5000
- Check frontend proxy configuration in `vite.config.js`
- Check CORS settings in backend

### Seating Generation Fails
- Ensure you have students uploaded
- Ensure you have halls created
- Check total hall capacity >= total students

## License

MIT License - Free to use for educational and commercial purposes.

## Credits

- UI Design: Based on "Smart Arrangement System" design system
- Icons: Google Material Symbols
- Fonts: Manrope (headlines), Inter (body)
