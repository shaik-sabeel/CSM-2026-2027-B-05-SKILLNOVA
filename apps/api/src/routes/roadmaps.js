import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db.js';
import { ah, HttpError } from '../lib/http.js';
import { validate } from '../middleware/validate.js';
import { callAi } from '../services/ai.js';
import { presentRoadmap } from '../lib/present.js';

const router = Router();

const band = z.enum(['Green', 'Amber', 'Red', 'Unassessed']).optional();

const createSchema = z.object({
  skill: z.string().trim().min(1, 'enter a skill').max(80).default('Software Engineer'),
  level: z.enum(['beginner', 'intermediate', 'advanced']).default('beginner'),
  total_weeks: z.number().int().min(4).max(52).default(8),
  hours_per_week: z.number().int().min(1).max(60).default(10),
  wellbeing_band: band,
});

const topicSchema = z.object({ status: z.enum(['pending', 'completed', 'in_progress']).optional() });
const projectSchema = z.object({ project_id: z.string().min(1).max(40) });
const replanSchema = z.object({
  roadmap: z.object({ id: z.string() }).passthrough(),
  // auto = follow the latest wellbeing check-in; or the student chooses.
  mode: z.enum(['auto', 'normal', 'lighter', 'rest']).default('auto'),
});
const RECENT_MS = 7 * 86400000;
const BAND_MODE = { Green: 'normal', Amber: 'lighter', Red: 'rest' };

/** The study load the latest check-in (last 7 days) suggests, or null. */
async function suggestedLoad(user) {
  const last = await prisma.checkIn.findFirst({ where: { userId: user.id }, orderBy: { createdAt: 'desc' }, select: { band: true, createdAt: true } });
  if (!last || Date.now() - last.createdAt.getTime() > RECENT_MS) return null;
  return { band: last.band, checked_at: last.createdAt, mode: BAND_MODE[last.band] };
}

/** Course totals shown on the roadmap page, recomputed after every change. */
function withProgress(data) {
  let totalTopics = 0, completed = 0, totalHours = 0, completedHours = 0;
  for (const phase of data.phases || []) {
    for (const t of phase.topics || []) {
      const h = t.est_hours || 5;
      totalTopics++; totalHours += h;
      if (t.status === 'completed') { completed++; completedHours += h; }
    }
  }
  return {
    ...data,
    sections_completed: completed,
    total_sections: totalTopics,
    completed_hours: completedHours,
    total_course_hours: totalHours,
    completion_percentage: totalTopics ? Math.round((completed / totalTopics) * 100) : 0,
  };
}

async function ownRoadmap(userId, id) {
  const r = await prisma.roadmap.findFirst({ where: { id, userId } });
  if (!r) throw new HttpError(404, 'Roadmap not found.');
  return r;
}

router.get('/', ah(async (req, res) => {
  const rows = await prisma.roadmap.findMany({ where: { userId: req.user.id }, orderBy: { createdAt: 'asc' } });
  res.json(rows.map(presentRoadmap));
}));

router.post('/', validate(createSchema), ah(async (req, res) => {
  const b = req.body;
  const data = await callAi('/ai/roadmap', {
    skill: b.skill,
    level: b.level,
    total_weeks: b.total_weeks,
    hours_per_week: b.hours_per_week,
    wellbeing_band: b.wellbeing_band && b.wellbeing_band !== 'Unassessed' ? b.wellbeing_band : 'Green',
  }, 'Roadmap generator', { timeout: 90000 }); // AI planning can take ~30 s
  const row = await prisma.roadmap.create({
    data: { userId: req.user.id, skill: data.skill || b.skill, level: b.level, data: withProgress(data) },
  });
  res.status(201).json(presentRoadmap(row));
}));

router.patch('/:id/topics/:tid', validate(topicSchema), ah(async (req, res) => {
  const r = await ownRoadmap(req.user.id, req.params.id);
  const data = structuredClone(r.data);
  const topic = (data.phases || []).flatMap(p => p.topics || []).find(t => t.id === req.params.tid);
  if (!topic) throw new HttpError(404, 'Topic not found.');
  topic.status = req.body.status || (topic.status === 'completed' ? 'pending' : 'completed');
  const row = await prisma.roadmap.update({ where: { id: r.id }, data: { data: withProgress(data) } });
  res.json({ message: 'Topic status and course metrics updated', roadmap: presentRoadmap(row) });
}));

router.patch('/:id/phases/:pnum/select-project', validate(projectSchema), ah(async (req, res) => {
  const r = await ownRoadmap(req.user.id, req.params.id);
  const data = structuredClone(r.data);
  const phase = (data.phases || []).find(p => p.phase_num === Number(req.params.pnum));
  if (!phase) throw new HttpError(404, 'Phase not found.');
  if (!(phase.project_options || []).some(o => o.id === req.body.project_id)) {
    throw new HttpError(400, 'That project is not one of this phase\'s options.');
  }
  phase.project_selected = req.body.project_id;
  const row = await prisma.roadmap.update({ where: { id: r.id }, data: { data } });
  res.json({ message: 'Capstone project selected successfully', roadmap: presentRoadmap(row) });
}));

// Wellbeing re-balancer: lighten the plan and save it over the student's copy.
// What the roadmap page should suggest ("make this week lighter?").
router.get('/:id/load', ah(async (req, res) => {
  const r = await ownRoadmap(req.user.id, req.params.id);
  const current = r.data.load_mode || 'normal';
  const sugg = await suggestedLoad(req.user);
  res.json({
    current_mode: current,
    suggestion: sugg && sugg.mode !== current ? sugg : null,
    adjustment_reason: r.data.adjustment_reason || null,
    load_changed_at: r.data.load_changed_at || null,
  });
}));

// Wellbeing re-balancer: change the plan's load and save it over the student's copy.
export const replanRouter = Router();
replanRouter.post('/replan', validate(replanSchema), ah(async (req, res) => {
  const r = await ownRoadmap(req.user.id, req.body.roadmap.id);
  let mode = req.body.mode;
  let band;
  if (mode === 'auto') {
    const sugg = await suggestedLoad(req.user);
    if (!sugg) throw new HttpError(400, 'There is no wellbeing check-in from the last 7 days. Do a quick check-in first, or choose a pace yourself.');
    ({ mode, band } = sugg);
  }
  const adjusted = await callAi('/ai/planner/replan', { roadmap: r.data, mode, wbi_band: band }, 'Adaptive planner');
  const row = await prisma.roadmap.update({ where: { id: r.id }, data: { data: withProgress(adjusted) } });
  res.json(presentRoadmap(row));
}));

export default router;
