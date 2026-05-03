const express  = require('express');
const Task     = require('../models/Task');
const Project  = require('../models/Project');
const Notification = require('../models/Notification');
const { protect } = require('../middleware/auth');

const router = express.Router();

const populateTask = (q) =>
  q.populate('assignees', 'name email').populate('createdBy', 'name email');

/* GET /api/tasks/project/:projectId */
router.get('/project/:projectId', protect, async (req, res) => {
  try {
    const tasks = await populateTask(
      Task.find({ project: req.params.projectId }).sort({ order: 1, createdAt: -1 })
    );
    res.json(tasks);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

/* GET /api/tasks/:id */
router.get('/:id', protect, async (req, res) => {
  try {
    const task = await populateTask(Task.findById(req.params.id));
    if (!task) return res.status(404).json({ message: 'Task not found' });
    res.json(task);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

/* POST /api/tasks */
router.post('/', protect, async (req, res) => {
  try {
    const { title, description, project, boardId, assignees, priority, dueDate, labels } = req.body;
    if (!title || !project || !boardId)
      return res.status(400).json({ message: 'title, project and boardId are required' });

    const task = await Task.create({
      title, description: description || '',
      project, boardId,
      assignees: assignees || [],
      createdBy: req.user._id,
      priority:  priority || 'medium',
      dueDate:   dueDate || null,
      labels:    labels  || []
    });

    await task.populate('assignees', 'name email');
    await task.populate('createdBy', 'name email');

    // Notify assignees
    const proj = await Project.findById(project);
    for (const aid of (assignees || [])) {
      if (String(aid) !== String(req.user._id)) {
        const notif = await Notification.create({
          recipient: aid, sender: req.user._id,
          type: 'task_assigned',
          message: req.user.name + ' assigned you to "' + title + '"' + (proj ? ' in ' + proj.name : ''),
          projectId: project, taskId: task._id
        });
        await notif.populate('sender', 'name');
        req.app.get('io').to('user:' + aid).emit('notification:new', notif);
      }
    }

    req.app.get('io').to('project:' + project).emit('task:created', task);
    res.status(201).json(task);
  } catch (err) {
    console.error('Create task error:', err);
    res.status(500).json({ message: err.message });
  }
});

/* PUT /api/tasks/:id */
router.put('/:id', protect, async (req, res) => {
  try {
    const task = await populateTask(
      Task.findByIdAndUpdate(req.params.id, req.body, { new: true })
    );
    if (!task) return res.status(404).json({ message: 'Task not found' });

    req.app.get('io').to('project:' + task.project).emit('task:updated', task);
    res.json(task);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

/* DELETE /api/tasks/:id */
router.delete('/:id', protect, async (req, res) => {
  try {
    const task = await Task.findByIdAndDelete(req.params.id);
    if (!task) return res.status(404).json({ message: 'Not found' });

    req.app.get('io').to('project:' + task.project)
      .emit('task:deleted', { taskId: req.params.id });
    res.json({ message: 'Task deleted' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
