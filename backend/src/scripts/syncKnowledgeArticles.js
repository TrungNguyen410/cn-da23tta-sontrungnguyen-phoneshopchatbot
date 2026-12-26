// Writes the articles of seed/knowledgeArticles.js to the chatbot's knowledge base: the ones there are updated, missing
// ones are added, articles written by an admin under another id are left alone. Articles about to change are first saved
// to a JSON file. Dry run by default: `npm run sync:knowledge -- --write` applies it.
const fs = require('fs');
const path = require('path');
const articles = require('../seed/knowledgeArticles');

const FIELDS = ['title', 'category', 'keywords', 'content'];
const differs = (current, article) => FIELDS.some((field) => JSON.stringify(current[field]) !== JSON.stringify(article[field]));

const syncKnowledgeArticles = async ({ write = false, log = console.log, KnowledgeArticle, backupDir }) => {
  const current = new Map((await KnowledgeArticle.find({ _id: { $in: articles.map(({ _id }) => _id) } }).lean()).map((item) => [item._id, item]));
  const added = articles.filter(({ _id }) => !current.has(_id));
  const changed = articles.filter((article) => current.has(article._id) && differs(current.get(article._id), article));
  const report = { added: added.map(({ _id }) => _id), changed: changed.map(({ _id }) => _id) };
  log(JSON.stringify(report, null, 2));
  if (!write) {
    log('Dry run only. Re-run with --write after reviewing this report.');
    return report;
  }
  if (changed.length && backupDir) {
    const file = path.join(backupDir, `knowledge-backup-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
    fs.writeFileSync(file, JSON.stringify(changed.map(({ _id }) => current.get(_id)), null, 2));
    log(`Previous articles saved to ${file}`);
  }
  for (const { _id, ...article } of [...added, ...changed]) {
    await KnowledgeArticle.updateOne({ _id }, { $set: article }, { upsert: true, setDefaultsOnInsert: true });
  }
  log(`Applied ${added.length + changed.length} changes.`);
  return report;
};

const run = async ({ write = process.argv.includes('--write'), log = console.log } = {}) => {
  const { connectDB, disconnectDB } = require('../config/database');
  const mongoose = require('mongoose');
  await connectDB(undefined, mongoose, { autoIndex: false, autoCreate: false });
  try {
    return await syncKnowledgeArticles({ write, log, KnowledgeArticle: require('../models/KnowledgeArticle'), backupDir: process.cwd() });
  } finally {
    await disconnectDB();
  }
};

if (require.main === module) {
  run().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}

module.exports = { syncKnowledgeArticles, run };
