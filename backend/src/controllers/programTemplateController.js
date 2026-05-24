import * as programTemplateService from '../services/programTemplateService.js';

export async function getProgramTemplates(req, res, next) {
  try {
    const templates = await programTemplateService.getProgramTemplates(req.user.id);
    res.json({ data: templates });
  } catch (error) {
    next(error);
  }
}

export async function getProgramTemplate(req, res, next) {
  try {
    const template = await programTemplateService.getProgramTemplate(req.user.id, req.params.id);
    res.json({ data: template });
  } catch (error) {
    next(error);
  }
}

export async function createProgramTemplate(req, res, next) {
  try {
    const template = await programTemplateService.createProgramTemplate(req.user.id, req.body);
    res.status(201).json({ data: template });
  } catch (error) {
    next(error);
  }
}

export async function updateProgramTemplate(req, res, next) {
  try {
    const template = await programTemplateService.updateProgramTemplate(req.user.id, req.params.id, req.body);
    res.json({ data: template });
  } catch (error) {
    next(error);
  }
}

export async function deleteProgramTemplate(req, res, next) {
  try {
    await programTemplateService.deleteProgramTemplate(req.user.id, req.params.id);
    res.status(204).send();
  } catch (error) {
    next(error);
  }
}

export async function applyProgramTemplateToClient(req, res, next) {
  try {
    const days = await programTemplateService.applyProgramTemplateToClient(
      req.user.id,
      req.params.clientId,
      req.body?.templateId
    );
    res.status(201).json({ data: days });
  } catch (error) {
    next(error);
  }
}
