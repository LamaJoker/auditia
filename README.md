# 🔍 AuditIA

> Colle une URL → audit technique (SEO, accessibilité, sécurité, performance) + synthèse priorisée par l'**API Claude**.

[![Node](https://img.shields.io/badge/Node-%E2%89%A518-339933?logo=node.js&logoColor=white)](https://nodejs.org)
[![Express](https://img.shields.io/badge/Express-4-000000?logo=express&logoColor=white)](https://expressjs.com)
[![Claude API](https://img.shields.io/badge/Claude%20API-claude--opus--4--8-10b981)](https://www.anthropic.com)

AuditIA récupère une page web, en extrait des **constats techniques objectifs** (gratuits, déterministes), puis demande à **Claude** d'en faire une **synthèse priorisée** avec des actions concrètes.

## ✨ Comment ça marche

```
URL → fetch + analyse déterministe → scores par catégorie → synthèse IA priorisée
```

- **Vérifications techniques** (zéro coût, pour toute URL) : title, meta description, canonique, Open Graph, JSON-LD, attribut lang, viewport, alt des images, HTTPS, HSTS, CSP, X-Frame-Options, X-Content-Type-Options, Referrer-Policy, temps de réponse, poids du HTML…
- **Synthèse IA** (API Claude) : résumé + jusqu'à 5 priorités classées par impact, chacune avec une action concrète.
- **Score** par catégorie (SEO / accessibilité / sécurité / performance) + score global.

## 🎭 Mode démo vs réel

| | `DEMO_MODE=true` (défaut) | `DEMO_MODE=false` |
| --- | --- | --- |
| Vérifications techniques | live, toute URL | live, toute URL |
| Synthèse IA | pré-calculée pour les URLs d'exemple uniquement | réelle, toute URL (API Claude) |
| Coût | **zéro** | appels API facturés |

La démo publique tourne en `DEMO_MODE=true` : interactive et cliquable sans risque de coût. En local avec ta clé, tu obtiens la vraie synthèse IA sur n'importe quel site.

## 🚀 Démarrage

```bash
git clone https://github.com/LamaJoker/auditia.git
cd auditia
npm install

cp .env.example .env
# Pour la synthèse IA réelle : renseigner ANTHROPIC_API_KEY et mettre DEMO_MODE=false
# (clé sur https://console.anthropic.com)

npm start          # → http://localhost:3000
```

## 🧩 Stack

| Couche | Choix |
| --- | --- |
| Serveur | Node 18+ (ESM) + Express |
| IA | `@anthropic-ai/sdk` — modèle `claude-opus-4-8`, thinking adaptatif, sortie structurée (JSON schema) |
| Analyse | Extraction HTML + en-têtes sans dépendance |
| Front | HTML/CSS/JS vanilla, thème sombre |
| Déploiement | Render (`render.yaml` fourni) |

## 📡 API

```
POST /api/audit   { "url": "exemple.com" }   → { audit, ai }
GET  /api/status                              → { demoMode, model, examples }
GET  /health                                  → { status: "ok" }
```

## 🔒 Notes

- `.env` n'est jamais commité ; aucune clé hardcodée.
- L'analyse récupère uniquement le HTML de la page (méthode GET, timeout 15 s, suivi des redirections).

## 📄 Licence

Code source publié à des fins de démonstration (portfolio). © 2026.
