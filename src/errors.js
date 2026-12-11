export class AppError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

export function errorHandler(err, req, res, next) {
  let status = err.status || 500, message = err.message, details;
  if (err.name === 'SequelizeUniqueConstraintError' || err.code === 11000) {
    status = 409; message = 'Такая запись уже существует';
  } else if (['ValidationError', 'SequelizeValidationError'].includes(err.name)) {
    status = 400; message = 'Ошибка валидации';
    details = Object.values(err.errors).map(e => e.message);
  } else if (err.name === 'CastError') {
    status = 400; message = 'Неверный формат данных';
  } else if (err.name?.startsWith('SequelizeConnection') || err.name?.startsWith('Mongo')) {
    status = 503; message = 'База данных недоступна';
  }
  if (status === 500) { console.error(err); message = 'Внутренняя ошибка сервера'; }
  res.status(status).json({ error: { status, message, details } });
}
