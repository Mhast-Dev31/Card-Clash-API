const { matchedData } = require('express-validator');
const authService = require('../services/auth.service');

async function register(req, res) {
  const payload = matchedData(req, { locations: ['body'] });
  const user = await authService.register(payload);
  res.status(201).json({ user });
}

async function login(req, res) {
  const payload = matchedData(req, { locations: ['body'] });
  const result = await authService.login(payload);
  res.status(200).json(result);
}

function me(req, res) {
  const user = authService.getProfile(req.account);
  res.status(200).json({ user });
}

module.exports = { register, login, me };
