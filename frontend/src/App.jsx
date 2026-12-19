
import { useCallback, useEffect, useRef, useState } from "react";
import {
  BrowserRouter,
  Link,
  Route,
  Routes,
  useNavigate,
} from "react-router-dom";
import {
  LayoutDashboard,
  FolderKanban,
  CheckSquare,
  Clock,
  CircleCheck,
  AlertCircle,
  Plus,
  Search,
  Bell,
  Trash2,
  Pencil,
  Kanban,
  Check,
  ChevronDown,
  LogOut,
  Settings,
  UserRound,
} from "lucide-react";
import "./App.css";
import { api } from "./api";
import { AuthProvider } from "./auth/AuthContext";
import { useAuth } from "./auth/useAuth";
import { GuestRoute, ProtectedRoute } from "./auth/RouteGuards";
import { LoginPage, ProfilePage, RegisterPage, SettingsPage } from "./auth/AuthPages";

const STATUSES = ["To Do", "In Progress", "Completed"];

const formatDateForInput = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString().slice(0, 10);
};

const getErrorMessage = (error, fallback) => {
  const message = error.response?.data?.message;
  if (message) return message;
  if (error.response) {
    return `${fallback} The server returned an error (${error.response.status}).`;
  }
  if (error.request) {
    return "Unable to reach the server. Check your connection and try again.";
  }
  return error.message || fallback;
};

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route
            path="/login"
            element={<GuestRoute><LoginPage /></GuestRoute>}
          />
          <Route
            path="/register"
            element={<GuestRoute><RegisterPage /></GuestRoute>}
          />
          <Route
            path="/profile"
            element={<ProtectedRoute><ProfilePage /></ProtectedRoute>}
          />
          <Route
            path="/settings"
            element={<ProtectedRoute><SettingsPage /></ProtectedRoute>}
          />
          <Route
            path="*"
            element={<ProtectedRoute><DashboardPage /></ProtectedRoute>}
          />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

function DashboardPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [projects, setProjects] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");

  const [showTaskForm, setShowTaskForm] = useState(false);
  const [showProjectForm, setShowProjectForm] = useState(false);
  const [editingProjectId, setEditingProjectId] = useState(null);
  const [draggedTaskId, setDraggedTaskId] = useState(null);
  const [projectErrors, setProjectErrors] = useState({});
  const [taskErrors, setTaskErrors] = useState({});
  const [pendingOperations, setPendingOperations] = useState({});
  const [toast, setToast] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [notificationsError, setNotificationsError] = useState("");
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [activeSection, setActiveSection] = useState("dashboard");
  const dropdownAreaRef = useRef(null);
  const operationLocks = useRef(new Set());

  const [taskForm, setTaskForm] = useState({
    title: "",
    description: "",
    priority: "Medium",
    project: "",
    dueDate: "",
  });

  const [projectForm, setProjectForm] = useState({
    name: "",
    description: "",
    status: "Planning",
    priority: "Medium",
    dueDate: "",
  });

  const showToast = useCallback((type, message) => {
    setToast({ type, message, id: Date.now() });
  }, []);

  const refreshNotifications = useCallback(async () => {
    setNotificationsLoading(true);
    setNotificationsError("");
    try {
      const response = await api.get("/notifications");
      const data = response.data?.data;
      setNotifications(Array.isArray(data) ? data : []);
    } catch (error) {
      const message = getErrorMessage(error, "Unable to load notifications.");
      setNotificationsError(message);
      showToast("error", message);
    } finally {
      setNotificationsLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    if (!toast) return undefined;
    const timeoutId = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(timeoutId);
  }, [toast]);

  const beginOperation = (key) => {
    if (operationLocks.current.has(key)) return false;
    operationLocks.current.add(key);
    setPendingOperations((current) => ({ ...current, [key]: true }));
    return true;
  };

  const endOperation = (key) => {
    operationLocks.current.delete(key);
    setPendingOperations((current) => ({ ...current, [key]: false }));
  };

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [projectRes, taskRes] = await Promise.all([
        api.get("/projects"),
        api.get("/tasks"),
      ]);

      const projectData = projectRes.data?.data ?? projectRes.data;
      const taskData = taskRes.data?.data ?? taskRes.data;
      setProjects(Array.isArray(projectData) ? projectData : []);
      setTasks(Array.isArray(taskData) ? taskData : []);
    } catch (error) {
      showToast("error", getErrorMessage(error, "Unable to load projects and tasks."));
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) return fetchData();
      return undefined;
    });

    return () => {
      active = false;
    };
  }, [fetchData]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) return refreshNotifications();
      return undefined;
    });

    return () => {
      active = false;
    };
  }, [refreshNotifications]);

  useEffect(() => {
    const sections = ["kanban", "tasks", "projects"]
      .map((id) => document.getElementById(id))
      .filter(Boolean);
    let activeId = "";
    const updateActiveSection = () => {
      const marker = window.innerHeight * 0.35;
      const currentSection = sections
        .filter((section) => section.getBoundingClientRect().top <= marker)
        .pop();
      const nextId = currentSection?.id || "dashboard";
      if (nextId !== activeId) {
        activeId = nextId;
        setActiveSection(nextId);
      }
    };
    updateActiveSection();
    window.addEventListener("scroll", updateActiveSection, { passive: true });
    return () => window.removeEventListener("scroll", updateActiveSection);
  }, []);

  useEffect(() => {
    const closeDropdowns = (event) => {
      if (!dropdownAreaRef.current?.contains(event.target)) {
        setNotificationsOpen(false);
        setProfileOpen(false);
      }
    };
    const closeOnEscape = (event) => {
      if (event.key === "Escape") {
        setNotificationsOpen(false);
        setProfileOpen(false);
      }
    };
    document.addEventListener("pointerdown", closeDropdowns);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeDropdowns);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, []);

  const toggleNotifications = () => {
    setProfileOpen(false);
    const opening = !notificationsOpen;
    setNotificationsOpen(opening);
    if (opening) refreshNotifications();
  };

  const handleMarkRead = async (notificationId) => {
    try {
      await api.patch(`/notifications/${notificationId}/read`);
      await refreshNotifications();
    } catch (error) {
      showToast("error", getErrorMessage(error, "Unable to mark this notification as read."));
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await api.patch("/notifications/read-all");
      await refreshNotifications();
    } catch (error) {
      showToast("error", getErrorMessage(error, "Unable to mark notifications as read."));
    }
  };

  const handleClearNotifications = async () => {
    try {
      await api.delete("/notifications");
      setNotifications([]);
    } catch (error) {
      showToast("error", getErrorMessage(error, "Unable to clear notifications."));
    }
  };

  const handleLogout = async () => {
    try {
      await logout();
      navigate("/login", { replace: true });
    } catch (error) {
      showToast("error", getErrorMessage(error, "Unable to sign out. Please try again."));
    }
  };

  const unreadCount = notifications.filter((notification) => !notification.readAt).length;

  const isValidDate = (value) => {
    if (!value) return true;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.getTime()) &&
      date.toISOString().slice(0, 10) === value;
  };

  // Reset Project Form
  const resetProjectForm = () => {
    setProjectForm({
      name: "",
      description: "",
      status: "Planning",
      priority: "Medium",
      dueDate: "",
    });
    setEditingProjectId(null);
    setProjectErrors({});
  };

  const resetTaskForm = () => {
    setTaskForm({
      title: "",
      description: "",
      priority: "Medium",
      project: "",
      dueDate: "",
    });
    setTaskErrors({});
  };

  const handleProjectSubmit = async (e) => {
    e.preventDefault();

    const errors = {};
    if (!projectForm.name.trim()) errors.name = "Project name is required.";
    if (!isValidDate(projectForm.dueDate)) errors.dueDate = "Enter a valid due date.";
    setProjectErrors(errors);
    if (Object.keys(errors).length) return;

    const operationKey = "project-submit";
    if (!beginOperation(operationKey)) return;
    try {
      const payload = {
        ...projectForm,
        name: projectForm.name.trim(),
        description: projectForm.description.trim(),
        dueDate: projectForm.dueDate || null,
      };
      if (editingProjectId) {
        await api.put(`/projects/${editingProjectId}`, payload);
        showToast("success", "Project updated successfully.");
      } else {
        await api.post("/projects", payload);
        showToast("success", "Project created successfully.");
      }

      resetProjectForm();
      setShowProjectForm(false);
      await fetchData();
    } catch (error) {
      showToast("error", getErrorMessage(error, "Unable to save the project."));
    } finally {
      endOperation(operationKey);
    }
  };

  // Open Edit Project
  const openEditProject = (project) => {
    setProjectForm({
      name: project.name || "",
      description: project.description || "",
      status: project.status || "Planning",
      priority: project.priority || "Medium",
        dueDate: project.dueDate ? formatDateForInput(project.dueDate) : "",
    });

    setEditingProjectId(project._id);
    setProjectErrors({});
    setShowProjectForm(true);

    document.getElementById("dashboard")?.scrollIntoView({
      behavior: "smooth",
    });
  };

  // Delete Project
  const handleDeleteProject = async (projectId) => {
    const confirmed = window.confirm(
      "Delete this project? Existing tasks will remain without a project."
    );

    if (!confirmed) return;

    const operationKey = `project-delete:${projectId}`;
    if (!beginOperation(operationKey)) return;
    try {
      await api.delete(`/projects/${projectId}`);
      showToast("success", "Project deleted. Existing tasks were kept.");
      await fetchData();
    } catch (error) {
      showToast("error", getErrorMessage(error, "Unable to delete the project."));
    } finally {
      endOperation(operationKey);
    }
  };

  // Create Task
  const handleCreateTask = async (e) => {
    e.preventDefault();

    const errors = {};
    if (!taskForm.title.trim()) errors.title = "Task title is required.";
    if (!taskForm.project) errors.project = "Select a project for this task.";
    if (!isValidDate(taskForm.dueDate)) errors.dueDate = "Enter a valid due date.";
    setTaskErrors(errors);
    if (Object.keys(errors).length) return;

    const operationKey = "task-submit";
    if (!beginOperation(operationKey)) return;
    try {
      const response = await api.post("/tasks", {
        ...taskForm,
        title: taskForm.title.trim(),
        description: taskForm.description.trim(),
        dueDate: taskForm.dueDate || null,
      });
      showToast(
        response.data?.notificationWarning ? "error" : "success",
        response.data?.notificationWarning || "Task created successfully."
      );
      resetTaskForm();
      setShowTaskForm(false);
      await Promise.all([fetchData(), refreshNotifications()]);
    } catch (error) {
      showToast("error", getErrorMessage(error, "Unable to create the task."));
    } finally {
      endOperation(operationKey);
    }
  };

  // Update Task Status
  const handleStatusChange = async (taskId, newStatus) => {
    const operationKey = `task-status:${taskId}`;
    if (!beginOperation(operationKey)) return;
    try {
      const response = await api.put(`/tasks/${taskId}`, {
        status: newStatus,
      });

      showToast(
        response.data?.notificationWarning ? "error" : "success",
        response.data?.notificationWarning || "Task status updated."
      );
      await Promise.all([fetchData(), refreshNotifications()]);
    } catch (error) {
      showToast("error", getErrorMessage(error, "Unable to update task status."));
    } finally {
      endOperation(operationKey);
    }
  };

  // Drag and Drop Task
  const handleDrop = async (newStatus, taskId = draggedTaskId) => {
    if (!taskId) return;

    const task = tasks.find((item) => item._id === taskId);

    if (!task || task.status === newStatus) {
      setDraggedTaskId(null);
      return;
    }

    try {
      await handleStatusChange(taskId, newStatus);
    } finally {
      setDraggedTaskId(null);
    }
  };

  // Delete Task
  const handleDeleteTask = async (taskId) => {
    const confirmed = window.confirm(
      "Are you sure you want to delete this task?"
    );

    if (!confirmed) return;

    const operationKey = `task-delete:${taskId}`;
    if (!beginOperation(operationKey)) return;
    try {
      await api.delete(`/tasks/${taskId}`);
      showToast("success", "Task deleted successfully.");
      await Promise.all([fetchData(), refreshNotifications()]);
    } catch (error) {
      showToast("error", getErrorMessage(error, "Unable to delete the task."));
    } finally {
      endOperation(operationKey);
    }
  };

  // Dashboard Statistics
  const completed = tasks.filter(
    (task) => task.status === "Completed"
  ).length;

  const inProgress = tasks.filter(
    (task) => task.status === "In Progress"
  ).length;

  const todo = tasks.filter(
    (task) => task.status === "To Do"
  ).length;

  // Search Tasks
  const filteredTasks = tasks.filter((task) => {
    const matchesSearch = (task.title || "")
      .toLowerCase()
      .includes(search.trim().toLowerCase());
    const matchesStatus = !statusFilter || task.status === statusFilter;
    const matchesPriority = !priorityFilter || task.priority === priorityFilter;
    return matchesSearch && matchesStatus && matchesPriority;
  });

  const clearFilters = () => {
    setSearch("");
    setStatusFilter("");
    setPriorityFilter("");
  };

  // Project Task Count
  const getProjectTaskCount = (projectId) => {
    return tasks.filter((task) => {
      const taskProjectId =
        typeof task.project === "object"
          ? task.project?._id
          : task.project;

      return taskProjectId === projectId;
    }).length;
  };

  // Get Project Name
  const getProjectName = (task) => {
    if (typeof task.project === "object") {
      return task.project?.name || "No project";
    }

    const project = projects.find(
      (item) => item._id === task.project
    );

    return project?.name || "No project";
  };

  return (
    <div className="app">

      {/* Sidebar */}
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">S</div>
          <span>SprintBoard</span>
        </div>

        <p className="nav-label">WORKSPACE</p>

        <nav>
          <a
            className={`nav-item ${activeSection === "dashboard" ? "active" : ""}`}
            href="#dashboard"
            title="Dashboard"
            aria-current={activeSection === "dashboard" ? "page" : undefined}
            onClick={() => setActiveSection("dashboard")}
          >
            <LayoutDashboard size={19} />
            Dashboard
          </a>

          <a
            className={`nav-item ${activeSection === "projects" ? "active" : ""}`}
            href="#projects"
            title="Projects"
            aria-current={activeSection === "projects" ? "page" : undefined}
            onClick={() => setActiveSection("projects")}
          >
            <FolderKanban size={19} />
            Projects
          </a>

          <a
            className={`nav-item ${activeSection === "kanban" ? "active" : ""}`}
            href="#kanban"
            title="Kanban Board"
            aria-current={activeSection === "kanban" ? "page" : undefined}
            onClick={() => setActiveSection("kanban")}
          >
            <Kanban size={19} />
            Kanban Board
          </a>

          <a
            className={`nav-item ${activeSection === "tasks" ? "active" : ""}`}
            href="#tasks"
            title="My Tasks"
            aria-current={activeSection === "tasks" ? "page" : undefined}
            onClick={() => setActiveSection("tasks")}
          >
            <CheckSquare size={19} />
            My Tasks
          </a>
        </nav>

        <div className="sidebar-bottom">
          <div className="profile">
            <div className="avatar">{user?.name?.trim()?.[0]?.toUpperCase() || "U"}</div>
            <div>
              <strong>{user?.name || "SprintBoard User"}</strong>
              <small>{user?.email || "Signed in"}</small>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="main-content" id="dashboard">

        {/* Header */}
        <header className="topbar">
          <div>
            <span className="breadcrumb">Workspace /</span>
            <strong> Dashboard</strong>
          </div>

          <div className="top-actions" ref={dropdownAreaRef}>
            <div className="dropdown-anchor">
              <button
                className="icon-btn notification-trigger"
                type="button"
                aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ""}`}
                aria-expanded={notificationsOpen}
                onClick={toggleNotifications}
              >
                <Bell size={19} />
                {unreadCount > 0 && (
                  <span className="notification-badge">
                    {unreadCount > 99 ? "99+" : unreadCount}
                  </span>
                )}
              </button>
              {notificationsOpen && (
                <section className="notification-dropdown" aria-label="Notifications">
                  <div className="dropdown-heading">
                    <div>
                      <strong>Notifications</strong>
                      <small>
                        {unreadCount ? `${unreadCount} unread` : "You're all caught up"}
                      </small>
                    </div>
                    <div className="dropdown-actions">
                      <button
                        type="button"
                        onClick={handleMarkAllRead}
                        disabled={!unreadCount || notificationsLoading}
                      >
                        Mark all read
                      </button>
                      <button
                        type="button"
                        onClick={handleClearNotifications}
                        disabled={!notifications.length || notificationsLoading}
                      >
                        Clear
                      </button>
                    </div>
                  </div>
                  {notificationsLoading ? (
                    <LoadingState label="Loading notifications..." />
                  ) : notificationsError ? (
                    <p className="dropdown-empty dropdown-error" role="alert">
                      {notificationsError}
                    </p>
                  ) : notifications.length === 0 ? (
                    <p className="dropdown-empty">
                      No notifications yet. Task updates will appear here.
                    </p>
                  ) : (
                    <div className="notification-list">
                      {notifications.map((notification) => (
                        <article
                          className={`notification-item ${notification.readAt ? "" : "unread"}`}
                          key={notification._id}
                        >
                          <div className="notification-icon">
                            {notification.type === "overdue" ? (
                              <Clock size={17} />
                            ) : (
                              <CircleCheck size={17} />
                            )}
                          </div>
                          <div className="notification-copy">
                            <strong>{notification.message}</strong>
                            <small>
                              {notification.task?.title || "Task"} ·{" "}
                              {notification.createdAt
                                ? new Date(notification.createdAt).toLocaleDateString()
                                : ""}
                            </small>
                          </div>
                          {!notification.readAt && (
                            <button
                              className="mark-read-btn"
                              type="button"
                              aria-label="Mark notification as read"
                              title="Mark as read"
                              onClick={() => handleMarkRead(notification._id)}
                            >
                              <Check size={16} />
                            </button>
                          )}
                        </article>
                      ))}
                    </div>
                  )}
                </section>
              )}
            </div>
            <div className="dropdown-anchor">
              <button
                className="profile-trigger"
                type="button"
                aria-label="Open profile menu"
                aria-expanded={profileOpen}
                onClick={() => {
                  setNotificationsOpen(false);
                  setProfileOpen((open) => !open);
                }}
              >
                <span className="avatar">{user?.name?.trim()?.[0]?.toUpperCase() || "U"}</span>
                <ChevronDown size={15} />
              </button>
              {profileOpen && (
                <div className="profile-dropdown" role="menu" aria-label="Profile menu">
                  <div className="profile-dropdown-user">
                    <strong>{user?.name}</strong>
                    <small>{user?.email}</small>
                  </div>
                  <Link to="/profile" role="menuitem" onClick={() => setProfileOpen(false)}>
                    <UserRound size={17} /> My Profile
                  </Link>
                  <Link to="/settings" role="menuitem" onClick={() => setProfileOpen(false)}>
                    <Settings size={17} /> Account Settings
                  </Link>
                  <button type="button" role="menuitem" onClick={handleLogout}>
                    <LogOut size={17} /> Logout
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Welcome Section */}
        <section className="welcome">
          <div>
            <p className="eyebrow">OVERVIEW</p>
            <h1>Good work starts here.</h1>
            <p className="subtitle">
              Track your projects, manage tasks, and keep your team moving.
            </p>
          </div>

          <div
            className="welcome-actions"
            style={{
              display: "flex",
              alignItems: "center",
              gap: "12px",
              flexWrap: "wrap",
            }}
          >
            <button
              type="button"
              className="secondary-btn"
              onClick={() => {
                resetTaskForm();
                setShowTaskForm(true);
              }}
            >
              <Plus size={18} /> Add Task
            </button>

            <button
              type="button"
              className="secondary-btn"
              onClick={() => {
                resetProjectForm();
                setShowProjectForm(true);
              }}
            >
              <Plus size={18} /> Add Project
            </button>

            <button
              type="button"
              className="primary-btn"
              onClick={() =>
                document.getElementById("projects")?.scrollIntoView({
                  behavior: "smooth",
                })
              }
            >
              <FolderKanban size={18} /> View Projects
            </button>
          </div>
        </section>

        {/* Project Form */}
        {showProjectForm && (
          <section className="panel task-form-panel">
            <div className="panel-heading">
              <div>
                <h2>
                  {editingProjectId ? "Edit Project" : "Create New Project"}
                </h2>
                <p>
                  {editingProjectId
                    ? "Update your project details"
                    : "Add a new project to your workspace"}
                </p>
              </div>

              <button
                type="button"
                className="close-btn"
                disabled={pendingOperations["project-submit"]}
                onClick={() => {
                  setShowProjectForm(false);
                  resetProjectForm();
                }}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleProjectSubmit} className="task-form" noValidate>
              <label htmlFor="project-name">Project Name</label>
              <input
                id="project-name"
                type="text"
                placeholder="Enter project name"
                value={projectForm.name}
                aria-invalid={Boolean(projectErrors.name)}
                aria-describedby={projectErrors.name ? "project-name-error" : undefined}
                onChange={(e) => {
                  setProjectForm({ ...projectForm, name: e.target.value });
                  setProjectErrors((current) => ({ ...current, name: "" }));
                }}
              />
              {projectErrors.name && (
                <p id="project-name-error" className="field-error" role="alert">
                  {projectErrors.name}
                </p>
              )}

              <label htmlFor="project-description">Description</label>
              <textarea
                id="project-description"
                placeholder="Enter project description"
                value={projectForm.description}
                onChange={(e) =>
                  setProjectForm({
                    ...projectForm,
                    description: e.target.value,
                  })
                }
              />

              <label htmlFor="project-status">Project Status</label>
              <select
                id="project-status"
                value={projectForm.status}
                onChange={(e) =>
                  setProjectForm({
                    ...projectForm,
                    status: e.target.value,
                  })
                }
              >
                <option value="Planning">Planning</option>
                <option value="Active">Active</option>
                <option value="Completed">Completed</option>
              </select>

              <label htmlFor="project-priority">Priority</label>
              <select
                id="project-priority"
                value={projectForm.priority}
                onChange={(e) =>
                  setProjectForm({
                    ...projectForm,
                    priority: e.target.value,
                  })
                }
              >
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
              </select>

              <label htmlFor="project-due-date">Due Date</label>
              <input
                id="project-due-date"
                type="date"
                value={projectForm.dueDate}
                aria-invalid={Boolean(projectErrors.dueDate)}
                aria-describedby={projectErrors.dueDate ? "project-due-date-error" : undefined}
                onChange={(e) => {
                  setProjectForm({ ...projectForm, dueDate: e.target.value });
                  setProjectErrors((current) => ({ ...current, dueDate: "" }));
                }}
              />
              {projectErrors.dueDate && (
                <p id="project-due-date-error" className="field-error" role="alert">
                  {projectErrors.dueDate}
                </p>
              )}

              <div className="form-actions">
                <button
                  type="button"
                  className="cancel-btn"
                  disabled={pendingOperations["project-submit"]}
                  onClick={() => {
                    setShowProjectForm(false);
                    resetProjectForm();
                  }}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="primary-btn"
                  disabled={pendingOperations["project-submit"]}
                >
                  {pendingOperations["project-submit"]
                    ? "Saving..."
                    : editingProjectId
                      ? "Save Changes"
                      : "Create Project"}
                </button>
              </div>
            </form>
          </section>
        )}

        {/* Task Form */}
        {showTaskForm && (
          <section className="panel task-form-panel">
            <div className="panel-heading">
              <div>
                <h2>Create New Task</h2>
                <p>Add a task to your project</p>
              </div>

              <button
                type="button"
                className="close-btn"
                disabled={pendingOperations["task-submit"]}
                onClick={() => {
                  setShowTaskForm(false);
                  resetTaskForm();
                }}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateTask} className="task-form" noValidate>
              <label htmlFor="task-title">Task Title</label>
              <input
                id="task-title"
                type="text"
                placeholder="Enter task title"
                value={taskForm.title}
                aria-invalid={Boolean(taskErrors.title)}
                aria-describedby={taskErrors.title ? "task-title-error" : undefined}
                onChange={(e) => {
                  setTaskForm({ ...taskForm, title: e.target.value });
                  setTaskErrors((current) => ({ ...current, title: "" }));
                }}
              />
              {taskErrors.title && (
                <p id="task-title-error" className="field-error" role="alert">
                  {taskErrors.title}
                </p>
              )}

              <label htmlFor="task-description">Description</label>
              <textarea
                id="task-description"
                placeholder="Enter task description"
                value={taskForm.description}
                onChange={(e) =>
                  setTaskForm({
                    ...taskForm,
                    description: e.target.value,
                  })
                }
              />

              <label htmlFor="task-project">Project</label>
              <select
                id="task-project"
                value={taskForm.project}
                aria-invalid={Boolean(taskErrors.project)}
                aria-describedby={taskErrors.project ? "task-project-error" : undefined}
                onChange={(e) => {
                  setTaskForm({ ...taskForm, project: e.target.value });
                  setTaskErrors((current) => ({ ...current, project: "" }));
                }}
              >
                <option value="">Select Project</option>

                {projects.map((project) => (
                  <option key={project._id} value={project._id}>
                    {project.name}
                  </option>
                ))}
              </select>
              {taskErrors.project && (
                <p id="task-project-error" className="field-error" role="alert">
                  {taskErrors.project}
                </p>
              )}
              {projects.length === 0 && (
                <p className="form-hint">Create a project before adding tasks.</p>
              )}

              <label htmlFor="task-priority">Priority</label>
              <select
                id="task-priority"
                value={taskForm.priority}
                onChange={(e) =>
                  setTaskForm({
                    ...taskForm,
                    priority: e.target.value,
                  })
                }
              >
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
              </select>

              <label htmlFor="task-due-date">Due Date</label>
              <input
                id="task-due-date"
                type="date"
                value={taskForm.dueDate}
                aria-invalid={Boolean(taskErrors.dueDate)}
                aria-describedby={taskErrors.dueDate ? "task-due-date-error" : undefined}
                onChange={(e) => {
                  setTaskForm({ ...taskForm, dueDate: e.target.value });
                  setTaskErrors((current) => ({ ...current, dueDate: "" }));
                }}
              />
              {taskErrors.dueDate && (
                <p id="task-due-date-error" className="field-error" role="alert">
                  {taskErrors.dueDate}
                </p>
              )}

              <div className="form-actions">
                <button
                  type="button"
                  className="cancel-btn"
                  disabled={pendingOperations["task-submit"]}
                  onClick={() => {
                    setShowTaskForm(false);
                    resetTaskForm();
                  }}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="primary-btn"
                  disabled={pendingOperations["task-submit"]}
                >
                  {pendingOperations["task-submit"] ? (
                    "Creating..."
                  ) : (
                    <><Plus size={17} /> Create Task</>
                  )}
                </button>
              </div>
            </form>
          </section>
        )}

        {/* Statistics */}
        <section className="stats-grid">
          <StatCard
            icon={<FolderKanban />}
            label="Total Projects"
            value={projects.length}
          />

          <StatCard
            icon={<CheckSquare />}
            label="Total Tasks"
            value={tasks.length}
          />

          <StatCard
            icon={<Clock />}
            label="In Progress"
            value={inProgress}
          />

          <StatCard
            icon={<CircleCheck />}
            label="Completed"
            value={completed}
          />
        </section>

        {/* Kanban Board */}
        <section
          className="panel"
          id="kanban"
          style={{ marginBottom: "25px" }}
        >
          <div className="panel-heading">
            <div>
              <h2>Kanban Board</h2>
              <p>Drag and drop tasks to update their status</p>
            </div>

            <Kanban size={22} />
          </div>

          {loading ? (
            <LoadingState label="Loading board..." />
          ) : (
            <div
            className="kanban-board"
            >
              {STATUSES.map((status) => {
                const columnTasks = filteredTasks.filter(
                  (task) => task.status === status
                );

                return (
                  <div
                    key={status}
                    className="kanban-column"
                    onDragOver={(e) => {
                      e.preventDefault();
                      e.dataTransfer.dropEffect = "move";
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      const taskId = e.dataTransfer.getData("text/plain");
                      handleDrop(status, taskId || draggedTaskId);
                    }}
                    style={{
                      background: "var(--card-bg, #f5f6fa)",
                      borderRadius: "12px",
                      padding: "14px",
                      minHeight: "250px",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        marginBottom: "14px",
                      }}
                    >
                      <strong>{status}</strong>
                      <span className="project-count">
                        {columnTasks.length}
                      </span>
                    </div>

                    {columnTasks.length === 0 && (
                      <p className="empty-state">
                        Drop tasks here
                      </p>
                    )}

                    {columnTasks.map((task) => (
                      <div
                        key={task._id}
                        className="kanban-task"
                        draggable
                        onDragStart={(e) => {
                          e.dataTransfer.effectAllowed = "move";
                          e.dataTransfer.setData("text/plain", task._id);
                          setDraggedTaskId(task._id);
                        }}
                        onDragEnd={() => setDraggedTaskId(null)}
                        style={{
                          background: "var(--panel-bg, #ffffff)",
                          border: "1px solid var(--border-color, #e5e7eb)",
                          borderRadius: "10px",
                          padding: "14px",
                          marginBottom: "12px",
                          cursor: "grab",
                          opacity:
                            draggedTaskId === task._id ? 0.5 : 1,
                        }}
                      >
                        <strong>{task.title}</strong>

                        <p
                          style={{
                            fontSize: "13px",
                            margin: "8px 0",
                            color: "var(--text-muted, #777)",
                          }}
                        >
                          {getProjectName(task)}
                        </p>

                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            gap: "8px",
                            flexWrap: "wrap",
                          }}
                        >
                          <span
                            className={`priority ${task.priority?.toLowerCase()}`}
                          >
                            {task.priority}
                          </span>

                          <button
                            type="button"
                            className="delete-btn"
                            title="Delete Task"
                            aria-label={`Delete ${task.title}`}
                            disabled={pendingOperations[`task-delete:${task._id}`]}
                            onClick={() => handleDeleteTask(task._id)}
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>

                        <select
                          value={task.status}
                          className="status-select"
                          aria-label={`Status for ${task.title}`}

                          disabled={pendingOperations[`task-status:${task._id}`]}
                          style={{
                            width: "100%",
                            marginTop: "12px",
                          }}
                          onChange={(e) =>
                            handleStatusChange(
                              task._id,
                              e.target.value
                            )
                          }
                        >
                          {STATUSES.map((item) => (
                            <option key={item} value={item}>
                              {item}
                            </option>
                          ))}
                        </select>
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Recent Tasks */}
        <section className="content-grid">

          <div className="panel tasks-panel" id="tasks">
            <div className="panel-heading">
              <div>
                <h2>Recent Tasks</h2>
                <p>Your latest task activity</p>
              </div>

              <div className="search-box">
                <Search size={16} />
                <input
                  aria-label="Search tasks"
                  placeholder="Search tasks..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <div className="task-filter-controls">
                <select
                  className="filter-select"
                  aria-label="Filter by status"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                >
                  <option value="">All statuses</option>
                  {STATUSES.map((status) => (
                    <option key={status} value={status}>{status}</option>
                  ))}
                </select>
                <select
                  className="filter-select"
                  aria-label="Filter by priority"
                  value={priorityFilter}
                  onChange={(e) => setPriorityFilter(e.target.value)}
                >
                  <option value="">All priorities</option>
                  <option value="Low">Low</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                </select>
                <button
                  type="button"
                  className="clear-filters-btn"
                  onClick={clearFilters}
                  disabled={!search && !statusFilter && !priorityFilter}
                >
                  Clear filters
                </button>
              </div>
            </div>

            {loading ? (
              <LoadingState label="Loading tasks..." />
            ) : filteredTasks.length === 0 ? (
              <p className="empty-state">No tasks match your search and filters.</p>
            ) : (
              <div className="task-list">
                {filteredTasks.map((task) => (
                  <div className="task-row" key={task._id}>
                    <div className="task-check">
                      {task.status === "Completed" ? (
                        <CircleCheck size={19} />
                      ) : (
                        <CheckSquare size={19} />
                      )}
                    </div>

                    <div className="task-info">
                      <strong>{task.title}</strong>
                      <small>{getProjectName(task)}</small>
                    </div>

                    <span
                      className={`priority ${task.priority?.toLowerCase()}`}
                    >
                      {task.priority}
                    </span>

                    <select
                      className="status-select"
                      value={task.status}
                      aria-label={`Status for ${task.title}`}
                      disabled={pendingOperations[`task-status:${task._id}`]}
                      onChange={(e) =>
                        handleStatusChange(task._id, e.target.value)
                      }
                    >
                      {STATUSES.map((status) => (
                        <option key={status} value={status}>
                          {status}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      className="delete-btn"
                      title="Delete Task"
                      aria-label={`Delete ${task.title}`}
                      disabled={pendingOperations[`task-delete:${task._id}`]}
                      onClick={() => handleDeleteTask(task._id)}
                    >
                      <Trash2 size={17} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Task Overview */}
          <div className="panel progress-panel">
            <div className="panel-heading">
              <div>
                <h2>Task Overview</h2>
                <p>Current task distribution</p>
              </div>
            </div>

            <ProgressItem
              label="To Do"
              count={todo}
              total={tasks.length}
              className="todo-fill"
            />

            <ProgressItem
              label="In Progress"
              count={inProgress}
              total={tasks.length}
              className="active-fill"
            />

            <ProgressItem
              label="Completed"
              count={completed}
              total={tasks.length}
              className="completed-fill"
            />

            <div className="overview-footer">
              <AlertCircle size={17} />
              <span>{todo} tasks are waiting to be started.</span>
            </div>
          </div>
        </section>

        {/* Projects */}
        <section className="panel projects-panel" id="projects">
          <div className="panel-heading">
            <div>
              <h2>Your Projects</h2>
              <p>Projects in your workspace</p>
            </div>

            <span className="project-count">
              {projects.length} Projects
            </span>
          </div>

          {loading ? (
            <LoadingState label="Loading projects..." />
          ) : projects.length === 0 ? (
            <p className="empty-state">
              No projects available yet. Create your first project!
            </p>
          ) : (
            <div className="project-grid">
              {projects.map((project) => (
                <div className="project-card" key={project._id}>
                  <div className="project-card-top">
                    <div className="project-icon">
                      <FolderKanban size={21} />
                    </div>

                    <div className="project-actions">
                      <button
                        type="button"
                        className="edit-btn"
                        title="Edit Project"
                        aria-label={`Edit ${project.name}`}
                        onClick={() => openEditProject(project)}
                      >
                        <Pencil size={16} />
                      </button>

                      <button
                        type="button"
                        className="delete-btn"
                        title="Delete Project"
                        aria-label={`Delete ${project.name}`}
                        disabled={pendingOperations[`project-delete:${project._id}`]}
                        onClick={() =>
                          handleDeleteProject(project._id)
                        }
                      >
                        <Trash2 size={17} />
                      </button>
                    </div>
                  </div>

                  <h3>{project.name}</h3>

                  <p>
                    {project.description || "No description added."}
                  </p>

                  <div className="project-meta">
                    <span>
                      {getProjectTaskCount(project._id)} Tasks
                    </span>

                    <span className="project-status">
                      {project.status || "Planning"}
                    </span>
                  </div>

                  <div className="project-priority">
                    Priority: {project.priority || "Medium"}
                  </div>
                  {project.dueDate && (
                    <div className="project-due-date">
                      Due {formatDateForInput(project.dueDate)}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        <footer className="footer">
          SprintBoard © 2026 · Smart Team Task Management
        </footer>
      </main>
      {toast && (
        <div
          className={`toast toast-${toast.type}`}
          role={toast.type === "error" ? "alert" : "status"}
          aria-live={toast.type === "error" ? "assertive" : "polite"}
          key={toast.id}
        >
          {toast.type === "success" ? <CircleCheck size={19} /> : <AlertCircle size={19} />}
          <span>{toast.message}</span>
          <button
            type="button"
            className="toast-close"
            aria-label="Dismiss notification"
            onClick={() => setToast(null)}
          >
            ×
          </button>
        </div>
      )}
    </div>
  );
}

function LoadingState({ label }) {
  return (
    <p className="empty-state">
      <span className="loading-spinner" aria-hidden="true" />
      {label}
    </p>
  );
}

// Statistics Card
function StatCard({ icon, label, value }) {
  return (
    <div className="stat-card">
      <div className="stat-icon">{icon}</div>
      <p>{label}</p>
      <h2>{value}</h2>
    </div>
  );
}

// Task Progress Item
function ProgressItem({ label, count, total, className }) {
  const percentage = total ? (count / total) * 100 : 0;

  return (
    <div className="progress-item">
      <div>
        <span>{label}</span>
        <strong>{count}</strong>
      </div>

      <div className="progress-track">
        <div
          className={`progress-fill ${className}`}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
}

export default App;
