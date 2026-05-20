import * as feedbackService from '../services/feedbackService.js';

export async function createFeedback(req, res, next) {
  try {
    const feedback = await feedbackService.createFeedback(req.user.id, req.body);
    res.status(201).json({ data: feedback });
  } catch (error) {
    next(error);
  }
}
