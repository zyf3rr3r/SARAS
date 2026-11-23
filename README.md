# SARAS (Skill-Based Automated Revalida Assessment System)

SARAS is a comprehensive platform designed for Saint Michael College of Caraga (SMCC) to automate, standardize, and evaluate practical IT competencies for graduating students during their Revalida examination.

> **Note**: This repository contains the complete system implementation, upgrading the original React prototype to a full-stack application with a Laravel 11 backend, Docker configuration, and AI/Code execution integrations.

## 🏗️ Architecture

SARAS is built using a modern, scalable stack:

- **Frontend**: React 18 + Vite + TypeScript + Tailwind CSS + shadcn/ui
- **Backend**: Laravel 11 (PHP 8.3) + MySQL + Redis
- **Authentication**: JWT (JSON Web Tokens) via Laravel Sanctum / jwt-auth
- **AI Engine**: Ollama (Local LLM - Llama 3.1 / Qwen 2.5 Coder)
- **Code Execution**: Judge0 Sandbox
- **File Parsers**: Python (python-docx, openpyxl)

## 🚀 Features

- **Role-Based Access Control**: Separate portals for Students, Faculty, and Administrators.
- **Skill Assessment Areas**: Word Processing, Spreadsheets, Programming, Databases, and Web Development.
- **Deterministic Checks**: Automated parsing of DOCX, XLSX, and SQL files to verify structure, formulas, and queries.
- **Web Development Checks**: Inspects submitted HTML, CSS, JavaScript, PHP, and SQL files for structural evidence. Backend and database criteria need proctor review unless the approved rubric includes PHP request tests run by the optional isolated runner. Source checks alone do not prove the project works.
- **Rubric Approval**: New exams start as drafts with reviewable criteria for Web Development and Spreadsheet skills. An admin must approve rubric criteria for every enabled skill before activating the exam. Editing approved criteria returns the rubric to draft. Existing rubrics retain their grading behavior but need sign-off before an exam is activated again.
- **AI-Assisted Evaluation**: Local LLM integration provides initial scoring, feedback, and rubric breakdown.
- **Faculty Override**: All automated scores are provisional until reviewed and confirmed by faculty.
- **Real-Time Tracking**: Students can track the progress of their submissions through the grading pipeline.
- **Comprehensive Analytics**: Dashboard for faculty to monitor exam progress and identify skill gaps.

## 🛠️ Setup Instructions (Docker)

The easiest way to run the full SARAS stack is using Docker Compose.

1. Clone the repository:
   ```bash
   git clone https://github.com/frenzelferrer/SARAS.git
   cd SARAS
   ```

2. Configure environment variables:
   ```bash
   cp server-backend/.env.example server-backend/.env
   # Generate APP_KEY and JWT_SECRET inside the container later
   ```

3. Start the services:
   ```bash
   docker-compose up -d
   ```

4. Initialize the application (run inside the backend container):
   ```bash
   docker-compose exec backend php artisan key:generate
   docker-compose exec backend php artisan jwt:secret
   docker-compose exec backend php artisan migrate:fresh --seed
   ```

5. Access the application:
   - Frontend: `http://localhost` (or port 3000 directly)
   - API: `http://localhost/api`

### Default Credentials (from Seeder)
- **Admin**: `admin@smccnasipit.edu.ph` / `admin123`
- **Faculty**: `rdelacruz@smccnasipit.edu.ph` / `faculty123`
- **Student**: `2022-01438` / `student123`

---

## ✅ Implementation Checklist

### Phase 1: Planning & Setup
- [x] Analyze system requirements and prototype codebase
- [x] Initialize Laravel 11 backend project
- [x] Configure SQLite (development) / MySQL (production)
- [x] Set up JWT authentication package

### Phase 2: Database & Models
- [x] Create migrations for all entities (Users, Exams, Submissions, Rubrics, etc.)
- [x] Create Eloquent models with proper relationships
- [x] Create seeders for initial testing data (Admin, Faculty, Student, Sample Exam)

### Phase 3: API & Controllers
- [x] Implement AuthController (Login, Logout, Refresh, Me)
- [x] Implement ExamController (CRUD operations)
- [x] Implement SubmissionController (File uploads, status tracking)
- [x] Implement GradingController (Deterministic checks, AI assessment)
- [x] Implement RubricController
- [x] Implement FacultyController (Review queue, dashboard)
- [x] Implement AnalyticsController
- [x] Implement AdminController (Users, Rooms, Room Assignments)
- [x] Configure API routing and Role-based Middleware

### Phase 4: Core Engines & Integrations
- [x] Implement `OllamaService` for local LLM integration
- [x] Implement `Judge0Service` for secure code execution
- [x] Implement `FileParserService` with Python scripts for DOCX/XLSX/SQL
- [x] Create Python parser scripts (`parse_docx.py`, `parse_xlsx.py`)

### Phase 5: Frontend Integration
- [x] Create robust Axios API client with automatic token refresh
- [x] Create typed service wrappers for all API endpoints
- [x] Implement `AuthContext` for global authentication state
- [x] Update routing to use Protected Routes based on roles
- [x] Update Login page to use real JWT authentication
- [x] Configure Vite proxy / environment variables

### Phase 6: Deployment & Documentation
- [x] Create Dockerfiles for Frontend and Backend
- [x] Create comprehensive `docker-compose.yml` for the full stack
- [x] Configure Nginx reverse proxy
- [x] Write setup instructions and documentation
- [x] Push completed system to GitHub repository

## Researchers (Group 8, BSIT)
Frenzel RG T. Ferrer · Thomas Robert Torrejos · Bhryll Kent R. Brodith · Alken Jones Bacsarpa · Cherry Mae G. Tindugan
