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
  wbi_score: z.number().min(0).max(100),
  wbi_band: z.enum(['Green', 'Amber', 'Red']),
});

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
export const replanRouter = Router();
replanRouter.post('/replan', validate(replanSchema), ah(async (req, res) => {
  const r = await ownRoadmap(req.user.id, req.body.roadmap.id);
  const adjusted = await callAi('/ai/planner/replan', {
    roadmap: r.data, wbi_score: req.body.wbi_score, wbi_band: req.body.wbi_band,
  }, 'Adaptive planner');
  const row = await prisma.roadmap.update({ where: { id: r.id }, data: { data: withProgress(adjusted) } });
  res.json(presentRoadmap(row));
}));

export default router;
