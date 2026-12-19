const path = require("path");
const dotenv = require("dotenv");
const dns = require("dns");

dns.setServers(["8.8.8.8"]);

const mongoose = require("mongoose");
const Project = require("../models/Project");
const Task = require("../models/Task");
const User = require("../models/User");

dotenv.config({ path: path.resolve(__dirname, "../.env") });

const parseArguments = (args) => {
  const options = { userId: null, apply: false };
  for (let index = 0; index < args.length; index += 1) {
    if (args[index] === "--user" && args[index + 1]) {
      options.userId = args[index + 1];
      index += 1;
    } else if (args[index] === "--apply") {
      options.apply = true;
    } else if (args[index] !== "--dry-run") {
      throw new Error("Usage: node scripts/migrateOwnership.js --user <userId> [--dry-run|--apply]");
    }
  }
  if (!options.userId || !mongoose.isValidObjectId(options.userId)) {
    throw new Error("Provide a valid selected user ID with --user <userId>.");
  }
  return options;
};

const ownerless = {
  $or: [{ owner: { $exists: false } }, { owner: null }],
};

const run = async () => {
  const options = parseArguments(process.argv.slice(2));
  if (!process.env.MONGO_URI) {
    throw new Error("MONGO_URI must be configured in backend/.env.");
  }

  await mongoose.connect(process.env.MONGO_URI);
  try {
    const user = await User.findById(options.userId).select("_id");
    if (!user) throw new Error(`Selected user ${options.userId} was not found.`);

    const [unownedProjects, selectedUserProjects, unownedTaskCount] = await Promise.all([
      Project.find(ownerless).select("_id").lean(),
      Project.find({ owner: user._id }).select("_id").lean(),
      Task.countDocuments(ownerless),
    ]);

    const unownedProjectIds = unownedProjects.map((project) => project._id);
    const conflictingTasks = unownedProjectIds.length
      ? await Task.find({
        project: { $in: unownedProjectIds },
        owner: { $exists: true, $ne: null, $nin: [user._id] },
      }).select("project").lean()
      : [];
    const conflictingProjectIds = new Set(
      conflictingTasks.map((task) => task.project.toString())
    );
    const migratableProjects = unownedProjects.filter(
      (project) => !conflictingProjectIds.has(project._id.toString())
    );
    const eligibleProjectIds = [
      ...migratableProjects.map((project) => project._id),
      ...selectedUserProjects.map((project) => project._id),
    ];
    const eligibleTasks = eligibleProjectIds.length
      ? await Task.countDocuments({
        ...ownerless,
        project: { $in: eligibleProjectIds },
      })
      : 0;
    const skippedTasks = unownedTaskCount - eligibleTasks;

    console.log(`Mode: ${options.apply ? "APPLY" : "DRY RUN"}`);
    console.log(`Selected user: ${user._id}`);
    console.log(`Projects without an owner: ${unownedProjects.length}`);
    console.log(`Projects skipped (already referenced by another user's task): ${conflictingProjectIds.size}`);
    console.log(`Tasks without an owner linked to selected user's projects: ${eligibleTasks}`);
    console.log(`Tasks skipped (missing or differently owned project): ${skippedTasks}`);

    if (!options.apply) {
      console.log("No records changed. Re-run with --apply to assign these records.");
      return;
    }

    const projectResult = migratableProjects.length
      ? await Project.updateMany({
        ...ownerless,
        _id: { $in: migratableProjects.map((project) => project._id) },
      }, {
        $set: { owner: user._id },
      })
      : { modifiedCount: 0 };
    const taskResult = eligibleProjectIds.length
      ? await Task.updateMany({
        ...ownerless,
        project: { $in: eligibleProjectIds },
      }, {
        $set: { owner: user._id },
      })
      : { modifiedCount: 0 };

    console.log(`Projects updated: ${projectResult.modifiedCount}`);
    console.log(`Tasks updated: ${taskResult.modifiedCount}`);
    console.log(`Tasks left unassigned: ${skippedTasks}`);
  } finally {
    await mongoose.disconnect();
  }
};

run().catch(async (error) => {
  console.error(error.message);
  if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
  process.exitCode = 1;
});
