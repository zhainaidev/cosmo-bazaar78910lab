// Админа назначает только тот, у кого есть доступ к серверу
import mongoose from 'mongoose';
import { User } from './db.js';
await mongoose.connect(process.env.MONGO_URL);
const r = await User.updateOne({ email: process.argv[2]?.toLowerCase() }, { role: 'admin' });
console.log(r.matchedCount ? 'Теперь это admin' : 'Пользователь не найден');
await mongoose.disconnect();
