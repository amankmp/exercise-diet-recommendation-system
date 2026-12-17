const path = require('node:path');
const express = require('express');
const helmet = require('helmet');
const session = require('express-session');
const PgSession = require('connect-pg-simple')(session);
const { Pool } = require('pg');
const argon2 = require('argon2');
const { rateLimit } = require('express-rate-limit');
const { z } = require('zod');

const app = express();
const port = Number(process.env.PORT || 3000);
const production = process.env.NODE_ENV === 'production';
const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: production ? { rejectUnauthorized: false } : undefined, max: 10 });

app.disable('x-powered-by');
if (production) app.set('trust proxy', 1);
app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: '20kb' }));
app.use(session({
  name: 'formfuel.sid',
  store: new PgSession({ pool, tableName: 'user_sessions', createTableIfMissing: true }),
  secret: process.env.SESSION_SECRET || (production ? '' : 'development-only-change-me'),
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, secure: production, sameSite: 'lax', maxAge: 1000 * 60 * 60 * 24 * 14 }
}));

app.use('/api', rateLimit({ windowMs: 15 * 60 * 1000, limit: 120, standardHeaders: 'draft-7', legacyHeaders: false }));
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: 'draft-7', legacyHeaders: false, message: { error: 'Too many attempts. Please wait a little and try again.' } });
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);

const optionalText = (max) => z.string().trim().max(max).optional().or(z.literal(''));
const profileSchema = z.object({
  fullName: z.string().trim().min(2).max(100), phone: z.string().trim().min(7).max(25),
  age: z.coerce.number().int().min(13).max(100),
  heightCm: z.union([z.coerce.number().min(100).max(240), z.literal('')]).optional(),
  weightKg: z.union([z.coerce.number().min(30).max(350), z.literal('')]).optional(),
  goal: optionalText(80), activityLevel: optionalText(50), experience: optionalText(50), trainingDays: optionalText(50),
  trainingLocation: optionalText(60), equipment: optionalText(300), diet: optionalText(60),
  injuries: optionalText(1000), allergies: optionalText(500)
});
const registrationSchema = profileSchema.extend({ email: z.string().trim().email().max(254), password: z.string().min(12).max(128), healthDataConsent: z.literal(true) });
const loginSchema = z.object({ email: z.string().trim().email().max(254), password: z.string().min(1).max(128) });

function rejectCrossOrigin(req, res, next) {
  const origin = req.get('origin');
  const expected = `${req.protocol}://${req.get('host')}`;
  if (!origin || origin !== expected) return res.status(403).json({ error: 'Request origin could not be verified. Reload the site and try again.' });
  next();
}

function publicProfile(row) {
  if (!row) return null;
  return { id: row.id, email: row.email, fullName: row.full_name, phone: row.phone, age: row.age,
    heightCm: row.height_cm, weightKg: row.weight_kg, goal: row.goal, activityLevel: row.activity_level,
    experience: row.experience, trainingDays: row.training_days, trainingLocation: row.training_location,
    equipment: row.equipment, diet: row.diet, injuries: row.injuries, allergies: row.allergies };
}

function profileValues(body) {
  return [body.fullName, body.phone, body.age, body.heightCm || null, body.weightKg || null, body.goal || null,
    body.activityLevel || null, body.experience || null, body.trainingDays || null, body.trainingLocation || null,
    body.equipment || null, body.diet || null, body.injuries || null, body.allergies || null];
}

function fail(error, res) {
  if (error?.issues) return res.status(400).json({ error: error.issues[0]?.message || 'Check the information and try again.' });
  console.error(error);
  return res.status(500).json({ error: 'Something went wrong. Please try again.' });
}

app.get('/api/health', async (_req, res) => {
  try { await pool.query('SELECT 1'); res.json({ status: 'ok' }); }
  catch { res.status(503).json({ status: 'unavailable' }); }
});

app.post('/api/auth/register', rejectCrossOrigin, async (req, res) => {
  try {
    const body = registrationSchema.parse(req.body);
    const passwordHash = await argon2.hash(body.password, { type: argon2.argon2id });
    const { rows } = await pool.query(
      `INSERT INTO users (email,password_hash,full_name,phone,age,height_cm,weight_kg,goal,activity_level,experience,training_days,training_location,equipment,diet,injuries,allergies)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16) RETURNING *`,
      [body.email.toLowerCase(), passwordHash, ...profileValues(body)]
    );
    await new Promise((resolve, reject) => req.session.regenerate(error => error ? reject(error) : resolve()));
    req.session.userId = rows[0].id;
    res.status(201).json({ user: publicProfile(rows[0]) });
  } catch (error) {
    if (error?.code === '23505') return res.status(409).json({ error: 'An account with this email already exists. Sign in instead.' });
    return fail(error, res);
  }
});

app.post('/api/auth/login', rejectCrossOrigin, async (req, res) => {
  try {
    const body = loginSchema.parse(req.body);
    const { rows } = await pool.query('SELECT * FROM users WHERE email=$1', [body.email.toLowerCase()]);
    if (!rows[0] || !(await argon2.verify(rows[0].password_hash, body.password))) return res.status(401).json({ error: 'Email or password is incorrect.' });
    await new Promise((resolve, reject) => req.session.regenerate(error => error ? reject(error) : resolve()));
    req.session.userId = rows[0].id;
    res.json({ user: publicProfile(rows[0]) });
  } catch (error) { return fail(error, res); }
});

app.get('/api/auth/me', async (req, res) => {
  try {
    if (!req.session.userId) return res.json({ user: null });
    const { rows } = await pool.query('SELECT * FROM users WHERE id=$1', [req.session.userId]);
    if (!rows[0]) delete req.session.userId;
    return res.json({ user: publicProfile(rows[0]) });
  } catch (error) { return fail(error, res); }
});

app.post('/api/auth/logout', rejectCrossOrigin, (req, res) => {
  req.session.destroy(error => {
    if (error) return res.status(500).json({ error: 'Could not sign out. Please try again.' });
    res.clearCookie('formfuel.sid', { httpOnly: true, secure: production, sameSite: 'lax' });
    return res.json({ ok: true });
  });
});

app.put('/api/profile', rejectCrossOrigin, async (req, res) => {
  if (!req.session.userId) return res.status(401).json({ error: 'Please sign in to continue.' });
  try {
    const body = profileSchema.parse(req.body);
    const { rows } = await pool.query(
      `UPDATE users SET full_name=$1,phone=$2,age=$3,height_cm=$4,weight_kg=$5,goal=$6,activity_level=$7,experience=$8,training_days=$9,training_location=$10,equipment=$11,diet=$12,injuries=$13,allergies=$14,updated_at=NOW()
       WHERE id=$15 RETURNING *`, [...profileValues(body), req.session.userId]
    );
    return res.json({ user: publicProfile(rows[0]) });
  } catch (error) { return fail(error, res); }
});

app.delete('/api/profile', rejectCrossOrigin, async (req, res) => {
  if (!req.session.userId) return res.status(401).json({ error: 'Please sign in to continue.' });
  try {
    await pool.query('DELETE FROM users WHERE id=$1', [req.session.userId]);
    req.session.destroy(error => {
      if (error) return res.status(500).json({ error: 'The profile was deleted, but this session could not be cleared.' });
      res.clearCookie('formfuel.sid', { httpOnly: true, secure: production, sameSite: 'lax' });
      return res.json({ ok: true });
    });
  } catch (error) { return fail(error, res); }
});

app.use(express.static(__dirname, { extensions: ['html'], index: 'index.html' }));
app.use((req, res) => req.path.startsWith('/api/')
  ? res.status(404).json({ error: 'API route not found.' })
  : res.status(404).sendFile(path.join(__dirname, 'index.html')));

async function start() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required.');
  if (production && !process.env.SESSION_SECRET) throw new Error('SESSION_SECRET is required in production.');
  await pool.query(`CREATE TABLE IF NOT EXISTS users (
    id BIGSERIAL PRIMARY KEY, email VARCHAR(254) NOT NULL UNIQUE, password_hash TEXT NOT NULL,
    full_name VARCHAR(100) NOT NULL, phone VARCHAR(25) NOT NULL, age SMALLINT NOT NULL CHECK(age BETWEEN 13 AND 100),
    height_cm NUMERIC(5,1), weight_kg NUMERIC(5,1), goal VARCHAR(80), activity_level VARCHAR(50), experience VARCHAR(50),
    training_days VARCHAR(50), training_location VARCHAR(60), equipment VARCHAR(300), diet VARCHAR(60),
    injuries VARCHAR(1000), allergies VARCHAR(500), health_data_consent_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`);
  app.listen(port, '0.0.0.0', () => console.log(`Form and Fuel server listening on ${port}`));
}
start().catch(error => { console.error(error); process.exit(1); });
