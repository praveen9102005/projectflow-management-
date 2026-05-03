const mongoose = require('mongoose');

const boardSchema = new mongoose.Schema({
  id:    { type: String, required: true },
  name:  { type: String, required: true },
  color: { type: String, default: '#6366f1' }
}, { _id: false });

const projectSchema = new mongoose.Schema({
  name:        { type: String, required: true, trim: true },
  description: { type: String, default: '' },
  color:       { type: String, default: '#7c6fff' },
  owner:       { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  members:     [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  boards:      [boardSchema],
  status:      { type: String, enum: ['active', 'archived'], default: 'active' }
}, { timestamps: true });

module.exports = mongoose.model('Project', projectSchema);
