const jwt  = require('jsonwebtoken');
const User = require('../models/User');

module.exports = (io) => {
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth.token;
      if (!token) return next(new Error('Authentication error'));
      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secret');
      const user    = await User.findById(decoded.id).select('-password');
      if (!user) return next(new Error('User not found'));
      socket.user = user;
      next();
    } catch {
      next(new Error('Authentication error'));
    }
  });

  io.on('connection', async (socket) => {
    const uid = String(socket.user._id);
    socket.join('user:' + uid);
    await User.findByIdAndUpdate(uid, { isOnline: true });
    io.emit('user:online', uid);

    socket.on('join:project',  (pid) => socket.join('project:' + pid));
    socket.on('leave:project', (pid) => socket.leave('project:' + pid));
    socket.on('join:task',     (tid) => socket.join('task:' + tid));
    socket.on('leave:task',    (tid) => socket.leave('task:' + tid));

    socket.on('typing:start', ({ taskId }) =>
      socket.to('task:' + taskId).emit('typing:start', { userId: uid, name: socket.user.name }));

    socket.on('typing:stop',  ({ taskId }) =>
      socket.to('task:' + taskId).emit('typing:stop',  { userId: uid }));

    socket.on('disconnect', async () => {
      await User.findByIdAndUpdate(uid, { isOnline: false });
      io.emit('user:offline', uid);
    });
  });
};
