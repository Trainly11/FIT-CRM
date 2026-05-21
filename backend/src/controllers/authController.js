import * as authService from '../services/authService.js';

export async function register(req, res, next) {
  try {
    const result = await authService.registerUser(req.body);
    res.status(201).json({ data: result });
  } catch (error) {
    next(error);
  }
}

export async function login(req, res, next) {
  try {
    const result = await authService.loginUser(req.body);
    res.json({ data: result });
  } catch (error) {
    next(error);
  }
}

export async function me(req, res, next) {
  try {
    res.json({ data: authService.getCurrentUser(req.user) });
  } catch (error) {
    next(error);
  }
}

export async function verifyEmail(req, res, next) {
  try {
    const result = await authService.verifyEmail(req.body?.token);
    res.json({ data: result });
  } catch (error) {
    next(error);
  }
}

export async function resendVerification(req, res, next) {
  try {
    const result = await authService.resendVerificationEmail(req.body);
    res.json({ data: result });
  } catch (error) {
    next(error);
  }
}
