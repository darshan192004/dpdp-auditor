import express from 'express';
import helmet from 'helmet';

const app = express();
app.use(helmet());
app.use((req, res, next) => {
  res.cookie('sid', 'redacted', { secure: true, httpOnly: true });
  next();
});

export default app;
