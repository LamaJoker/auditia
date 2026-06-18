// Synthèse IA d'un audit, via l'API Claude (claude-opus-4-8 par défaut).
// En mode démo (DEMO_MODE=true), on sert des synthèses pré-calculées pour les
// URLs d'exemple — zéro appel API, zéro coût. La vraie synthèse tourne dès
// qu'une ANTHROPIC_API_KEY est présente et que l'URL n'est pas un exemple démo.

import Anthropic from '@anthropic-ai/sdk';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const EXAMPLES = JSON.parse(
  readFileSync(join(__dirname, '../data/examples.json'), 'utf8'),
);

const MODEL = process.env.AI_MODEL || 'claude-opus-4-8';
const DEMO_MODE = process.env.DEMO_MODE !== 'false';
const hasKey = !!process.env.ANTHROPIC_API_KEY;

const client = hasKey ? new Anthropic() : null;

function normalize(url) {
  return url.replace(/^https?:\/\//, '').replace(/\/$/, '').toLowerCase();
}

// Statut de la synthèse, pour que le front sache quoi afficher.
export function aiStatus() {
  return { demoMode: DEMO_MODE, hasKey, model: MODEL, examples: Object.keys(EXAMPLES) };
}

export async function synthesize(audit) {
  const key = normalize(audit.url);

  // 1) URL d'exemple → synthèse pré-calculée (toujours dispo, gratuite)
  if (EXAMPLES[key]) {
    return { source: 'example', ...EXAMPLES[key] };
  }

  // 2) Pas de clé OU mode démo sur une URL quelconque → on explique
  if (!hasKey || DEMO_MODE) {
    return {
      source: 'locked',
      summary:
        "Analyse IA désactivée sur la démo publique. Les vérifications techniques ci-dessus sont bien réelles ; pour la synthèse IA complète sur n'importe quelle URL, lance le projet en local avec ta clé Anthropic (DEMO_MODE=false).",
      priorities: [],
    };
  }

  // 3) Synthèse réelle via l'API Claude
  return realSynthesis(audit);
}

async function realSynthesis(audit) {
  const failed = audit.checks.filter((c) => !c.ok);
  const passed = audit.checks.filter((c) => c.ok);

  const prompt = `Tu es un auditeur web senior. Voici les résultats d'un audit automatique de ${audit.url}.

Scores : global ${audit.scores.global}/100 — SEO ${audit.scores.seo}, accessibilité ${audit.scores.a11y}, sécurité ${audit.scores.security}, performance ${audit.scores.perf}.

Constats en échec :
${failed.map((c) => `- [${c.cat}] ${c.label} (${c.detail})`).join('\n') || '- aucun'}

Constats OK :
${passed.map((c) => `- [${c.cat}] ${c.label}`).join('\n')}

Réponds en JSON strict avec cette forme :
{
  "summary": "2-3 phrases de synthèse, en français, ton professionnel et concret",
  "priorities": [
    { "titre": "...", "impact": "élevé|moyen|faible", "categorie": "seo|a11y|security|perf", "action": "ce qu'il faut faire concrètement" }
  ]
}
Classe les priorités de la plus importante à la moins importante. Maximum 5. Ne corrige que ce qui est en échec.`;

  const res = await client.messages.create({
    model: MODEL,
    max_tokens: 2000,
    thinking: { type: 'adaptive' },
    output_config: {
      format: {
        type: 'json_schema',
        schema: {
          type: 'object',
          properties: {
            summary: { type: 'string' },
            priorities: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  titre: { type: 'string' },
                  impact: { type: 'string', enum: ['élevé', 'moyen', 'faible'] },
                  categorie: { type: 'string', enum: ['seo', 'a11y', 'security', 'perf'] },
                  action: { type: 'string' },
                },
                required: ['titre', 'impact', 'categorie', 'action'],
                additionalProperties: false,
              },
            },
          },
          required: ['summary', 'priorities'],
          additionalProperties: false,
        },
      },
    },
    messages: [{ role: 'user', content: prompt }],
  });

  const text = res.content.find((b) => b.type === 'text')?.text || '{}';
  const parsed = JSON.parse(text);
  return { source: 'ai', model: MODEL, ...parsed };
}
