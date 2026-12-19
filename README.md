# SprintBoard – Smart Team Task & Project Management Platform

SprintBoard is a web application for organizing projects and tasks in one dashboard. It provides authenticated accounts, project and task management, status tracking, and a Kanban board. Projects and tasks are private to the account that owns them.

## 1. Project Overview

### Problem and purpose

Project work can become difficult to track when tasks, priorities, due dates, and progress are spread across different tools. SprintBoard brings those workflows together in a single interface so an account holder can create projects, organize their tasks, see progress at a glance, and update work through a board or task list.

## 2. Features and Functionality

- User registration and login with validated credentials.
- JWT authentication stored in an HttpOnly cookie.
- User-wise project and task data isolation enforced by the API.
- Dashboard statistics based on the authenticated user's projects and tasks.
- Project create, read, update, and delete (CRUD).
- Task create, read, update, and delete (CRUD).
- Kanban board with To Do, In Progress, and Completed columns, including drag-and-drop status updates.
- Task search and combined status and priority filters.
- Low, Medium, and High priority management.
- Project and task status management.
- Notifications for overdue tasks and actual task creation/completion events, with read and clear actions.
- Profile and account settings pages.
- Responsive interface for desktop, tablet, and mobile layouts.
- A manual ownership migration script for existing ownerless records. It defaults to dry-run and requires explicit confirmation to apply changes.

## 3. Technologies Used

### Frontend

- React
- Vite
- React Router
- Axios
- Lucide React
- CSS

### Backend and database

- Node.js
- Express
- MongoDB Atlas
- Mongoose
- JSON Web Tokens (`jsonwebtoken`)
- `bcryptjs` for password hashing
- `cookie-parser`, `cors`, and `dotenv`

### Development and testing

- npm
- ESLint
- Nodemon
- Node.js built-in test runner (`node:test`)

Dependency versions and scripts are listed in `frontend/package.json` and `backend/package.json`.

## 4. Application Architecture

The React/Vite application uses Axios to call the Express REST API. The API authenticates requests using a JWT in an HttpOnly cookie, applies user ownership checks, and reads or writes data through Mongoose models in MongoDB Atlas.

```mermaid
flowchart LR
    Browser["Browser: React + Vite"]
    Axios["Axios API client<br/>withCredentials"]
    API["Express REST API<br/>authentication and ownership checks"]
    Mongoose["Mongoose models"]
    Atlas[("MongoDB Atlas")]

    Browser --> Axios
    Axios -->|"REST requests + cookie"| API
    API --> Mongoose
    Mongoose --> Atlas
    API -->|"HttpOnly JWT cookie"| Browser
```

## 5. Project Structure

```text
SprintBoard/
├── backend/
│   ├── config/
│   │   └── db.js
│   ├── controllers/
│   │   ├── authController.js
│   │   ├── notificationController.js
│   │   ├── projectController.js
│   │   └── taskController.js
│   ├── middleware/
│   │   └── requireAuth.js
│   ├── models/
│   │   ├── Notification.js
│   │   ├── Project.js
│   │   ├── Task.js
│   │   └── User.js
│   ├── routes/
│   │   ├── authRoutes.js
│   │   ├── notificationRoutes.js
│   │   ├── projectRoutes.js
│   │   └── taskRoutes.js
│   ├── scripts/
│   │   └── migrateOwnership.js
│   ├── test/
│   │   └── ownership.test.js
│   ├── .env.example
│   ├── .gitignore
│   ├── package-lock.json
│   ├── package.json
│   └── server.js
├── frontend/
│   ├── public/
│   │   ├── favicon.svg
│   │   └── icons.svg
│   ├── src/
│   │   ├── assets/
│   │   │   ├── hero.png
│   │   │   ├── react.svg
│   │   │   └── vite.svg
│   │   ├── auth/
│   │   │   ├── AuthContext.jsx
│   │   │   ├── AuthPages.jsx
│   │   │   ├── contextValue.js
│   │   │   ├── RouteGuards.jsx
│   │   │   └── useAuth.js
│   │   ├── App.css
│   │   ├── App.jsx
│   │   ├── api.js
│   │   ├── index.css
│   │   └── main.jsx
│   ├── .gitignore
│   ├── eslint.config.js
│   ├── package-lock.json
│   ├── package.json
│   ├── README.md
│   ├── index.html
│   └── vite.config.js
└── README.md
```

The local `backend/.env` file is ignored and should not be committed. Create it from the example when setting up a local copy.

## 6. Installation and Setup

Prerequisites: Node.js with npm, access to a MongoDB Atlas deployment, and the Atlas network/database credentials needed by the backend.

From the repository root, open PowerShell:

```powershell
Set-Location .\backend
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
notepad .env
npm ci
```

Fill in the local backend environment values described below, save the file, and then install frontend dependencies in a second terminal:

```powershell
Set-Location .\frontend
npm ci
```

Do not replace an existing `.env` file with the example. Keep real connection strings and secrets local.

For existing ownerless records, the migration is a separate manual operation. From `backend`, run a dry run first with an explicitly selected user:

```powershell
node .\scripts\migrateOwnership.js --user "REPLACE_WITH_USER_ID" --dry-run
```

Review the counts and skipped records before choosing to apply:

```powershell
node .\scripts\migrateOwnership.js --user "REPLACE_WITH_USER_ID" --apply
```

Replace `REPLACE_WITH_USER_ID` with the intended MongoDB user ID. The migration is not run during server startup.

## 7. Environment Configuration

Configure these values in `backend/.env`. The repository's `backend/.env.example` contains placeholders only.

| Variable | Required | Purpose |
|---|---:|---|
| `MONGO_URI` | Yes | MongoDB Atlas connection string, for example `<MongoDB Atlas connection string>` |
| `JWT_SECRET` | Yes | Random secret of at least 32 characters; use a private value |
| `CLIENT_URL` | No | Allowed frontend origin; defaults to `http://localhost:5173`. Multiple comma-separated origins are supported. |
| `PORT` | No | Backend port; defaults to `5000`. |

The frontend optionally accepts `VITE_API_URL`, which overrides the API base URL. If unset, it uses `http://localhost:5000/api`. Set it in a frontend environment file such as `frontend/.env.local` only when using a different API address.

Never commit real MongoDB credentials, JWT secrets, or populated environment files to a public repository.

## 8. Running the Application

Start the backend and frontend in separate PowerShell terminals from the repository root.

**Terminal 1 – backend**

```powershell
Set-Location .\backend
npm run dev
```

The API defaults to `http://localhost:5000`.

**Terminal 2 – frontend**

```powershell
Set-Location .\frontend
npm run dev
```

Vite prints the local frontend URL when it starts (normally `http://localhost:5173`). The backend must be configured and connected to MongoDB Atlas for live application data.

## 9. API Documentation

The local API base URL is `http://localhost:5000/api`. Project, task, and notification routes require authentication. Project and task requests are restricted to records owned by the authenticated account.

### Health

| Method | Endpoint | Access |
|---|---|---|
| `GET` | `/` | Public |
| `GET` | `/api/health` | Public |

### Authentication and profile

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| `POST` | `/api/auth/register` | Public | Register with name, email, and password |
| `POST` | `/api/auth/login` | Public | Sign in and set the HttpOnly JWT cookie |
| `POST` | `/api/auth/logout` | Public | Clear the session cookie |
| `GET` | `/api/auth/me` | Authenticated | Get the current profile |
| `PUT` | `/api/auth/me` | Authenticated | Update profile name and email |

### Projects

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| `POST` | `/api/projects` | Authenticated | Create a project |
| `GET` | `/api/projects` | Authenticated | List the current user's projects |
| `GET` | `/api/projects/:id` | Authenticated | Get an owned project |
| `PUT` | `/api/projects/:id` | Authenticated | Update an owned project |
| `DELETE` | `/api/projects/:id` | Authenticated | Delete an owned project and its associated tasks owned by the same user |

### Tasks

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| `POST` | `/api/tasks` | Authenticated | Create a task under an owned project |
| `GET` | `/api/tasks` | Authenticated | List the current user's tasks |
| `GET` | `/api/tasks/:id` | Authenticated | Get an owned task |
| `PUT` | `/api/tasks/:id` | Authenticated | Update an owned task |
| `DELETE` | `/api/tasks/:id` | Authenticated | Delete an owned task |

### Notifications

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| `GET` | `/api/notifications` | Authenticated | List the current user's notifications |
| `PATCH` | `/api/notifications/read-all` | Authenticated | Mark all current notifications as read |
| `PATCH` | `/api/notifications/:id/read` | Authenticated | Mark one owned notification as read |
| `DELETE` | `/api/notifications` | Authenticated | Clear the current user's notifications |

## 10. Screenshots and Demonstration

Screenshots and a demo video have not been added yet. Replace each placeholder with real project media before submission.

### Login page

> Placeholder: add a screenshot of the Login page.

### Dashboard

> Placeholder: add a screenshot of the Dashboard.

### Projects page

> Placeholder: add a screenshot of project management.

### Task management

> Placeholder: add a screenshot of task management and filters.

### Kanban board

> Placeholder: add a screenshot of the Kanban board.

### Notifications and profile

> Placeholder: add screenshots of notifications and the profile menu/page.

### Demo video

> Placeholder: add the demo video link.

## 11. AI Development Experience – Code0

Code0 was used as an AI-assisted development workspace to inspect the existing SprintBoard codebase, help implement targeted changes, and debug and verify the resulting work. It was not used to claim authorship of every feature in the application.

Confirmed Code0-assisted activities include:

1. Analyzing the existing project structure, frontend/backend architecture, routes, models, and data flow before changing code.
2. Assisting with dashboard improvements such as form validation, API error handling, loading states, notifications, combined task search/filters, and responsive styling.
3. Assisting with authentication and protected-route work, including JWT-cookie sessions, profile pages, and backend auth middleware.
4. Assisting with functional notifications, profile dropdown interactions, and active sidebar navigation.
5. Assisting with owner-scoped project/task APIs, the manual ownership migration script, and controller-level regression tests.

The original project/task CRUD and core data models existed in the application and were inspected and preserved. This README does not claim that Code0 generated those original controllers, routes, or models. The developer provided the requested scope and must supply private environment values and make final project and deployment decisions.

## 12. Testing and Verification

- **Automated backend tests:** `cd backend; npm test` runs eight Node.js `node:test` ownership and notification controller tests. Model methods are stubbed; these tests do not connect to MongoDB.
- **Frontend checks:** `cd frontend; npm run lint` and `npm run build` have been run successfully.
- **Backend syntax:** `node --check` was run across backend JavaScript files successfully.
- **Mocked browser checks:** UI flows were exercised with mocked API responses. This is not a live frontend-to-backend integration test.
- **Live database testing:** Not performed. No claim is made that Atlas connectivity, migrations, or CRUD against a live MongoDB database have been verified.

## 13. Future Enhancements

These are ideas for future work, not completed features:

- Shared team workspaces, invitations, and role-based permissions.
- Password reset and email verification.
- Task comments, attachments, and activity history.
- User-configurable notification preferences.
- Server-side pagination and filtering for larger datasets.
- Automated deployment and integration testing against a dedicated test database.

## 14. Author Information

- **Author:** `<Add your name>`
- **GitHub:** `<Add your GitHub profile link>`
- **LinkedIn:** `<Add your LinkedIn profile link>`
