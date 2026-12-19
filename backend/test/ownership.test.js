const assert = require("node:assert/strict");
const { test } = require("node:test");
const Project = require("../models/Project");
const Task = require("../models/Task");
const Notification = require("../models/Notification");
const projectController = require("../controllers/projectController");
const taskController = require("../controllers/taskController");
const notificationController = require("../controllers/notificationController");

const userA = "aaaaaaaaaaaaaaaaaaaaaaaa";
const userB = "bbbbbbbbbbbbbbbbbbbbbbbb";
const projectA = "111111111111111111111111";
const projectB = "222222222222222222222222";
const taskA = "333333333333333333333333";

const replace = (object, key, value) => {
  const original = object[key];
  object[key] = value;
  return () => {
    object[key] = original;
  };
};

const response = () => ({
  statusCode: 200,
  body: null,
  status(code) {
    this.statusCode = code;
    return this;
  },
  json(body) {
    this.body = body;
    return this;
  },
});

test("project creation assigns the authenticated owner and lists only that owner's projects", async () => {
  const restoreSave = replace(Project.prototype, "save", async function save() {
    return this;
  });
  let projectQuery;
  const restoreFind = replace(Project, "find", (query) => {
    projectQuery = query;
    return { sort: async () => [] };
  });

  try {
    const createResponse = response();
    await projectController.createProject({
      user: { _id: userA },
      body: { name: "A's project", owner: userB },
    }, createResponse);

    assert.equal(createResponse.statusCode, 201);
    assert.equal(createResponse.body.data.owner.toString(), userA);

    await projectController.getAllProjects({ user: { _id: userB } }, response());
    assert.deepEqual(projectQuery, { owner: userB });
  } finally {
    restoreSave();
    restoreFind();
  }
});

test("guessed project and task IDs do not expose another user's records", async () => {
  const projectQueries = [];
  const restoreProjectFind = replace(Project, "findOne", async (query) => {
    projectQueries.push(query);
    return null;
  });
  let taskQuery;
  const restoreTaskFind = replace(Task, "findOne", (query) => {
    taskQuery = query;
    return {
      populate: async (options) => {
        assert.deepEqual(options.match, { owner: userB });
        return null;
      },
    };
  });

  try {
    const projectResponse = response();
    await projectController.getProjectById({
      user: { _id: userB },
      params: { id: projectA },
    }, projectResponse);
    assert.equal(projectResponse.statusCode, 404);
    assert.deepEqual(projectQueries, [{ _id: projectA, owner: userB }]);

    const taskResponse = response();
    await taskController.getTaskById({
      user: { _id: userB },
      params: { id: taskA },
    }, taskResponse);
    assert.equal(taskResponse.statusCode, 404);
    assert.deepEqual(taskQuery, { _id: taskA, owner: userB });
  } finally {
    restoreProjectFind();
    restoreTaskFind();
  }
});

test("a user cannot create a task under another user's project", async () => {
  let projectQuery;
  const restoreProjectFind = replace(Project, "findOne", async (query) => {
    projectQuery = query;
    return null;
  });
  const restoreTaskCreate = replace(Task, "create", async () => {
    assert.fail("Task creation must not run for a foreign project");
  });

  try {
    const res = response();
    await taskController.createTask({
      user: { _id: userB },
      body: { title: "Not allowed", project: projectA },
    }, res);

    assert.equal(res.statusCode, 404);
    assert.deepEqual(projectQuery, { _id: projectA, owner: userB });
  } finally {
    restoreProjectFind();
    restoreTaskCreate();
  }
});

test("task creation assigns the authenticated owner", async () => {
  const restoreProjectFind = replace(Project, "findOne", async (query) => {
    assert.deepEqual(query, { _id: projectB, owner: userB });
    return { _id: projectB };
  });
  const restoreTaskCreate = replace(Task, "create", async (data) => ({
    ...data,
    _id: taskA,
  }));
  const restoreNotification = replace(Notification, "updateOne", async () => ({}));

  try {
    const res = response();
    await taskController.createTask({
      user: { _id: userB },
      body: { title: "B's task", project: projectB, owner: userA },
    }, res);

    assert.equal(res.statusCode, 201);
    assert.equal(res.body.data.owner, userB);
  } finally {
    restoreProjectFind();
    restoreTaskCreate();
    restoreNotification();
  }
});

test("foreign task IDs cannot be updated or deleted", async () => {
  const queries = [];
  const restoreFindOne = replace(Task, "findOne", (query) => {
    queries.push(query);
    return { select: async () => null };
  });
  const restoreFindOneAndUpdate = replace(Task, "findOneAndUpdate", async () => {
    assert.fail("A foreign task must not be updated");
  });
  const restoreFindOneAndDelete = replace(Task, "findOneAndDelete", async (query) => {
    queries.push(query);
    return null;
  });
  const restoreNotification = replace(Notification, "deleteMany", async () => {
    assert.fail("Notifications must not be deleted for a foreign task");
  });

  try {
    const updateResponse = response();
    await taskController.updateTask({
      user: { _id: userB },
      params: { id: taskA },
      body: { title: "Changed by B" },
    }, updateResponse);
    assert.equal(updateResponse.statusCode, 404);

    const deleteResponse = response();
    await taskController.deleteTask({
      user: { _id: userB },
      params: { id: taskA },
    }, deleteResponse);
    assert.equal(deleteResponse.statusCode, 404);
    assert.deepEqual(queries, [
      { _id: taskA, owner: userB },
      { _id: taskA, owner: userB },
    ]);
  } finally {
    restoreFindOne();
    restoreFindOneAndUpdate();
    restoreFindOneAndDelete();
    restoreNotification();
  }
});

test("task updates verify ownership of the task's project", async () => {
  const restoreTaskFind = replace(Task, "findOne", () => ({
    select: async () => ({ status: "To Do", project: projectA }),
  }));
  let projectQuery;
  const restoreProjectFind = replace(Project, "findOne", async (query) => {
    projectQuery = query;
    return null;
  });
  const restoreTaskUpdate = replace(Task, "findOneAndUpdate", async () => {
    assert.fail("Task update must stop when its project is not owned by the user");
  });

  try {
    const res = response();
    await taskController.updateTask({
      user: { _id: userB },
      params: { id: taskA },
      body: { title: "Changed by B" },
    }, res);
    assert.equal(res.statusCode, 404);
    assert.deepEqual(projectQuery, { _id: projectA, owner: userB });
  } finally {
    restoreTaskFind();
    restoreProjectFind();
    restoreTaskUpdate();
  }
});

test("deleting a project only deletes its owner's tasks and notifications", async () => {
  let taskDeleteQuery;
  let notificationDeleteQuery;
  const restoreProjectDelete = replace(Project, "findOneAndDelete", async (query) => {
    assert.deepEqual(query, { _id: projectB, owner: userB });
    return { _id: projectB };
  });
  const restoreTaskFind = replace(Task, "find", (query) => {
    assert.deepEqual(query, { project: projectB, owner: userB });
    return { select: async () => [{ _id: taskA }] };
  });
  const restoreTaskDelete = replace(Task, "deleteMany", async (query) => {
    taskDeleteQuery = query;
    return {};
  });
  const restoreNotification = replace(Notification, "deleteMany", async (query) => {
    notificationDeleteQuery = query;
    return {};
  });

  try {
    const res = response();
    await projectController.deleteProject({
      user: { _id: userB },
      params: { id: projectB },
    }, res);
    assert.equal(res.statusCode, 200);
    assert.deepEqual(taskDeleteQuery, { project: projectB, owner: userB });
    assert.deepEqual(notificationDeleteQuery, {
      user: userB,
      task: { $in: [taskA] },
    });
  } finally {
    restoreProjectDelete();
    restoreTaskFind();
    restoreTaskDelete();
    restoreNotification();
  }
});

test("notifications and overdue-task checks stay scoped to the authenticated user", async () => {
  const restoreTaskFind = replace(Task, "find", (query) => {
    assert.equal(query.owner, userB);
    assert.deepEqual(query.status, { $ne: "Completed" });
    assert.ok(query.dueDate.$lt instanceof Date);
    return { select: async () => [] };
  });
  const ownedNotification = {
    type: "new-task",
    task: { _id: taskA, owner: userB },
    readAt: null,
  };
  const restoreNotificationFind = replace(Notification, "find", (query) => {
    assert.deepEqual(query, { user: userB, clearedAt: null });
    const queryBuilder = {
      populate: (options) => {
        assert.deepEqual(options.match, { owner: userB });
        return queryBuilder;
      },
      sort: () => queryBuilder,
      lean: async () => [
        { type: "new-task", task: null, readAt: null },
        ownedNotification,
      ],
    };
    return queryBuilder;
  });

  try {
    const res = response();
    await notificationController.getNotifications({
      user: { _id: userB },
    }, res);

    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.body.data, [ownedNotification]);
    assert.equal(res.body.unreadCount, 1);
  } finally {
    restoreTaskFind();
    restoreNotificationFind();
  }
});
