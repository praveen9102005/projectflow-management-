const express  = require('express');
const Comment  = require('../models/Comment');
const Task     = require('../models/Task');
const Project  = require('../models/Project');
const Notification = require('../models/Notification');
const { protect } = require('../middleware/auth');

const router = express.Router();

/* GET /api/comments/task/:taskId */
router.get('/task/:taskId', protect, async (req, res) => {
  try {
    const comments = await Comment.find({ task: req.params.taskId })
      .populate('author', 'name email')
      .sort({ createdAt: 1 });
    res.json(comments);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

/* POST /api/comments */
router.post('/', protect, async (req, res) => {
  try {
    const { content, taskId } = req.body;
    if (!content || !taskId)
      return res.status(400).json({ message: 'content and taskId are required' });

    const comment = await Comment.create({ content, task: taskId, author: req.user._id });
    await comment.populate('author', 'name email');

    const task    = await Task.findById(taskId);
    const project = task ? await Project.findById(task.project) : null;

    // Notify other project members
    if (project) {
      for (const mid of project.members) {
        if (String(mid) !== String(req.user._id)) {
          const notif = await Notification.create({
            recipient: mid, sender: req.user._id,
            type: 'comment_added',
            message: req.user.name + ' commented on "' + (task ? task.title : 'a task') + '"',
            projectId: project._id, taskId
          });
          await notif.populate('sender', 'name');
          req.app.get('io').to('user:' + mid).emit('notification:new', notif);
        }
      }
    }

    req.app.get('io').to('task:' + taskId).emit('comment:new', comment);
    res.status(201).json(comment);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

/* DELETE /api/comments/:id */
router.delete('/:id', protect, async (req, res) => {
  try {
    const comment = await Comment.findById(req.params.id);
    if (!comment) return res.status(404).json({ message: 'Not found' });
    if (String(comment.author) !== String(req.user._id))
      return res.status(403).json({ message: 'You can only delete your own comments' });

    await Comment.findByIdAndDelete(req.params.id);
    req.app.get('io').to('task:' + comment.task).emit('comment:deleted', req.params.id);
    res.json({ message: 'Deleted' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
