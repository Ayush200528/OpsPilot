import 'dotenv/config';

export const config = {
  port: process.env.PORT || 4000,
  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/opspilot',
  jwtSecret: process.env.JWT_SECRET,
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
};

if (!config.jwtSecret || config.jwtSecret.length < 16) {
  throw new Error('Set JWT_SECRET (at least 16 characters) in server/.env');
}
