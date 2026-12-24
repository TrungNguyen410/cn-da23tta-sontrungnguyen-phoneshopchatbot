const BaseRepository = require('./baseRepository');
const KnowledgeArticle = require('../models/KnowledgeArticle');

const { tokenizeVi: tokenize } = require('../utils/vietnamese');

// Question words that say nothing about the topic. Alone they tipped "ship ra Đà Nẵng bao nhiêu tiền"
// towards the warranty article ("bao" from "bảo hành"); keyword phrases such as "bao hanh" or
// "hoan tien" are still matched whole below.
const QUESTION_WORDS = new Set(['bao', 'nhieu', 'tien', 'ra', 'la', 'co', 'khong', 'ko', 'the', 'nao', 'gi', 'thi', 'va', 'cua', 'cho', 'minh', 'toi', 'ban', 'shop', 'duoc', 'dc', 'may', 'hay', 'vay', 'nhe', 'oi']);

class KnowledgeArticleRepository extends BaseRepository {
  constructor() {
    super(KnowledgeArticle);
  }

  async search(query, { limit = 3, category } = {}) {
    const filter = { active: true, ...(category ? { category } : {}) };
    // _id breaks ties of articles saved together (seeded in one batch), so the same question always gets the same
    // article: "Shop ở đâu vậy?" got the warranty or the order-in article depending on the run.
    const articles = await this.findAll(filter, { sort: { updatedAt: -1, _id: 1 } });
    const terms = new Set(tokenize(query).filter((term) => !QUESTION_WORDS.has(term)));
    const plainQuery = tokenize(query).join(' ');
    if (!terms.size) return articles.slice(0, limit);

    return articles
      .map((article) => {
        const keywordTokens = tokenize(article.keywords.join(' '));
        const titleTokens = tokenize(article.title);
        const bodyTokens = tokenize(article.content);
        // Whole keyword phrases ("tra lai", "doi tra") outweigh single shared words ("tra").
        let score = article.keywords
          .map((keyword) => tokenize(keyword).join(' '))
          .filter((phrase) => phrase.includes(' ') && ` ${plainQuery} `.includes(` ${phrase} `))
          .length * 6;
        for (const term of terms) {
          if (keywordTokens.includes(term)) score += 3;
          if (titleTokens.includes(term)) score += 2;
          if (bodyTokens.includes(term)) score += 1;
        }
        return { article, score };
      })
      .filter(({ score }) => score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .map(({ article }) => article);
  }
}

module.exports = new KnowledgeArticleRepository();
module.exports.tokenize = tokenize;
