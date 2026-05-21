import * as feedbackService from '../services/feedbackService.js';

export async function createFeedback(req, res, next) {
  try {
    const feedback = await feedbackService.createFeedback(req.user.id, req.body);
    res.status(201).json({ data: feedback });
  } catch (error) {
    next(error);
  }
}

export async function getFeedback(req, res, next) {
  try {
    const feedback = await feedbackService.getFeedbackList();
    res.json({ data: feedback });
  } catch (error) {
    next(error);
  }
}

export async function updateFeedbackStatus(req, res, next) {
  try {
    const feedback = await feedbackService.updateFeedbackStatus(req.params.id, req.body?.status);
    res.json({ data: feedback });
  } catch (error) {
    next(error);
  }
}
