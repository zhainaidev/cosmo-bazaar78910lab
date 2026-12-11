import jwt from 'jsonwebtoken';
import { AppError } from './errors.js';

export function authenticate(req, res, next) {
  const [type, token] = (req.headers.authorization || '').split(' ');
  if (type !== 'Bearer' || !token) throw new AppError(401, 'Нет токена');
  try { req.user = jwt.verify(token, process.env.JWT_SECRET); }
  catch { throw new AppError(401, 'Токен недействителен или истёк'); }
  next();
}

export const authorize = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user.role)) throw new AppError(403, 'Недостаточно прав');
  next();
};
