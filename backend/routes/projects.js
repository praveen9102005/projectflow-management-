const express  = require('express');
const Project  = require('../models/Project');
const Notification = require('../models/Notification');
const { protect } = require('../middleware/auth');

const router = express.Router();

const populate = (q) =>
  q.populate('owner', 'name email').populate('members', 'name email');

/* GET /api/projects */
router.get('/', protect, async (req, res) => {
  try {
    const projects = await populate(
      Project.find({
        $or: [{ owner: req.user._id }, { members: req.user._id }],
        status: 'active'
      })
    );
    res.json(projects);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

/* POST /api/projects */
router.post('/', protect, async (req, res) => {
  try {
    const { name, description, color } = req.body;
    if (!name) return res.status(400).json({ message: 'Project name is required' });

    const now = Date.now();
    const project = await Project.create({
      name, description, color: color || '#7c6fff',
      owner:   req.user._id,
      members: [req.user._id],
      boards: [
        { id: String(now) + '1', name: 'To Do',       color: '#64748b' },
        { id: String(now) + '2', name: 'In Progress',  color: '#3b82f6' },
        { id: String(now) + '3', name: 'Review',       color: '#f59e0b' },
        { id: String(now) + '4', name: 'Done',         color: '#22c55e' }
      ]
    });

    await project.populate('owner', 'name email');
    await project.populate('members', 'name email');

    req.app.get('io').emit('project:created', project);
    res.status(201).json(project);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

/* GET /api/projects/:id */
router.get('/:id', protect, async (req, res) => {
  try {
    const project = await populate(Project.findById(req.params.id));
    if (!project) return res.status(404).json({ message: 'Project not found' });

    const uid = req.user._id.toString();
    const isMember = project.members.some(m => m._id.toString() === uid);
    const isOwner  = project.owner._id.toString() === uid;
    if (!isMember && !isOwner)
      return res.status(403).json({ message: 'Access denied' });

    res.json(project);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

/* PUT /api/projects/:id */
router.put('/:id', protect, async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) return res.status(404).json({ message: 'Project not found' });
    if (project.owner.toString() !== req.user._id.toString())
      return res.status(403).json({ message: 'Only the owner can edit this project' });

    const updated = await populate(
      Project.findByIdAndUpdate(req.params.id, req.body, { new: true })
    );
    req.app.get('io').to('project:' + req.params.id).emit('project:updated', updated);
    res.json(updated);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

/* POST /api/projects/:id/members */
router.post('/:id/members', protect, async (req, res) => {
  try {
    const { userId } = req.body;
    const project = await Project.findById(req.params.id);
    if (!project) return res.status(404).json({ message: 'Project not found' });

    if (project.members.map(String).includes(String(userId)))
      return res.status(400).json({ message: 'User is already a member' });

    project.members.push(userId);
    await project.save();
    await project.populate('owner', 'name email');
    await project.populate('members', 'name email');

    // Notify the added user
    const notif = await Notification.create({
      recipient: userId, sender: req.user._id,
      type: 'project_invite',
      message: req.user.name + ' added you to "' + project.name + '"',
      projectId: project._id
    });
    await notif.populate('sender', 'name');

    const io = req.app.get('io');
    io.to('user:' + userId).emit('notification:new', notif);
    io.to('project:' + req.params.id).emit('project:updated', project);
    res.json(project);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

/* POST /api/projects/:id/boards */
router.post('/:id/boards', protect, async (req, res) => {
  try {
    const { name, color } = req.body;
    const project = await Project.findById(req.params.id);
    if (!project) return res.status(404).json({ message: 'Project not found' });

    project.boards.push({ id: String(Date.now()), name, color: color || '#6366f1' });
    await project.save();
    await project.populate('owner', 'name email');
    await project.populate('members', 'name email');

    req.app.get('io').to('project:' + req.params.id).emit('project:updated', project);
    res.json(project);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

/* DELETE /api/projects/:id */
router.delete('/:id', protect, async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) return res.status(404).json({ message: 'Not found' });
    if (project.owner.toString() !== req.user._id.toString())
      return res.status(403).json({ message: 'Only the owner can delete this project' });

    await Project.findByIdAndDelete(req.params.id);
    req.app.get('io').emit('project:deleted', req.params.id);
    res.json({ message: 'Project deleted' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
