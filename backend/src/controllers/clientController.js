import * as clientService from '../services/clientService.js';

export async function getClients(req, res, next) {
  try {
    const clients = await clientService.getClients(req.user.id, req.query);
    res.json({ data: clients });
  } catch (error) {
    next(error);
  }
}

export async function getClientById(req, res, next) {
  try {
    const client = await clientService.getClientById(req.user.id, req.params.id);
    res.json({ data: client });
  } catch (error) {
    next(error);
  }
}

export async function createClient(req, res, next) {
  try {
    const client = await clientService.createClient(req.user.id, req.body);
    res.status(201).json({ data: client });
  } catch (error) {
    next(error);
  }
}

export async function updateClient(req, res, next) {
  try {
    const client = await clientService.updateClient(req.user.id, req.params.id, req.body);
    res.json({ data: client });
  } catch (error) {
    next(error);
  }
}

export async function deleteClient(req, res, next) {
  try {
    await clientService.deleteClient(req.user.id, req.params.id);
    res.status(204).send();
  } catch (error) {
    next(error);
  }
}

export async function archiveClient(req, res, next) {
  try {
    const client = await clientService.archiveClient(req.user.id, req.params.id);
    res.json({ data: client });
  } catch (error) {
    next(error);
  }
}

export async function unarchiveClient(req, res, next) {
  try {
    const client = await clientService.unarchiveClient(req.user.id, req.params.id);
    res.json({ data: client });
  } catch (error) {
    next(error);
  }
}
